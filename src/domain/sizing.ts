import type { Profile, Slot } from './model'

export const measures = { chest: 'Chest', waist: 'Waist', hips: 'Hips' }
export type Measure = keyof typeof measures
export type Values = Partial<Pick<Profile, Measure | 'height'>>
export const chartKinds = {
  chest: 'Tops',
  bottom: 'Bottoms',
  waist: 'Waist',
  fitted: 'Fitted top',
  full: 'Dress',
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
    if (!size || size.length > 16) throw Error('Enter a size label in row ' + (index + 1) + '.')
    if (result.some((r) => r.size.toLowerCase() === size.toLowerCase()))
      throw Error('Size ' + size + ' appears twice.')
    const entry: SizeRow = { size }
    for (const f of fields) {
      const range = parseRange(raw[f])
      if (!range)
        throw Error(
          'Row ' +
            (index + 1) +
            '. Enter a range for “' +
            measures[f] +
            '” in centimeters, such as 86–92.',
        )
      entry[f] = range
    }
    result.push(entry)
  }
  if (!result.length) throw Error('Add at least one size from the brand’s chart.')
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
        throw Error('Each row needs a size and a range for each measurement.')
      const row = emptyRow()
      row.size = size
      fields.forEach((f, i) => (row[f] = ranges[i]))
      return row
    })
  if (rows.length > 15) throw Error('Check up to 15 sizes at a time.')
  parseRows(rows, fields)
  return rows
}
export function matchSizes(values: Values, rows: SizeRow[], fields: Measure[]) {
  for (const field of fields) {
    const n = values[field]
    if (!n || !Number.isFinite(n) || n < 20 || n > 300)
      throw Error('Enter your measurement for “' + measures[field] + '” in centimeters.')
  }
  const comparisons = rows.map((row) => {
    const misses: Measure[] = []
    let deviation = 0
    for (const field of fields) {
      const value = values[field]!,
        range = row[field]
      if (!range) throw Error('Incomplete size row.')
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
