import { fits, type Garment, type Profile, type Wear } from './model'

const words = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replaceAll('ё', 'е')
    .match(/[\p{L}]+/gu) ?? []
const common = [
  /^(шерст[а-я]*|wool|woolen|woollen|merino|меринос[а-я]*)$/,
  /^(хлоп[ок][а-я]*|хб|cotton)$/,
  /^(лен|льна|льнян[а-я]*|linen|flax)$/,
  /^(полиэст[а-я]*|polyester)$/,
  /^(акрил[а-я]*|acrylic)$/,
  /^(нейлон[а-я]*|nylon)$/,
  /^(кож[а-я]*|leather)$/,
  /^(замш[а-я]*|suede)$/,
  /^(шелк[а-я]*|silk)$/,
  /^(кашемир[а-я]*|cashmere)$/,
  /^(вискоз[а-я]*|viscose)$/,
  /^(эластан[а-я]*|elastane|spandex)$/,
]
function fabric(text: string) {
  return (
    ' ' +
    words(text)
      .map((word) => {
        const group = common.findIndex((test) => test.test(word))
        return group < 0 ? word : '#' + group
      })
      .join(' ') +
    ' '
  )
}
export function parseMaterials(text: string) {
  const entries = [
    ...new Set(
      text
        .split(/[,;\n]+/)
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean),
    ),
  ]
  if (entries.length > 12) return { error: 'Укажи не больше 12 материалов.' }
  if (entries.some((s) => s.length < 2 || s.length > 32 || !words(s).length))
    return { error: 'Для каждого материала укажи название от 2 до 32 символов.' }
  return { entries }
}
export function excludedByStyle(item: Garment, p: Profile) {
  if (
    item.slot !== 'extra' &&
    item.slot !== 'shoes' &&
    item.fit !== 'any' &&
    p.avoidFits?.includes(item.fit)
  )
    return 'в профиле исключена посадка «' + fits[item.fit].toLowerCase() + '»'
  if (!p.avoidMaterials?.length) return ''
  if (!item.material?.trim())
    return p.requireMaterial ? 'не указан состав, а в профиле нужны вещи с составом' : ''
  const material = fabric(item.material)
  const blocked = p.avoidMaterials.find((s) => words(s).length && material.includes(fabric(s)))
  return blocked ? 'в профиле исключён материал «' + blocked + '»' : ''
}

export function comfortHistory(rows: Wear[], items: Garment[]) {
  const actual = rows.filter((w) => w.status === 'worn' || w.status === 'changed')
  const sensations = actual.filter((w) => w.feedback === 'cold' || w.feedback === 'hot')
  const delta = (w: Wear) => (w.feedback === 'cold' ? 1 : -1)
  const bias = (area: Wear['feedbackArea']) =>
    Math.sign(
      sensations.filter((w) => (w.feedbackArea ?? 'whole') === area).reduce((n, w) => n + delta(w), 0),
    )
  const shoes = bias('feet')
  const upper = bias('upper')
  const target = (area: 'feet' | 'upper', shift: number) => {
    if (!shift) return
    const prior = sensations
      .slice()
      .reverse()
      .find((w) => w.feedbackArea === area && delta(w) === shift)
    if (!prior) return
    const ids = prior.actual ?? prior.items
    const matching = items.filter(
      (i) =>
        ids.includes(i.id) &&
        (area === 'feet' ? i.slot === 'shoes' : ['one', 'top', 'layer', 'outer'].includes(i.slot)),
    )
    if (!matching.length) return
    return matching.reduce((n, i) => n + i.warmth, 0)
  }
  return {
    shoes,
    upper,
    previousShoes: target('feet', shoes),
    previousUpper: target('upper', upper),
    whole: bias('whole'),
    lessFormal: actual.filter((w) => w.feedback === 'formal').length >= 2,
  }
}
