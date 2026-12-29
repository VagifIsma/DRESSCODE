import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, plusDay, track, uid } from '../src/domain/model'
import { participate, pilotReport, pilotReportSchema, summarizePilot } from '../src/domain/pilot'
import { plan, recordWear } from '../src/domain/decisions'
import { byAsset } from '../src/domain/catalog'
function completed() {
  const start = '2026-12-01'
  let v = participate(fresh(start), true)
  v.items = [
    { ...byAsset.wrap, name: 'Вещь-в-секрете', photo: 'data:image/webp;base64,ABC=' },
    byAsset.boots,
  ]
  v.profile.name = 'Не включать личные данные'
  v.profile.waist = 79
  v.profile.pilot!.baselineSeconds = [54, 110, 80]
  for (const [i, s] of [
    [0, 170],
    [3, 55],
    [7, 58],
    [11, 46],
  ]) {
    v.day = { ...v.day, date: plusDay(start, i) }
    v = track(v, 'choice_started')
    v = plan(v, v.items, 1000 * s)
    v = recordWear(v, v.diary[v.diary.length - 1].id, 'worn')
  }
  v.day = { ...v.day, date: plusDay(start, 13) }
  return v
}
test('opt-in reports omit photos, name, measurements, IDs, absolute times and withdrawn confirmations', () => {
  const v = completed()
  const report = pilotReport(v)!
  const text = JSON.stringify(report)
  for (const secret of [
    v.profile.name,
    '2026-12-',
    'Вещь-в-секрете',
    'image/webp',
    'waist',
    'when',
    v.items[0].id,
    v.diary[0].id,
  ])
    assert.ok(!text.includes(secret))
  assert.equal(pilotReportSchema.safeParse({ ...report, email: 'extra field' }).success, false)
  const declined = participate(v, false)
  assert.equal(pilotReport(declined), undefined)
  assert.equal(declined.metrics.length, 0)
  assert.equal(declined.profile.pilot, undefined)
  const changed = recordWear(v, v.diary[0].id, 'changed', v.diary[0].items)
  assert.equal(summarizePilot([pilotReport(changed)!], 1).confirmed, 3)
})
test('paired medians, duplicate reports, next week and incomplete cohorts stay separate', () => {
  const r = pilotReport(completed())!
  const single = summarizePilot([r, r], 30)
  assert.equal(single.reports, 1)
  assert.equal(single.eligible, 1)
  assert.equal(single.confirmed, 4)
  assert.equal(single.secondWeek, 1)
  assert.equal(single.medianSeconds, 55)
  assert.equal(single.firstMedian, 170)
  assert.equal(single.faster, 1)
  assert.match(single.verdict, /Недостаточно/)
  const cohort = Array.from({ length: 30 }, () => ({ ...r, code: uid() }))
  assert.match(summarizePilot(cohort, 30).verdict, /расширение/)
  const custom = cohort.map((p) => ({
    ...p,
    decisions: p.decisions.map((d) => ({ ...d, origin: 'manual' as const })),
  }))
  assert.equal(summarizePilot(custom, 30).eligible, 0)
  assert.throws(() => summarizePilot(custom, 29))
})
