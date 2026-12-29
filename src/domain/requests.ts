import { byAsset } from './catalog'
import { colors, type Garment } from './model'
const forms: Record<string, RegExp> = {
  bomber: /\bbomber\b/,
  cream: /\b(sweater|jumper|pullover)\b/,
  trousers: /\b(pants|trousers)\b/,
  loafers: /\bloafers?\b/,
  denim: /\bdenim jacket\b/,
  oxford: /(?<!\bt )\b(shirt|oxford)\b/,
  sneakers: /\bsneakers?\b/,
  jeans: /\bjeans\b/,
  blazer: /\bblazer\b/,
  tank: /\b(tank|knit top)\b/,
  boots: /\b(chelsea|boots?)\b/,
  skirt: /\bskirt\b/,
  wrap: /\bdress(?! code)\b/,
  ruby: /\bdress(?! code)\b/,
  flats: /\bflats\b/,
  bag: /\b(bag|handbag|purse)\b/,
  coat: /\b(coat|overcoat)\b/,
  hoodie: /\b(hoodie|sweatshirt)\b/,
  trainers: /\b(trainers?|running shoes)\b/,
  sweats: /\b(joggers|sweatpants|track pants)\b/,
  raincoat: /\b(raincoat|rain jacket)\b/,
  tee: /\b(t ?shirt|tee)\b/,
  sandals: /\bsandals?\b/,
  shorts: /\bshorts\b/,
  puffer: /\bpuffer\b/,
  navy: /\bturtleneck\b/,
  scarf: /\bscarf\b/,
  socks: /\bsocks?\b/,
  stripe: /\b(striped top|breton)\b/,
  cardigan: /\bcardigan\b/,
  cap: /\bcap\b/,
  chinos: /\b(chinos|pants|trousers)\b/,
}
const clean = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('-', ' ')
    .replaceAll('’', "'")
    .replace(/\bgrey\b/g, 'gray')
function matches(part: string, item: Garment) {
  if (item.slot === 'shoes' && /(?<!running )\bshoes\b/.test(part)) return true
  if (item.asset && forms[item.asset]?.test(part)) return true
  if (item.asset && item.name === byAsset[item.asset]?.name) return false
  const words = part.split(/[^a-z]+/)
  return clean(item.name)
    .split(/[^a-z]+/)
    .some(
      (word) =>
        word.length >= 4 &&
        words.includes(word) &&
        !['light', 'dark', 'favorite', 'favourite', 'straight', ...Object.keys(colors), 'gray'].includes(
          word,
        ),
    )
}
// Keep the scope of a request across lists, but reset it at sentence boundaries.
function requests(text: string, items: Garment[], negative: boolean) {
  const groups = new Map<string, Garment[]>()
  for (const sentence of clean(text).split(/[.!?;\n]/)) {
    let active = false
    for (const part of sentence.split(
      /(?=\b(?:no|without|don't|do not|not|skip|avoid|except|leave out|but|i want|instead|please keep|(?<!not )(?<!don't )include)\b)/,
    )) {
      if (/^(no|without|don't|do not|not|skip|avoid|except|leave out)\b/.test(part)) active = negative
      else if (
        /\b(want|my|these|this|wear|wearing|keep|include|choose|pin|add|favorite|favourite|take|bring|pick|but|instead)\b/.test(
          part,
        )
      )
        active = !negative
      if (!active) continue
      const candidates = items.filter((i) => matches(part, i))
      for (const i of candidates) {
        const list = groups.get(i.slot) ?? []
        const hasColor = (item: Garment) =>
          part.split(/\b/).includes(clean(colors[item.color][0])) ||
          part.includes(clean(colors[item.color][0]) + ' ')
        if (!hasColor(i) && candidates.some((j) => j.slot === i.slot && hasColor(j))) continue
        if (!list.includes(i)) list.push(i)
        groups.set(i.slot, list)
      }
    }
  }
  return [...groups.values()]
}
export function mentioned(text: string, items: Garment[]) {
  return requests(text, items, false)
}
export function exclusions(text: string, items: Garment[]) {
  return requests(text, items, true).flat()
}
export function matchWanted(day: import('./model').Day, items: Garment[]) {
  if (day.omitted?.length)
    day = {
      ...day,
      omitted: Array.from(
        new Set([
          ...day.omitted,
          ...items.filter((i) => i.asset && day.omitted!.includes(i.asset)).map((i) => i.id),
        ]),
      ),
    }
  if (!day.wanted?.length) return day
  const pins = day.pinned.slice()
  const left = day.wanted.filter((id) => {
    const candidates = items.filter(
      (i) => i.status === 'ready' && i.asset === id && !day.omitted?.includes(i.id),
    )
    if (candidates.length !== 1) return true
    if (!pins.some((k) => items.find((i) => i.id === k)?.slot === candidates[0].slot))
      pins.push(candidates[0].id)
    return false
  })
  return { ...day, pinned: pins.slice(-7), wanted: left }
}
