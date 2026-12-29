import { z } from 'zod'
import { keys, occasions, plusDay, slots, type Day, type Garment, type Profile } from './model'

export const patterns = {
  accent: 'One bold color',
  layers: 'Layers',
  mono: 'Two pieces in one color',
  repeat: 'Match your shoes to your outfit',
  contrast: 'Light and dark',
  line: 'Shirt or sweater with straight-leg bottoms',
  quiet: 'Two muted colors, no prints',
  pattern: 'A single print with solid colors',
}
const text = (n: number) => z.string().trim().min(1).max(n)
const id = text(64).regex(/^[a-z0-9_-]+$/)
const ruleSchema = z
  .object({
    id,
    title: text(52),
    explanation: text(144),
    match: z.enum(keys(patterns)),
    start: z.iso.date(),
    end: z.iso.date(),
    source: text(120),
    author: text(60),
    season: text(40),
    cities: z.array(text(90)).max(24).default([]),
    contexts: z
      .array(z.enum(keys(occasions)))
      .max(8)
      .default([]),
    exclude: z
      .array(z.enum(keys(occasions)))
      .max(8)
      .default([]),
    requires: z
      .array(z.enum(keys(slots)))
      .max(7)
      .default([]),
  })
  .strict()
  .refine(
    (r) => r.start <= r.end && r.end <= plusDay(r.start, 27),
    'A styling tip must run for 1 to 28 days.',
  )
  .refine((r) => !r.contexts.some((c) => r.exclude.includes(c)), 'Conflicting occasions.')
  .refine(
    (r) =>
      !(r.requires.includes('one') && (r.requires.includes('top') || r.requires.includes('bottom'))),
    'A dress and separates cannot both be required.',
  )
export const editionSchema = z
  .object({
    version: id,
    issued: z.iso.date(),
    rules: z.array(ruleSchema).max(64),
  })
  .strict()
  .refine(
    (e) => new Set(e.rules.map((r) => r.id)).size === e.rules.length,
    'Each styling tip needs a unique ID.',
  )
export type Edition = z.infer<typeof editionSchema>
type Rule = Edition['rules'][number]
export type Trend = Rule & { matches: (items: Garment[]) => boolean }

// These are styling exercises, not claims about popularity or shop inventory.
const schedule = [
  ['accent', 'A pop of color', 'Let one vibrant shade stand out against a neutral base.'],
  ['layers', 'Layer up', 'Add a second layer over a simple top.'],
  ['mono', 'Tone on tone', 'Repeat one color in two pieces.'],
  ['contrast', 'Light and shade', 'Pair a light piece with a dark one to define the silhouette.'],
  ['repeat', 'A matching detail', 'Echo the color of your shoes in another piece.'],
  ['quiet', 'Two neutrals', 'Combine two neutral shades and skip the prints.'],
  ['pattern', 'In focus', 'Choose one print and keep the rest solid.'],
  ['line', 'Clean lines', 'Try a shirt or sweater with straight-leg pants or jeans.'],
] as const
const issue = '2026-12-01'
export const baseEdition = editionSchema.parse({
  version: 'studio-01',
  issued: issue,
  rules: schedule.map(([match, title, explanation], i) => ({
    id: match,
    match,
    title,
    explanation,
    author: 'DRESSCODE',
    source: 'Studio selection',
    season: 'All regions',
    start: plusDay('2026-12-04', i * 28),
    end: plusDay('2026-12-04', i * 28 + 27),
  })),
})
const neutral = (i: Garment) =>
  ['black', 'white', 'grey', 'ivory', 'tan', 'charcoal', 'navy', 'brown'].includes(i.color)
export function matchesRule(rule: Rule, items: Garment[]) {
  if (!rule.requires.every((slot) => items.some((g) => g.slot === slot))) return false
  switch (rule.match) {
    case 'accent':
      return items.filter((i) => !neutral(i)).length === 1
    case 'layers':
      return items.some((i) => i.slot === 'layer')
    case 'mono':
      return new Set(items.map((i) => i.color)).size < items.length
    case 'repeat':
      return items.some(
        (i) => i.slot !== 'shoes' && i.color === items.find((g) => g.slot === 'shoes')?.color,
      )
    case 'contrast':
      return (
        items.some((i) => ['ivory', 'white', 'sky'].includes(i.color)) &&
        items.some((i) => ['black', 'navy', 'charcoal'].includes(i.color))
      )
    case 'line':
      return (
        items.some(
          (i) =>
            i.slot === 'bottom' && i.fit === 'regular' && /trousers|pants|jeans|chinos/i.test(i.name),
        ) && items.some((i) => i.slot === 'top' && /(?<!t-)shirt|sweater|jumper/i.test(i.name))
      )
    case 'quiet':
      return (
        items.every((i) => neutral(i) && !i.pattern) && new Set(items.map((i) => i.color)).size === 2
      )
    case 'pattern':
      return items.filter((i) => i.pattern).length === 1
  }
}
export function conditionsFor(
  day: Day,
  profile: Profile,
  edition: Edition = baseEdition,
): Trend | undefined {
  if (!profile.trends || day.date < edition.issued) return
  const city = day.weather.place?.city?.toLowerCase()
  const context = day.second ? [day.occasion, day.second] : [day.occasion]
  const rule = edition.rules.find(
    (t) =>
      t.start <= day.date &&
      day.date <= t.end &&
      !profile.hiddenStyles?.includes(t.id) &&
      (!t.cities.length || t.cities.some((c) => c.toLowerCase() === city)) &&
      (!t.contexts.length || t.contexts.some((c) => context.includes(c))) &&
      !t.exclude.some((c) => context.includes(c)),
  )
  if (rule) return { ...rule, matches: (items) => matchesRule(rule, items) }
}
