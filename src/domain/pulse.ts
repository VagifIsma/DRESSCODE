import { colors, type Color } from './model'
import { type SharedLook } from './community'
import { byAsset } from './catalog'
export type Observation = { region: string; at: number; member: string; pieces: SharedLook }
export type Period = {
  sample: number
  color?: Color
  cut?: string
  votes?: number
  share?: number
  pieces?: Record<string, number>
  mix?: Partial<Record<Color, number>>
}
export type Pulse = {
  region: string
  periods: Period[]
  season?: { quarter: number; color: Color; share: number }
  signals?: Signal[]
  forecast?: { color: Color; share: number }
}
export type Signal = {
  kind: 'color' | 'piece'
  label: string
  history: number[]
  projected: number
  error: number
}
export function outlook(periods: Period[]): Signal[] {
  if (periods.length !== 4 || periods.some((x) => x.sample < 10)) return []
  const result: Signal[] = []
  for (const kind of ['color', 'piece'] as const) {
    const windows = periods.map((p) => (kind === 'color' ? p.mix : p.pieces))
    for (const key of Object.keys(windows[0] ?? {})) {
      const points = windows.map((w) => (w as Record<string, number> | undefined)?.[key])
      if (!points.every((x) => x !== undefined)) continue
      // Hold out the latest window to check the direction before extrapolating.
      const [now, b, c, d] = points
      const error = Math.round(Math.abs(now - ((b + c + d) / 3 + b - d)))
      const slope = (3 * now + b - c - 3 * d) / 10
      if (error > 20 || Math.abs(now - b) > 30) continue
      const step = Math.max(-15, Math.min(15, slope * (1 - error / 25)))
      result.push({
        kind,
        label: kind === 'color' ? colors[key as Color][0] : key,
        history: points,
        projected: Math.min(100, Math.max(0, Math.round(now + step))),
        error,
      })
    }
  }
  return result.sort(
    (a, b) =>
      Math.abs(b.projected - b.history[0]) - Math.abs(a.projected - a.history[0]) ||
      b.history[0] - a.history[0],
  )
}
const month = 30 * 86400000
export function regionalPulse(rows: Observation[], now: number) {
  // Compare the upcoming UTC calendar quarter with the same quarter in the last two years.
  const date = new Date(now)
  const quarter = (Math.floor(date.getUTCMonth() / 3) + 1) % 4
  const year = date.getUTCFullYear() + Number(quarter === 0)
  const buckets = new Map<string, Map<string, Observation>[]>()
  for (const r of rows) {
    const observed = new Date(r.at)
    const yearsAgo = year - observed.getUTCFullYear()
    const historical =
      Math.floor(observed.getUTCMonth() / 3) === quarter && yearsAgo >= 1 && yearsAgo <= 2
    const age = historical ? 3 + yearsAgo : Math.floor((now - r.at) / month)
    if (age < 0 || (!historical && age > 3)) continue
    const region =
      buckets.get(r.region) ?? Array.from({ length: 6 }, () => new Map<string, Observation>())
    const prev = region[age].get(r.member)
    if (!prev || prev.at < r.at) region[age].set(r.member, r)
    buckets.set(r.region, region)
  }
  const result: Pulse[] = []
  for (const [region, groups] of buckets) {
    const windows = groups.map((g): Period => {
      if (g.size < 5) return { sample: 0 }
      const palette = new Map<Color, number>(),
        cuts = new Map<string, number>()
      for (const r of g.values()) {
        for (const c of new Set(r.pieces.map((p) => p.color))) palette.set(c, (palette.get(c) ?? 0) + 1)
        for (const asset of new Set(r.pieces.map((p) => p.asset)))
          if (!['shoes', 'extra'].includes(byAsset[asset].slot))
            cuts.set(asset, (cuts.get(asset) ?? 0) + 1)
      }
      const top = [...palette].sort((a, b) => b[1] - a[1])[0],
        cut = [...cuts].sort((a, b) => b[1] - a[1])[0]
      if (!top || top[1] < 3) return { sample: 0 }
      return {
        sample: g.size,
        color: top[0],
        votes: top[1],
        share: Math.round((top[1] * 100) / g.size),
        cut: cut && cut[1] >= 3 ? byAsset[cut[0]].name : undefined,
        pieces: Object.fromEntries(
          [...cuts]
            .filter(([, n]) => n >= 3)
            .map(([a, n]) => [byAsset[a].name, Math.round((n * 100) / g.size)]),
        ),
        mix: Object.fromEntries(
          [...palette].filter(([, n]) => n >= 3).map(([c, n]) => [c, Math.round((n * 100) / g.size)]),
        ),
      }
    })
    const periods = windows.slice(0, 4)
    const color = periods[0].color
    if (!color) continue
    const pulse: Pulse = { region, periods }
    if (windows[4].sample >= 10 && windows[5].sample >= 10) {
      const baseline = Object.entries(windows[4].mix ?? {})
        .flatMap(([tone, value]) => {
          const previous = windows[5].mix?.[tone as Color]
          if (previous === undefined) return []
          return [
            { quarter: quarter + 1, color: tone as Color, share: Math.round((value + previous) / 2) },
          ]
        })
        .sort((a, b) => b.share - a.share)[0]
      if (baseline) pulse.season = baseline
    }
    pulse.signals = outlook(periods)
    const top = pulse.signals.find((s) => s.kind === 'color' && s.label === colors[color][0])
    if (top) pulse.forecast = { color, share: top.projected }
    result.push(pulse)
  }
  return result
}
export function summary(p: Period) {
  return p.color
    ? colors[p.color][0] + ' · ' + p.share + '% of ' + p.sample + ' looks' + (p.cut ? ' · ' + p.cut : '')
    : 'No qualifying sample'
}
