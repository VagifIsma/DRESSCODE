import { test } from 'node:test'
import assert from 'node:assert/strict'
import Papa from 'papaparse'
import { sampleStock, eligible, bestOffer, tryItem, visible } from '../src/domain/market'
import { fresh } from '../src/domain/model'
import { byAsset } from '../src/domain/catalog'
import { recommend } from '../src/domain/stylist'
import { importStock, reconcile, report, type Campaign } from '../server/partner'

const now = Date.parse('2026-12-28T12:00:00Z')
const stock = sampleStock(now)
const campaign: Campaign = {
  id: 'preview',
  partner: 'preview',
  host: 'example.org',
  enabled: true,
  fee: 8,
  budget: 100,
  branches: ['first', 'second'],
  start: '2026-12-01T00:00:00Z',
  end: '2026-12-31T00:00:00Z',
}
const wardrobe = { ...fresh(), items: [byAsset.cream, byAsset.loafers, byAsset.trousers] }
const filters = { city: 'Baku', size: 'M', district: 'Downtown', budget: 99 }
test('T11: commercial fees cannot alter personal suggestions; avoid duplicates', () => {
  const before = recommend(wardrobe)
  const selected = bestOffer(wardrobe, stock, filters, now)
  assert.ok(selected?.looks.length)
  assert.ok(tryItem(wardrobe, byAsset.cream).analogue)
  assert.equal(
    bestOffer({ ...wardrobe, profile: { ...wardrobe.profile, offers: false } }, stock, filters, now),
    undefined,
  )
  const change = { ...campaign, fee: campaign.fee * 10 }
  assert.equal(importStock(Papa.unparse(stock), change, [], 'full', now).length, stock.length)
  assert.deepEqual(recommend(wardrobe), before)
})
test('T12: availability tied to branch, time, size and price', () => {
  const item = stock.find((x) => x.size === 'M' && x.asset === 'chinos')!
  assert.equal(eligible(item, filters, now), true)
  assert.equal(eligible({ ...item, size: 'S' }, filters, now), false)
  assert.equal(eligible({ ...item, price: 100 }, filters, now), false)
  assert.equal(eligible({ ...item, district: 'Other' }, filters, now), false)
  assert.equal(visible({ ...item, quantity: 0 }, now), false)
  assert.equal(visible(item, now + 3600000), false)
  assert.throws(() => importStock(Papa.unparse([item, item]), campaign, [], 'delta', now))
  assert.throws(() =>
    importStock(
      Papa.unparse([{ ...item, observed: '2026-12-27T10:00:00Z' }]),
      campaign,
      stock,
      'delta',
      now,
    ),
  )
  const replacement = Papa.unparse([{ ...item, quantity: 0 }])
  assert.equal(importStock(replacement, campaign, stock, 'full', now).length, 1)
  assert.equal(importStock(replacement, campaign, stock, 'delta', now).length, stock.length)
})
test('T13: paid and returned orders reconciled once; charges capped', () => {
  const order = { order: 'A', kind: 'paid', campaign: 'preview', amount: 135 }
  const paid = reconcile(campaign, [], order)
  assert.equal(reconcile(campaign, paid, order).length, 1)
  assert.equal(report(campaign, paid).charge, 8)
  assert.equal(report({ ...campaign, budget: 3 }, paid).charge, 3)
  const refund = { ...order, kind: 'refund' }
  const returned = reconcile(campaign, paid, refund)
  assert.equal(reconcile(campaign, returned, refund).length, 2)
  assert.equal(report(campaign, returned).charge, 0)
  assert.equal(report(campaign, returned).turnover, 0)
})

test('pair shopping respects a selected anchor, filters by category and collapses similar items', () => {
  const outfit = { ...wardrobe, items: [...wardrobe.items, { ...byAsset.cream, id: 'second' }] }
  const pairing = tryItem(outfit, byAsset.oxford, byAsset.cream.id)
  assert.equal(pairing.looks.length, 0)
  const choice = bestOffer(
    outfit,
    stock,
    { ...filters, anchor: byAsset.cream.id, category: 'bottom' },
    now,
  )
  assert.ok(choice)
  assert.equal(choice.offer.asset, 'chinos')
  assert.ok(choice.looks.every((l) => l.pieces.some((i) => i.id === byAsset.cream.id)))
  const duplicateTest = tryItem(outfit, byAsset.chinos)
  assert.equal(duplicateTest.looks.length, 1)
})
