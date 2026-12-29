import { z } from 'zod'
import { localDate, type Place, type Weather, type Day, type Occasion } from './model'
const values = z.array(z.number().nullable()).min(1).max(96)
export const hourlySchema = z.object({
  time: z.array(z.string()).min(1).max(96),
  apparent_temperature: values,
  weather_code: values,
  wind_speed_10m: values,
  precipitation_probability: values,
})
export type Hourly = z.infer<typeof hourlySchema>
export function forecastQuery(lat: number, lon: number) {
  return new URLSearchParams({
    latitude: lat.toFixed(2),
    longitude: lon.toFixed(2),
    hourly: 'apparent_temperature,weather_code,wind_speed_10m,precipitation_probability',
    timezone: 'auto',
    forecast_days: '2',
  })
}
export function localHour(at: Date, timeZone?: string) {
  return Number(
    new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' }).format(at),
  )
}
export function readForecast(h: Hourly, p: Place, until: number, now = new Date()): Weather {
  const date = localDate(now, p.timezone)
  const hour = localHour(now, p.timezone)
  const start = h.time.indexOf(date + 'T' + String(hour).padStart(2, '0') + ':00')
  if (start < 0 || h.apparent_temperature[start] == null)
    throw Error('No forecast is available for this hour yet.')
  const end = Math.min(start + ((until - hour + 24) % 24), h.time.length - 1)
  const windowOf = (data: (number | null)[]) =>
    data.slice(start, end + 1).filter((x): x is number => x !== null)
  const temps = windowOf(h.apparent_temperature),
    codes = windowOf(h.weather_code)
  const snow = codes.some((n) => (n >= 71 && n <= 77) || n === 85 || n === 86)
  const wet = codes.some((n) => n >= 51) || windowOf(h.precipitation_probability).some((n) => n >= 55)
  return {
    place: p,
    temp: Math.round(temps[0]),
    later: Math.round(Math.min(...temps)),
    sky: snow ? 'snow' : wet ? 'rain' : codes.some((n) => n > 1) ? 'cloud' : 'sun',
    wind: Math.round(Math.max(0, ...windowOf(h.wind_speed_10m))),
    manual: false,
    fetchedAt: now.getTime(),
  }
}
const occasionsPatterns: Record<Occasion, RegExp> = {
  everyday: /\b(everyday|errands|shopping|school|college|university|class)\b/,
  office: /\b(office|work|workday)\b/,
  date: /\b(date|romantic evening)\b/,
  meeting: /\b(meetings?|negotiations?|interview|conference|presentation)\b/,
  event: /\b(wedding|party|celebration|birthday|theat[er]{2}|concert|graduation|event)\b/,
  sport: /\b(gym|sports?|workout|training|fitness|jogging|run|running(?! errands| shoes)|yoga)\b/,
  dinner: /\b(dinner|restaurant|bar|cafe|coffee shop)\b/,
  walk: /\b(walk|stroll|park|waterfront|walking|on foot)\b/,
}
const cleanText = (s: string) => s.slice(0, 400).toLowerCase().replace(/[−–]/g, '-').replaceAll('’', "'")
function positiveMatch(text: string, pattern: RegExp) {
  for (const m of text.matchAll(new RegExp(pattern.source, 'g'))) {
    if (
      /\b(?:not|no|without|except|instead of|skip(?:ping)?|cancelled|canceled|won't|isn't|don't)(?: (?:be|go|going|to|in|at|the|a|an|any|for|have|much|long|expecting))*\s*$/.test(
        text.slice(0, m.index),
      )
    )
      continue
    if (
      /^\s+(?:(?:is|was|got|has been) )?(?:cancelled|canceled|off|isn't happening)\b/.test(
        text.slice(m.index + m[0].length),
      )
    )
      continue
    return { at: m.index, word: m[0] }
  }
}
const numbers =
  'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  )
function returnTime(text: string) {
  const clock =
    /\b(?:until|till|by|(?:back|home|return(?:ing)?)(?: home)?(?: at| by| until| around)?)\s+(midnight|noon|\d{1,2}|[a-z]+)(?::[0-5]\d)?(?!:\d)(?:\s*(am|pm|in the (?:morning|evening|afternoon)|at night))?(?!\w|[-°]|\s*(?:minutes?|mins?|hours?|degrees?|km|azn|°)\b)/g
  let result: number | undefined
  for (const m of text.replace(/\b([ap])\.m\./g, '$1m').matchAll(clock)) {
    if (m[1] === 'midnight') {
      result = 0
      continue
    }
    if (m[1] === 'noon') {
      result = 12
      continue
    }
    const h = /^\d/.test(m[1]) ? Number(m[1]) : m[2] ? numbers.indexOf(m[1]) : -1
    if (h < 0 || h > 24 || (m[2] && h > 12)) continue
    result = m[2]
      ? (h % 12) +
        (/pm|evening|afternoon/.test(m[2]) || (m[2] === 'at night' && h >= 6 && h < 12) ? 12 : 0)
      : h % 24
  }
  return result ?? (/\b(?:until evening|this evening|tonight)\b/.test(text) ? 21 : undefined)
}

