import { palette, preferencesFor } from './pairLearning'
import translations from './translations.json'
import { library, byAsset } from './catalog'
import { condition, staleWeather, type Day, type Garment, type Vault } from './model'
import { blockedBy, raining, scorePairs } from './stylist'

export function category(i: Garment) {
  if (i.slot !== 'extra') return i.slot
  const key = i.name.toLowerCase()
  if (
    /\b(hat|cap|beanie|beret|fedora|bucket|panama|headwear|şapka|papaq)\b/.test(key) ||
    translations.search.hats.some((x) => key.includes(x))
  )
    return 'hat'
  if (
    /bag|clutch|purse|tote|backpack|çanta/.test(key) ||
    translations.search.bags.some((x) => key.includes(x))
  )
    return 'bag'
  if (i.asset === 'cap') return 'hat'
  if (i.asset === 'bag' && !i.photo && i.source === 'template') return 'bag'
  return 'extra'
}
const labels = {
  hat: 'Hats',
  top: 'Tops',
  bottom: 'Bottoms',
  one: 'Dresses',
  shoes: 'Shoes',
  layer: 'Layers',
  outer: 'Outerwear',
  bag: 'Bags',
  extra: 'Accessories',
}
const catalog: Garment[] = [
  ...library,
  { ...byAsset.cap, id: 'beanie', name: 'Knit beanie', warmth: 3, color: 'ivory', formal: 1 },
  { ...byAsset.cap, id: 'brim', name: 'Wide-brim hat', color: 'tan', formal: 3 },
  { ...byAsset.cap, id: 'beret', name: 'Wool beret', warmth: 2, color: 'black', formal: 3 },
  { ...byAsset.bag, id: 'tote', name: 'Canvas tote', color: 'ivory', formal: 1 },
  { ...byAsset.bag, id: 'satchel', name: 'Leather bag', color: 'brown', formal: 3 },
]
export function hasForecast(d: Day) {
  return d.weather.manual ? !!d.weather.confirmed : !staleWeather(d.weather)
}
export function forecastText(d: Day) {
  const w = d.weather
  if (!hasForecast(d))
    return w.manual ? 'Choose city for weather-based matches' : 'Forecast expired · Refresh'
  return [
    w.manual ? 'Manual' : w.place?.city,
    w.temp + '°C',
    condition[w.sky],
    'Low ' + Math.min(w.temp, w.later) + '°',
    w.wind >= 25 ? 'Wind ' + w.wind + ' km/h' : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
export function weatherAdvice(d: Day) {
  if (!hasForecast(d)) return 'Choose your city or enter conditions to adapt the suggestions.'
  const w = d.weather,
    low = Math.min(w.temp, w.later)
  const notes = [
    low < 7
      ? 'Insulated coat and warm shoes'
      : low < 15
        ? 'Take a warm layer'
        : low >= 25
          ? 'Light, breathable pieces'
          : w.temp - low >= 5
            ? 'Bring a removable layer'
            : 'Light layers for mild weather',
  ]
  if (raining(d)) notes.push('water-resistant shoes')
  if (w.wind >= 25) notes.push('a windproof shell')
  return notes.join(' · ')
}
export function matchGroups(v: Vault, anchor: Garment) {
  const day = v.day,
    base = category(anchor)
  const known = hasForecast(day),
    low = Math.min(day.weather.temp, day.weather.later)
  const score = scorePairs(v, anchor),
    feedback = preferencesFor(v.profile, day.occasion)
  const order: (keyof typeof labels)[] = [
    'hat',
    'shoes',
    'top',
    'bottom',
    'one',
    'outer',
    'layer',
    'bag',
    'extra',
  ]
  if (known && (raining(day) || low < 10)) order.unshift(...order.splice(order.indexOf('outer'), 1))
  const groups = order.filter(
    (group) =>
      group !== base &&
      !(anchor.slot === 'one' && ['top', 'bottom'].includes(group)) &&
      !(['top', 'bottom'].includes(anchor.slot) && group === 'one') &&
      !(anchor.slot === 'extra' && ['extra', 'bag', 'hat'].includes(group)),
  )
  return groups.flatMap((group) => {
    const rank = (pool: Garment[], idea: boolean) =>
      pool
        .flatMap((item) => {
          if (item.id === anchor.id || category(item) !== group || blockedBy(item, day, v.profile))
            return []
          if (
            known &&
            ((low >= 24 && item.warmth >= 3) ||
              (low < 10 && group === 'hat' && !item.warmth) ||
              (low < 7 && group === 'outer' && item.warmth < 2) ||
              (low >= 26 && group === 'outer' && !raining(day)))
          )
            return []
          if (
            (anchor.slot === 'layer' &&
              anchor.fit === 'loose' &&
              group === 'outer' &&
              item.fit === 'slim') ||
            (anchor.slot === 'outer' &&
              anchor.fit === 'slim' &&
              group === 'layer' &&
              item.fit === 'loose')
          )
            return []
          const pairing = palette(anchor, item)
          const preference = feedback(anchor, item)
          const level = Math.abs(anchor.formal - item.formal)
          const wet = known && raining(day) && ['outer', 'shoes'].includes(group)
          const warm = known && low < 12 && item.warmth >= 2
          const breeze = known && day.weather.wind >= 25 && item.wind === 'yes'
          const points =
            score(item) +
            pairing.value +
            (preference === false ? -3 : preference === true ? 1 : 0) -
            level * 0.65 -
            (item.pattern && anchor.pattern ? 2 : 0) +
            (wet && item.rain === 'yes' ? 4 : 0) +
            (warm ? 1.8 : 0) +
            (breeze ? 2 : 0)
          const reason =
            wet && item.rain === 'yes'
              ? 'Rain protection'
              : breeze
                ? 'Blocks wind'
                : warm
                  ? 'Extra warmth'
                  : preference === true
                    ? 'You liked this pairing'
                    : preference === false
                      ? 'Less like this'
                      : pairing.kind
          return [{ item, idea, points, reason }]
        })
        .sort((a, b) => b.points - a.points)
    const owned = rank(v.items, false)
    const ideas = rank(catalog, true).filter(
      (x) => !owned.some((o) => o.item.asset === x.item.asset && o.item.color === x.item.color),
    )
    const entries = [...owned.slice(0, 12), ...ideas.slice(0, Math.max(0, 3 - owned.length))]
    return entries.length ? [{ key: group, title: labels[group], entries }] : []
  })
}
