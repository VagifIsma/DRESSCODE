import type { Profile, Slot } from './model'

export const measures = { chest: 'Грудь', waist: 'Талия', hips: 'Бёдра' }
export type Measure = keyof typeof measures
export type Values = Partial<Pick<Profile, Measure | 'height'>>
export const chartKinds = {
  chest: 'Верх',
  bottom: 'Низ',
  waist: 'Талия',
  fitted: 'Приталенный верх',
  full: 'Платье',
}
export type ChartKind = keyof typeof chartKinds
export const chartFields: Record<ChartKind, Measure[]> = {
  chest: ['chest'],
  bottom: ['waist', 'hips'],
  waist: ['waist'],
  fitted: ['chest', 'waist'],
  full: ['chest', 'waist', 'hips'],
}
export const kindFor = (slot?: Slot): ChartKind =>
  slot === 'one' ? 'full' : slot === 'bottom' ? 'bottom' : 'chest'
export type Range = { min: number; max: number }
export type SizeRow = { size: string } & Partial<Record<Measure, Range>>
export type DraftRow = Record<Measure | 'size', string>
export const emptyRow = (): DraftRow => ({ size: '', chest: '', waist: '', hips: '' })
export function parseRange(text: string) {
  const parts = text
    .trim()
    .replaceAll(',', '.')
    .match(/^(\d{2,3}(?:\.\d+)?)\s*(?:[-–—−…]|\.\.)\s*(\d{2,3}(?:\.\d+)?)$/)
  if (!parts) return
  const min = Number(parts[1]),
    max = Number(parts[2])
  if (min >= 20 && max <= 300 && min < max) return { min, max }
}
export function parseRows(rows: DraftRow[], fields: Measure[]) {
  const result: SizeRow[] = []
  for (const [index, raw] of rows.entries()) {
    const size = raw.size.trim()
    if (!size && fields.every((f) => !raw[f].trim())) continue
    if (!size || size.length > 16) throw Error('Укажи обозначение размера в строке ' + (index + 1) + '.')
    if (result.some((r) => r.size.toLowerCase() === size.toLowerCase()))
      throw Error('Размер ' + size + ' повторяется.')
    const entry: SizeRow = { size }
    for (const f of fields) {
      const range = parseRange(raw[f])
      if (!range)
        throw Error(
          'Строка ' +
            (index + 1) +
            '. В поле «' +
            measures[f] +
            '» нужен диапазон в сантиметрах, например 86–92.',
        )
      entry[f] = range
    }
    result.push(entry)
  }
  if (!result.length) throw Error('Добавь хотя бы один размер из таблицы марки.')
  return result
}
export function pasteRows(raw: string, fields: Measure[]) {
  const rows = raw
    .split(/\r?\n/)
    .filter((s) => s.trim())
    .map((s) => {
      const [size, ...ranges] = s
        .trim()
        .replace(/\s*([-–—−…])\s*/g, '$1')
        .split(/[;\s|]+/)
      if (ranges.length !== fields.length)
        throw Error('В каждой строке нужны размер и диапазон для каждого поля.')
      const row = emptyRow()
      row.size = size
      fields.forEach((f, i) => (row[f] = ranges[i]))
      return row
    })
  if (rows.length > 15) throw Error('За раз можно проверить до 15 размеров.')
  parseRows(rows, fields)
  return rows
}
export function matchSizes(values: Values, rows: SizeRow[], fields: Measure[]) {
  for (const field of fields) {
    const n = values[field]
    if (!n || !Number.isFinite(n) || n < 20 || n > 300)
      throw Error('Укажи мерку «' + measures[field] + '» в сантиметрах.')
  }
  const comparisons = rows.map((row) => {
    const misses: Measure[] = []
    let deviation = 0
    for (const field of fields) {
      const value = values[field]!,
        range = row[field]
      if (!range) throw Error('Неполная строка размера.')
      if (value < range.min || value > range.max) misses.push(field)
      deviation += Math.abs(value - (range.max + range.min) / 2) / (range.max - range.min)
    }
    return { size: row.size, misses, deviation }
  })
  const matches = comparisons
    .filter((r) => r.misses.length === 0)
    .sort((a, b) => a.deviation - b.deviation)
  return { matches: matches.slice(0, 2).map((m) => m.size), comparisons }
}
