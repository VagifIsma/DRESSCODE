import { z } from 'zod'
import { events, uid, type Vault } from './model'
import { RULESET } from './stylist'

const day = z.int().positive().max(31)
export const pilotReportSchema = z
  .object({
    format: z.literal('dresscode-pilot-1'),
    rules: z.string().max(24),
    code: z.string().regex(/^[a-f0-9-]{16,40}$/),
    observedDays: day,
    baselineSeconds: z.array(z.number().positive().max(7200)).max(14),
    decisions: z
      .array(
        z
          .object({
            day,
            result: z.enum(['planned', 'worn', 'changed', 'skipped']),
            origin: z.enum(['stylist', 'manual', 'saved', 'unknown']),
          })
          .strict(),
      )
      .max(31),
    activity: z
      .array(
        z
          .object({
            day,
            event: z.enum(events),
            seconds: z.number().nonnegative().max(86400).optional(),
          })
          .strict(),
      )
      .max(2000),
  })
  .strict()
export type PilotReport = z.infer<typeof pilotReportSchema>
export function participate(v: Vault, enabled: boolean): Vault {
  const pilot = enabled ? { code: uid(), since: v.day.date, baselineSeconds: [] } : undefined
  return { ...v, profile: { ...v.profile, analytics: enabled, pilot }, metrics: [] }
}
export function relativeDay(start: string, date: string) {
  return 1 + Math.round((Date.parse(date) - Date.parse(start)) / 86400000)
}
export function pilotReport(v: Vault): PilotReport | undefined {
  const pilot = v.profile.pilot
  if (!v.profile.analytics || !pilot) return
  const observedDays = Math.max(1, Math.min(31, relativeDay(pilot.since, v.day.date)))
  const offset = (date: string) => relativeDay(pilot.since, date)
  const within = (n: number) => n >= 1 && n <= observedDays
  const decisions = new Map<number, PilotReport['decisions'][number]>()
  const activity: PilotReport['activity'] = []
  for (const e of v.metrics) {
    if (!e.day) continue
    const day = offset(e.day)
    if (!within(day)) continue
    const seconds =
      e.elapsed != null && e.elapsed >= 0 && e.elapsed <= 86400000
        ? Math.round(e.elapsed / 100) / 10
        : undefined
    activity.push({ day, event: e.name, seconds })
  }
  const planned = new Set(activity.filter((m) => m.event === 'intent_saved').map((m) => m.day))
  for (const w of v.diary) {
    const day = offset(w.date)
    if (!within(day) || !planned.has(day)) continue
    decisions.set(day, { day, result: w.status, origin: w.origin ?? 'unknown' })
  }
  return pilotReportSchema.parse({
    format: 'dresscode-pilot-1',
    code: pilot.code,
    rules: RULESET,
    observedDays,
    baselineSeconds: pilot.baselineSeconds,
    activity,
    decisions: [...decisions.values()],
  })
}
function percentile(values: number[], q: number) {
  if (!values.length) return null
  const sorted = values.slice().sort((a, b) => a - b)
  const raw = (sorted.length - 1) * q
  const lo = Math.floor(raw),
    hi = Math.ceil(raw)
  return Math.round((sorted[lo] + (sorted[hi] - sorted[lo]) * (raw - lo)) * 10) / 10
}
export function summarizePilot(reports: PilotReport[], enrolled: number) {
  const byCode = new Map<string, PilotReport>()
  for (const r of reports) {
    const prev = byCode.get(r.code)
    if (
      !prev ||
      r.observedDays > prev.observedDays ||
      (r.observedDays === prev.observedDays && r.activity.length >= prev.activity.length)
    )
      byCode.set(r.code, r)
  }
  if (!Number.isInteger(enrolled) || enrolled < byCode.size || enrolled < 1)
    throw Error('Проверь численность когорты.')
  const medians: number[] = [],
    firstTimes: number[] = []
  let eligible = 0,
    completed = 0,
    paired = 0,
    faster = 0,
    secondWeek = 0,
    changed = 0,
    confirmed = 0
  let opened = 0,
    incomplete = 0
  for (const r of byCode.values()) {
    if (r.observedDays >= 14) completed++
    const days = new Set(
      r.decisions
        .filter((d) => d.day <= 14 && d.result === 'worn' && d.origin === 'stylist')
        .map((d) => d.day),
    )
    const weekTwo = [...days].filter((d) => d >= 8).length
    if (weekTwo >= 1 && days.size >= 3) eligible++
    if (weekTwo >= 2) secondWeek++
    changed += r.decisions.filter((d) => d.day <= 14 && d.result === 'changed').length
    confirmed += days.size
    const sessions = new Set<number>(),
      intents = new Set<number>()
    const times = new Map<number, number>()
    for (const a of r.activity) {
      if (a.day > 14) continue
      if (a.event === 'choice_started') sessions.add(a.day)
      if (a.event !== 'intent_saved') continue
      intents.add(a.day)
      if (a.seconds !== undefined && a.seconds <= 900 && !times.has(a.day)) times.set(a.day, a.seconds)
    }
    opened += sessions.size
    incomplete += [...sessions].filter((d) => !intents.has(d)).length
    const ordered = [...times.entries()].sort(([a], [b]) => a - b).map(([, s]) => s)
    if (ordered.length) firstTimes.push(ordered[0])
    const median = percentile(ordered.slice(1), 0.5),
      baseline = percentile(r.baselineSeconds, 0.5)
    if (median !== null) {
      medians.push(median)
      if (baseline !== null) {
        paired++
        if (median < baseline) faster++
      }
    }
  }
  const medianSeconds = percentile(medians, 0.5)
  const verdict =
    enrolled !== 30 || completed < enrolled
      ? 'Недостаточно полных данных'
      : eligible <= 4
        ? 'Остановить расширение'
        : eligible >= 10 &&
            medianSeconds !== null &&
            medianSeconds <= 60 &&
            paired >= 15 &&
            faster > paired / 2
          ? 'Можно обсудить расширение'
          : 'Проверить одну причину отказа'
  return {
    enrolled,
    reports: byCode.size,
    completed,
    eligible,
    secondWeek,
    confirmed,
    changed,
    firstMedian: percentile(firstTimes, 0.5),
    medianSeconds,
    p90Seconds: percentile(medians, 0.9),
    paired,
    faster,
    opened,
    incomplete,
    verdict,
  }
}
