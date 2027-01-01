import { colors, type Garment, type Profile, type Occasion } from './model'

type Piece = Pick<Garment, 'asset' | 'slot' | 'color' | 'formal' | 'pattern' | 'warmth' | 'fit'>
export type Reaction = NonNullable<Profile['pairReactions']>[number]
export const describe = ({ asset, slot, color, formal, pattern, warmth, fit }: Piece) => ({
  asset,
  slot,
  color,
  formal,
  pattern,
  warmth,
  fit,
})
const space = Object.fromEntries(
  Object.entries(colors).map(([name, [, value]]) => {
    const [r, g, b] = [1, 3, 5].map((n) => parseInt(value.slice(n, n + 2), 16) / 255)
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b),
      range = max - min
    const hue = !range
      ? 0
      : max === r
        ? (g - b) / range
        : max === g
          ? 2 + (b - r) / range
          : 4 + (r - g) / range
    return [
      name,
      {
        hue: ((hue + 6) % 6) * 60,
        light: (max + min) / 2,
        neutral: range < 0.12 || ['ivory', 'navy', 'brown', 'tan'].includes(name),
      },
    ]
  }),
)
export function palette(a: Piece, b: Piece) {
  const x = space[a.color],
    y = space[b.color]
  const d = Math.abs(x.hue - y.hue),
    angle = Math.min(d, 360 - d)
  const contrast = Math.abs(x.light - y.light)
  if (a.color === b.color) return { kind: 'Tonal match', value: 1.1 }
  if (contrast > 0.43 && (x.neutral || y.neutral)) return { kind: 'Light and dark', value: 1.3 }
  if (x.neutral || y.neutral) return { kind: 'Neutral pairing', value: 1 }
  if (angle <= 48) return { kind: 'Related hues', value: 1.1 }
  if (angle > 145) return { kind: 'Complementary hues', value: 1.15 }
  return { kind: 'Bold contrast', value: -0.45 }
}
function signature(p: Piece) {
  return [p.slot, p.asset, p.color, p.fit, p.formal, +p.pattern, p.warmth].join('/')
}
function features(a: Piece, b: Piece, occasion: Occasion) {
  const [x, y] = a.slot < b.slot || (a.slot === b.slot && signature(a) < signature(b)) ? [a, b] : [b, a]
  const slots = x.slot + '-' + y.slot
  const shades = [x.color, y.color].sort().join('-')
  return [
    'pair:' + signature(x) + '|' + signature(y),
    'tones:' + shades,
    'mood:' + palette(x, y).kind,
    'fit:' + slots + x.fit + y.fit,
    'dress:' + occasion + ':' + x.formal + y.formal,
    'prints:' + Number(x.pattern) + Number(y.pattern),
  ]
}
export function recordReaction(
  p: Profile,
  a: Piece,
  b: Piece,
  occasion: Occasion,
  like: boolean | null,
): Profile {
  const key = features(a, b, occasion)[0]
  const others = (p.pairReactions ?? []).filter(
    (r) => features(r.a, r.b, r.occasion)[0] !== key || r.occasion !== occasion,
  )
  if (like !== null) others.push({ a: describe(a), b: describe(b), occasion, like })
  return { ...p, pairReactions: others.slice(-80) }
}
export function preferencesFor(p: Profile, occasion: Occasion) {
  const votes = new Map<string, boolean>()
  for (const r of p.pairReactions ?? [])
    if (r.occasion === occasion) votes.set(features(r.a, r.b, occasion)[0], r.like)
  return (a: Piece, b: Piece) => (votes.size ? votes.get(features(a, b, occasion)[0]) : undefined)
}
export function reactionFor(p: Profile, a: Piece, b: Piece, occasion: Occasion) {
  return preferencesFor(p, occasion)(a, b)
}
// Small regularized online logistic model. Rebuild from the retained reactions
// so an undone vote has no residual influence. Scores are bounded ranking offsets.
export function trainPairs(p: Profile, occasion: Occasion) {
  const rows = p.pairReactions ?? []
  if (!rows.length) return () => 0
  const weights = new Map<string, number>(),
    scale = [1.7, 1.2, 0.85, 0.65, 0.55, 0.45]
  const raw = (keys: string[]) => keys.reduce((sum, k, i) => sum + (weights.get(k) ?? 0) * scale[i], 0)
  for (const r of rows) {
    const keys = features(r.a, r.b, r.occasion)
    const error = Number(r.like) - 1 / (1 + Math.exp(-raw(keys)))
    keys.forEach((k, i) => weights.set(k, 0.97 * (weights.get(k) ?? 0) + 0.55 * error * scale[i]))
  }
  const cache = new Map<string, number>()
  return (a: Piece, b: Piece) => {
    const key = signature(a) + '|' + signature(b)
    const prior = cache.get(key)
    if (prior !== undefined) return prior
    const value = 4 * Math.tanh(raw(features(a, b, occasion)) / 2)
    if (cache.size < 4096) cache.set(key, value)
    return value
  }
}
