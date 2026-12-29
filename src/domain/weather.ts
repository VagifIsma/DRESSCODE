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
    throw Error('Прогноз для этого часа пока недоступен.')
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
  everyday: /каждый день|по делам|в магазин|повседнев|на пары|в универ/,
  office: /офис|работ[ауеы]|рабочий день/,
  date: /свидан|романтическ/,
  meeting: /встреч|переговор|собеседован|конференц|презентаци/,
  event: /свадьб|праздник|вечерин|торжест|день рожден|корпоратив|в театр|на концерт|выпускно/,
  sport: /спорт(?:зал|ом|а(?![а-я])|(?![а-я]))|трениров|фитнес|в зал|пробежк|на йогу/,
  dinner: /ужин|ресторан|в бар(?![а-я])|в кафе|в кофейню/,
  walk: /прогул|гуля|в парк|пешком|набережн/,
}
const cleanText = (s: string) =>
  s.slice(0, 400).toLowerCase().replaceAll('ё', 'е').replaceAll('−', '-').replaceAll('–', '-')
function positiveMatch(text: string, pattern: RegExp) {
  for (const m of text.matchAll(new RegExp(pattern.source, 'g'))) {
    const before = text.slice(0, m.index)
    if (
      /(?:^|[\s,.])(?:не(?:\s+(?:буду|иду|еду|пойду|поеду))?|без|кроме|никаких|вместо)(?:\s+(?:в|на|до|для|идти|ехать))?\s*$/.test(
        before,
      )
    )
      continue
    if (
      /^[а-я-]*\s+(?:отменил|отменен|отмени|не будет|нет(?![а-я]))/.test(
        text.slice(m.index + m[0].length),
      )
    )
      continue
    return { at: m.index, word: m[0] }
  }
}
const spokenHours: Record<string, number> = {
  час: 1,
  часу: 1,
  часа: 1,
  один: 1,
  два: 2,
  двух: 2,
  двум: 2,
  три: 3,
  трем: 3,
  трех: 3,
  четыре: 4,
  четырем: 4,
  четырех: 4,
  пять: 5,
  пяти: 5,
  шесть: 6,
  шести: 6,
  семь: 7,
  семи: 7,
  восемь: 8,
  восьми: 8,
  девять: 9,
  девяти: 9,
  десять: 10,
  десяти: 10,
  одиннадцать: 11,
  одиннадцати: 11,
  двенадцать: 12,
  двенадцати: 12,
}
function returnTime(text: string) {
  // Restrict word conversion to clock expressions: "до двух встреч" and
  // "до часа на улице" are not specific return times.
  const normalized = text.replace(
    /(?:^|[\s,])([а-я]+)(?=\s+(?:вечера|ночи|дня(?![а-я])|утра))/g,
    (whole, word: string) =>
      spokenHours[word] ? whole.replace(word, String(spokenHours[word])) : whole,
  )
  const time =
    /(?:^|[\s,.])(?:до|к|вернусь(?: домой)?(?: в| около)?|буду дома(?: в| около)?|домой(?: в| к)?)\s*(\d{1,2})(?:[:.][0-5]\d)?(?![\d:.]\d)(?!\d|\s*(?:[-–]\s*\d|мин|градус|°|км|метр|руб|₼|azn))\s*(утра|ночи|дня|вечера)?/g
  let result: number | undefined
  for (const match of normalized.matchAll(time)) {
    let hour = Number(match[1])
    if (hour > 24) continue
    if (hour < 12 && (match[2] === 'вечера' || match[2] === 'дня')) hour += 12
    if (hour === 24 || (hour === 12 && match[2] === 'ночи')) hour = 0
    result = hour
  }
  if (result !== undefined) return result
  if (/(?:до|к|в)\s+полуноч/.test(text)) return 0
  if (/вечером|до вечера/.test(text)) return 21
}

