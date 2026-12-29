import { byAsset } from './catalog'
import { colors, type Garment } from './model'

// Match garment words on the device. Only uniquely identified positive
// requests are applied. Unclear references stay available as explicit choices.
const forms: Record<string, RegExp> = {
  bomber: /бомбер/,
  cream: /джемпер|свитер/,
  trousers: /брюк|штан/,
  loafers: /лофер/,
  denim: /джинсов[а-я]* курт/,
  oxford: /рубаш/,
  sneakers: /\bкед|(?:^|[\s,])кед[а-я]*/,
  jeans: /джинс(?!ов[а-я]* курт)/,
  blazer: /пиджак|блейзер/,
  tank: /трикотажн[а-я]* топ|майк/,
  boots: /челси|ботин/,
  skirt: /юбк/,
  wrap: /плать/,
  ruby: /плать/,
  flats: /туфл/,
  bag: /сумк/,
  coat: /пальто/,
  hoodie: /худи|толстов/,
  trainers: /кроссов/,
  sweats: /джоггер|спортивн[а-я]* штан/,
  raincoat: /дождевик|куртк/,
  tee: /футбол/,
  sandals: /сандал/,
  shorts: /шорт/,
  puffer: /пуховик|куртк/,
  navy: /водолаз/,
  scarf: /шарф/,
  socks: /носк/,
  stripe: /тельняш/,
  cardigan: /кардиган/,
  cap: /кепк|бейсболк/,
  chinos: /чинос|брюк/,
}
const clean = (s: string) => s.toLowerCase().replaceAll('ё', 'е').replaceAll('-', ' ')
function stems(s: string) {
  return clean(s)
    .split(/[^а-яa-z]+/)
    .filter((word) => word.length >= 4)
    .map((word) =>
      word.replace(/(ого|ому|ими|ому|ыми|ая|ый|ые|ое|ой|ых|ий|ка|ах|ях|ом|ам|ов|у|а|ы|и|е|я)$/, ''),
    )
    .filter((word) => word.length >= 4)
}
export function mentioned(text: string, items: Garment[]) {
  const q = clean(text)
  const groups = new Map<string, Garment[]>()
  for (const part of q.split(/[,.!?;\n]/)) {
    if (
      !/(хочу|с мо|в мо|в эт|надеть|наден|остав|подбер|подбир|закреп|добав|выбер|любим|буду в|несу|возьм)/.test(
        part,
      )
    )
      continue
    for (const i of items) {
      const match = i.asset && forms[i.asset] ? part.match(forms[i.asset]) : null
      const fallback =
        i.asset && i.name === byAsset[i.asset]?.name
          ? []
          : stems(i.name).filter(
              (stem) =>
                !['светл', 'темн', 'черн', 'красн', 'белый', 'синяя', 'серы', 'любим'].includes(stem),
            )
      const at =
        match?.index ??
        fallback
          .map((word) => part.indexOf(word))
          .filter((n) => n >= 0)
          .sort((a, b) => a - b)[0]
      if (at === undefined || /(?:^|\s)(?:без|не|кроме|убери)\s+[^,;]{0,24}$/.test(part.slice(0, at)))
        continue
      const list = groups.get(i.slot) ?? []
      if (!list.includes(i)) list.push(i)
      groups.set(i.slot, list)
    }
  }
  return [...groups.values()].map((rows) => {
    const colored = rows.filter((i) => q.includes(clean(colors[i.color][0]).replace(/(ый|ий|ой)$/, '')))
    return colored.length ? colored : rows
  })
}

// Negative requests are day-scoped and may name more than one garment.
export function exclusions(text: string, items: Garment[]) {
  const phrases = clean(text)
    .split(/[.!?;\n]/)
    .flatMap((s) =>
      s
        .split(/(?:^|[\s,])(?:без|никаких|не хочу|исключи|кроме|убери|не надевай|не предлагай)\s+/)
        .slice(1)
        .map((part) => part.split(/(?:^|[\s,])(?:но|а|хочу|надень|оставь|лучше|возьми|давай|с)\s+/)[0]),
    )
  return items.filter((i) =>
    phrases.some(
      (phrase) =>
        (i.asset && forms[i.asset]?.test(phrase)) ||
        stems(i.name).some(
          (s) =>
            s.length >= 4 &&
            phrase.includes(s) &&
            !['белы', 'черн', 'серы', 'сини', 'темн', 'красн', 'прям'].includes(s),
        ),
    ),
  )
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
