import assert from 'node:assert/strict'
import test from 'node:test'
import {
  amend,
  blankEdition,
  draftRule,
  figures,
  inventory,
  post,
  practice,
  practicePilot,
  readPilot,
  stylingExample,
  validateIssue,
} from '../scripts/studio/data'
import { training } from '../scripts/training'
import { fresh, keys, plusDay } from '../src/domain/model'
import { summarizePilot } from '../src/domain/pilot'
import { patterns, matchesRule } from '../src/domain/trends'
import { validParts } from '../src/domain/stylist'

const now = Date.parse('2026-12-28T07:45:00Z')
test('local shop preview processes the same feed as the CLI, respecting pauses and expiry', () => {
  const data = training(now)
  const scenario = practice(now)
  assert.equal(scenario.demo, true)
  assert.equal(scenario.rows.length, 31)
  assert.equal(figures(scenario, now).available, 31)
  assert.equal(figures(scenario, now).canShow, 0)
  const live = inventory({ ...data.campaign, enabled: true }, data.inventory, now)
  assert.equal(figures(live, now).canShow, 31)
  assert.equal(figures(live, now + 1800000).expired, 31)
  const updated = amend(live, data.delta, now)
  assert.equal(figures(updated, now).canShow, 30)
  assert.equal(figures(updated, now).soldOut, 1)
  assert.equal(figures(updated, now + 1800000).expired, 30)
  assert.throws(() => amend(updated, data.inventory, now), /Newer inventory/)
  assert.throws(() => inventory({ ...data.campaign, budget: 0.25 }, data.inventory, now), /budget/)
  assert.throws(() => inventory(null, data.inventory, now), /campaign details/)
  assert.equal(figures(live, now).canShow, 31)
})
test('orders can be retried and reversed without mutating the previous draft or exceeding its budget', () => {
  const d = training(now)
  const demo = inventory({ ...d.campaign, enabled: true, budget: 8 }, d.inventory, now)
  assert.throws(() => post(demo, [d.refund]), /paid order/)
  assert.throws(() => post(demo, [d.payment, { ...d.payment, amount: 42 }]), /order amount/)
  assert.equal(demo.events.length, 0)
  const paid = post(demo, [d.payment, d.payment])
  assert.equal(paid.events.length, 1)
  assert.equal(figures(paid, now).charge, 8)
  assert.equal(figures(paid, now).canShow, 0)
  assert.equal(figures(paid, now).turnover, 89)
  const reversed = post(paid, [d.refund, d.refund])
  assert.equal(figures(reversed, now).charge, 0)
  assert.equal(figures(reversed, now).returns, 1)
  assert.equal(figures(reversed, now).canShow, 31)
  assert.throws(() => post(paid, [{ ...d.refund, amount: 10 }]), /full refund/)
  assert.throws(() => post(paid, [{}]), /order/)
})
test('studio accepts only bounded pilot exports, rejects wardrobe and impossible days, deduplicates codes', () => {
  const reports = practicePilot()
  const sample = reports[0]
  assert.throws(() => readPilot(fresh()), /Personal wardrobe/)
  assert.throws(() => readPilot({ ...sample, city: 'Baku' }), /Personal wardrobe/)
  assert.throws(() => readPilot({ ...sample, observedDays: 3 }), /reporting period/)
  assert.throws(
    () => readPilot({ ...sample, decisions: [...sample.decisions, sample.decisions[0]] }),
    /reporting period/,
  )
  const summary = summarizePilot([...reports, sample], 30)
  assert.equal(summary.reports, 5)
  assert.equal(summary.completed, 4)
  assert.equal(summary.eligible, 2)
  assert.equal(summary.confirmed, 13)
  assert.equal(summary.changed, 1)
  assert.ok(!JSON.stringify(summary).includes(sample.code))
})
test('studio generates a real example and a publishable draft for each of eight style patterns', () => {
  const initial = blankEdition()
  const issue = {
    ...initial,
    rules: keys(patterns).map((pattern, i) => draftRule(pattern, i + 1, initial.issued)),
  }
  assert.equal(issue.rules.length, 8)
  const result = validateIssue(issue)
  for (const rule of result.rules) {
    const pieces = stylingExample(rule)
    assert.ok(pieces.length >= 2)
    assert.ok(matchesRule(rule, pieces))
    assert.ok(validParts(pieces, fresh().day))
  }
  const r = issue.rules[0]
  assert.throws(() => validateIssue({ ...issue, rules: [] }), /one styling tip/)
  assert.throws(
    () => validateIssue({ ...issue, rules: [{ ...r, start: '' }] }),
    /dates|Start date|must run/,
  )
  assert.throws(() => validateIssue({ ...issue, rules: [r, r] }), /unique ID/)
  assert.throws(
    () => validateIssue({ ...issue, rules: [{ ...r, end: plusDay(r.start, 28) }] }),
    /28 days/,
  )
  assert.throws(() => validateIssue({ ...issue, issued: plusDay(r.end, 1) }), /before publication/)
  assert.throws(
    () => validateIssue({ ...issue, rules: [{ ...r, requires: ['one', 'top'] }] }),
    /cannot both/,
  )
  assert.throws(
    () => validateIssue({ ...issue, rules: [{ ...r, match: 'line', requires: ['one'] }] }),
    /create an example/,
  )
})
test('editor can open reserved examples but exports only fresh codes and files within the operator limit', () => {
  const issue = blankEdition()
  const reserved = { ...issue, version: 'current' }
  assert.equal(validateIssue(reserved).version, 'current')
  assert.throws(() => validateIssue(reserved, true), /reserved/)
  const cities = Array.from({ length: 24 }, (_, i) => 'É'.repeat(85) + i)
  const tooLong = {
    ...issue,
    rules: Array.from({ length: 45 }, (_, i) => ({ ...draftRule('accent', i), cities })),
  }
  assert.throws(() => validateIssue(tooLong, true), /128 KB/)
  assert.deepEqual(validateIssue(issue, true), issue)
})