// Only explicit readings qualify. Avoid interpreting times, prices and sizes as temperatures.
export function describedWeather(request: string) {
  const text = cleanText(request).replace(
    /\b(minus|plus) ([a-z]+)(?:[ -]([a-z]+))?/g,
    (all, sign: string, word: string, rest?: string) => {
      const n =
        ({ thirty: 30, forty: 40, fifty: 50 } as Record<string, number>)[word] ?? numbers.indexOf(word)
      if (n < 0) return all
      const unit = numbers.indexOf(rest ?? '')
      const pair = n >= 20 && unit > 0 && unit < 10
      return sign + ' ' + (n + (pair ? unit : 0)) + (rest && !pair ? ' ' + rest : '')
    },
  )
  const result: Partial<Pick<Weather, 'temp' | 'later' | 'sky'>> = {}
  for (const m of text.matchAll(
    /(?:^|[\s,(])([+-]|plus\s+|minus\s+)?(\d{1,2})(?!\d|[.:]\d)(?:\s*(°|degrees?\b|c\b))?/g,
  )) {
    if (!m[1] && !m[3]) continue
    const reading = Number(m[2]) * (/minus|-/.test(m[1]) ? -1 : 1)
    if (Math.abs(reading) > 60) continue
    if (
      result.temp !== undefined ||
      /\b(?:evening|later|tonight|overnight|drops?|down)(?: to| around| about| it will be)*\s*$/.test(
        text.slice(0, m.index),
      )
    )
      result.later = reading
    else result.temp = reading
  }
  if (positiveMatch(text, /\b(snow(?:y|ing|fall)?|blizzard)\b/)) result.sky = 'snow'
  else if (positiveMatch(text, /\b(rain(?:y|ing)?|showers?|drizzle|drizzling|thunderstorms?)\b/))
    result.sky = 'rain'
  else if (positiveMatch(text, /\b(sun|sunny|clear)\b/)) result.sky = 'sun'
  else if (
    /\b(clouds?|cloudy|overcast|dry|(?:no|without|won't) (?:rain|snow|precipitation))\b/.test(text)
  )
    result.sky = 'cloud'
  return result
}
export function interpret(request: string, day: Day): Day {
  const text = cleanText(request)
  const order = (Object.entries(occasionsPatterns) as [Occasion, RegExp][])
    .flatMap(([k, re]) => {
      const match = positiveMatch(text, re)
      return match ? [{ k, ...match }] : []
    })
    .sort((a, b) => a.at - b.at)
  const events = order.filter(
    (e) =>
      e.k !== 'walk' ||
      order.length === 1 ||
      (!['on foot', 'walking'].includes(e.word) && !/walk (?:for )?\d+ min/.test(text.slice(e.at))),
  )
  const result = { ...day }
  if (events.length) {
    result.occasion = events[0].k
    result.second = events[1]?.k
  }
  const walk = positiveMatch(
    text,
    /\b(walking|walk (?:for )?\d+ min(?:ute)?s?|walk a lot|on foot|long walk|on my feet|walk all day)\b/,
  )
  if (walk) {
    result.walking = true
    result.outside = 'long'
  } else if (/\b(by car|driving|taxi|cab|no walking|not walking|won't walk|not on foot)\b/.test(text)) {
    result.walking = false
    result.outside = 'short'
  }
  const minutes = text.match(/\b(\d{1,3})[ -]*min(?:ute)?s?\b/)
  const duration = minutes
    ? Number(minutes[1])
    : /half an hour|half.hour/.test(text)
      ? 30
      : /hour (?:outside|on foot|walking)|outside (?:for )?(?:an|one|1) hour/.test(text)
        ? 60
        : undefined
  if (duration !== undefined) {
    result.outside = duration <= 15 ? 'short' : duration <= 60 ? 'medium' : 'long'
    if (walk) result.walking = duration > 15
  }
  if (
    /\b(hour and a half|over an hour|more than an hour|all day outside|outside all day|(?:[2-9]|two|three|four|five|several) hours)\b/.test(
      text,
    )
  )
    result.outside = 'long'
  if (/\b(strict|dress.code|formal|business attire)\b/.test(text)) result.strict = true
  if (
    /\b((?:no|without|relaxed|casual) (?:a )?(?:strict )?dress.code|not strict|not formal|informal)\b/.test(
      text,
    )
  )
    result.strict = false
  result.returnHour = returnTime(text) ?? result.returnHour
  if (/\b(warmer|stay warm|feel cold|chilly|run cold)\b/.test(text)) result.mode = 'warm'
  if (/\b(bold|bolder|bright|brighter)\b/.test(text)) result.mode = 'bold'
  if (/\b(simple|simpler|understated|subtle|not bright)\b/.test(text)) result.mode = 'simple'
  if (/\b(as usual|classic)\b/.test(text)) result.mode = 'classic'
  return result
}