// Only explicit readings are accepted. A time, size, walking distance or
// budget is not a temperature. A forecast selected by the user stays active.
export function describedWeather(request: string) {
  const text = cleanText(request).replace(
    /(минус|плюс)\s+([а-я]+)(?:\s+([а-я]+))?/g,
    (all, sign: string, num: string, rest?: string) => {
      const words =
        'ноль один два три четыре пять шесть семь восемь девять десять одиннадцать двенадцать тринадцать четырнадцать пятнадцать шестнадцать семнадцать восемнадцать девятнадцать двадцать'.split(
          ' ',
        )
      const first =
        ({ тридцать: 30, сорок: 40, пятьдесят: 50 } as Record<string, number>)[num] ?? words.indexOf(num)
      if (first < 0) return all
      const second = words.indexOf(rest ?? '')
      const pair = first >= 20 && second > 0 && second < 10
      return sign + ' ' + (first + (pair ? second : 0)) + (rest && !pair ? ' ' + rest : '')
    },
  )
  const result: Partial<Pick<Weather, 'temp' | 'later' | 'sky'>> = {}
  const numbers = /(?:^|[\s,(])([+-]|плюс\s*|минус\s*)?(\d{1,2})(?!\d|[.:]\d)\s*(°|градус[а-я]*)?/g
  for (const match of text.matchAll(numbers)) {
    if (!match[1] && !match[3]) continue
    const reading =
      Number(match[2]) * (match[1]?.trim() === '-' || match[1]?.trim() === 'минус' ? -1 : 1)
    if (Math.abs(reading) > 60) continue
    const later =
      /(?:вечер[а-я]*|к ночи|позже|потом|ночью|похолодает|опустится)\s*(?:до|будет|около|примерно)?\s*$/.test(
        text.slice(0, match.index),
      )
    if (later || result.temp !== undefined) result.later = reading
    else result.temp = reading
  }
  if (positiveMatch(text, /снег(?:опад)?(?:а|ом)?(?![а-я])|метель/)) result.sky = 'snow'
  else if (positiveMatch(text, /дожд(?:ь|я|и|ем|ик)(?![а-я])|ливень|моросит|гроза/)) result.sky = 'rain'
  else if (/солнечн|ясно(?![а-я])/.test(text)) result.sky = 'sun'
  else if (
    /облачн|пасмурн|без (?:осадков|дождя|снега)|(?:осадков|дождя|снега) (?:нет|не будет)|сухо(?![а-я])/.test(
      text,
    )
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
  const events = order.filter((e) => e.k !== 'walk' || order.length === 1 || e.word !== 'пешком')
  const result = { ...day }
  if (events.length) {
    result.occasion = events[0].k
    result.second = events[1]?.k
  }
  const walk = positiveMatch(
    text,
    /много ход|много идти|пешком|долго гуля|на ногах|долгая прогул|долго ход/,
  )
  const shortTrip = /(?:на машине|на такси|за рулем|не (?:буду )?(?:ходить|гулять)|без прогулок)/.test(
    text,
  )
  if (walk) {
    result.walking = true
    result.outside = 'long'
  } else if (shortTrip || /не пешком/.test(text)) {
    result.walking = false
    result.outside = 'short'
  }
  const minutes = text.match(/(?:^|\s)(\d{1,3})\s*мин(?:ут[а-я]*)?(?![а-я])/)
  const duration = minutes
    ? Number(minutes[1])
    : /полчаса|пол часа/.test(text)
      ? 30
      : /час пешком|час на улице|на улице (?:до )?час(?![а-я])/.test(text)
        ? 60
        : undefined
  if (duration !== undefined) {
    result.outside = duration <= 15 ? 'short' : duration <= 60 ? 'medium' : 'long'
    if (walk) result.walking = duration > 15
  }
  if (
    /полтора часа|больше часа|весь день на улице|(?:[2-9]|два|три|четыре|пять|несколько) час/.test(
      text,
    ) &&
    !/(?:до|вернусь в|домой в)\s+\d{1,2}\s+час/.test(text)
  )
    result.outside = 'long'
  if (/гулять до вечера|гуляю до вечера|весь день гуля/.test(text)) {
    result.outside = 'long'
    result.walking = true
  }
  if (/строг|дресс.?код|формально|деловой стиль/.test(text)) result.strict = true
  if (
    /без (?:строг[а-я]* )?дресс|не\s*строг|дресс.?кода (?:нет|не будет)|свободный дресс|неформально/.test(
      text,
    )
  )
    result.strict = false
  result.returnHour = returnTime(text) ?? result.returnHour
  if (/тепле|зяб|мерз|потепл/.test(text)) result.mode = 'warm'
  if (/смел|ярч|ярко/.test(text)) result.mode = 'bold'
  if (/проще|спокойн|сдержан|не ярко/.test(text)) result.mode = 'simple'
  if (/как обычно/.test(text)) result.mode = 'classic'
  return result
}
