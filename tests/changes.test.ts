import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byAsset } from '../src/domain/catalog'
import { fresh, type Vault } from '../src/domain/model'
import { reconcile, recordEdits } from '../src/storage/changes'
import { participate } from '../src/domain/pilot'

test('T09 changes after a common revision keep remote additions, local edits and deletions from both sides', () => {
  const base = fresh()
  base.items = [byAsset.cream, byAsset.jeans, byAsset.loafers, byAsset.bomber]
  base.day.pinned = [byAsset.loafers.id]
  base.day.selected = base.items.map((i) => i.id)
  base.saved = [{ id: 'save1', title: 'Вечер', date: base.day.date, at: 1, items: base.day.selected }]
  const earlier = {
    ...base,
    items: [{ ...byAsset.cream, name: 'Свой джемпер' }, byAsset.jeans, byAsset.loafers],
    profile: { ...base.profile, shoeSize: '43' },
  }
  const local = { ...earlier, items: [...earlier.items, byAsset.blazer] }
  const first = recordEdits(base, earlier)
  const all = recordEdits(earlier, local, first)
  const remote: Vault = {
    ...base,
    items: [byAsset.cream, { ...byAsset.jeans, favorite: true }, byAsset.bomber, byAsset.boots],
    profile: { ...base.profile, name: 'Олег' },
  }
  const result = reconcile(local, remote, all)
  assert.deepEqual(
    result.items.map((i) => i.id),
    [byAsset.cream.id, byAsset.jeans.id, byAsset.blazer.id, byAsset.boots.id],
  )
  assert.equal(result.items[0].name, 'Свой джемпер')
  assert.equal(result.items[1].favorite, true)
  assert.deepEqual([result.profile.name, result.profile.shoeSize], ['Олег', '43'])
  assert.deepEqual(result.day.pinned, [])
  assert.deepEqual(result.day.selected, [])
  assert.deepEqual(result.saved, base.saved)
  assert.doesNotMatch(JSON.stringify(all), /джемпер|43|Олег/)
})

test('same-day diary decisions stay unique and withdrawal discards offline pilot events', () => {
  const base = participate(fresh(), true)
  const choice = {
    id: 'old',
    date: base.day.date,
    items: [],
    title: 'Прогулка',
    at: 1,
    status: 'planned',
    occasion: 'walk',
    temp: 16,
  } as const
  const local: Vault = {
    ...base,
    diary: [{ ...choice, items: [], status: 'worn' }],
    metrics: [{ name: 'choice_started', when: Date.now() }],
  }
  const remote: Vault = {
    ...participate(base, false),
    diary: [{ ...choice, items: [], id: 'remote', status: 'changed' }],
  }
  const result = reconcile(local, remote, recordEdits(base, local))
  assert.equal(result.diary.length, 1)
  assert.equal(result.diary[0].status, 'worn')
  assert.equal(result.profile.analytics, false)
  assert.equal(result.profile.pilot, undefined)
  assert.deepEqual(result.metrics, [])
})
