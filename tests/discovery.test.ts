import test from 'node:test'
import assert from 'node:assert/strict'
import { byAsset } from '../src/domain/catalog'
import { discoveries, validParts } from '../src/domain/stylist'
import { fresh, vaultSchema } from '../src/domain/model'
import { collection, tasteScore } from '../src/domain/taste'
import { mergeAngles } from '../src/domain/decisions'
import { distance, listingTitle, parsePage, venues } from '../src/domain/nearby'
import { groupedItem, suggestParent, normalizeGroups, type Draft } from '../src/vision/drafts'
import { initial } from '../src/vision/types'
import { vaultBytes } from '../src/domain/capacity'
test('discovery uses votes, skips seen looks and never overrides hard constraints', () => {
  const v = fresh()
  assert.equal(collection.length, new Set(collection.map((x) => x.key)).size)
  assert(collection.length > 100 && collection.length <= 180)
  for (const outfit of collection) assert(validParts(outfit.pieces, v.day))
  const first = discoveries(v)[0]
  v.profile.taste = [{ key: first.key, like: true, at: 1 }]
  const yes = discoveries(v)
  assert(!yes.some((x) => x.key === first.key))
  assert(yes[0].affinity > 0)
  const personal = first.pieces.map((x) => ({ ...x, asset: undefined }))
  assert(tasteScore(v.profile)(personal) > 0)
  v.profile.taste[0].like = false
  assert(tasteScore(v.profile)(personal) < 0)
  assert.notEqual(yes[0].key, discoveries(v)[0].key)
  v.profile.exclude = ['black']
  assert(discoveries(v).every((x) => x.pieces.every((i) => i.color !== 'black')))
  assert.equal(v.items.length, 0)
})
test('multiple angles count as a single item, preserve order and references', () => {
  const row = (id: string): Draft => ({
    id,
    file: new Blob(),
    crop: initial,
    options: ['hoodie'],
    draft: { ...byAsset.hoodie, id, photo: 'data:image/webp;base64,' + btoa(id) },
    selected: true,
  })
  const a = row('a'),
    b = row('b'),
    c = row('c')
  const all = [a, b, c]
  b.parent = suggestParent(all, b)
  c.parent = suggestParent(all, c)
  assert.equal(b.parent, 'a')
  assert.equal(c.parent, 'a')
  assert.deepEqual(groupedItem(a, all).views, [b.draft!.photo, c.draft!.photo])
  assert(!normalizeGroups([b, c]).some((x) => x.parent))
  assert.equal(suggestParent(all, { ...b, duplicate: true }), undefined)
  const v = fresh()
  v.items = [a.draft!, b.draft!]
  v.saved = [{ id: 'fav', title: 'Outfit', items: ['b'], date: v.day.date, at: 1 }]
  v.day.pinned = ['b']
  const result = vaultSchema.parse(mergeAngles(v, 'a', 'b'))
  assert.equal(result.items.length, 1)
  assert.deepEqual(result.items[0].views, [b.draft!.photo])
  assert.deepEqual(result.saved[0].items, ['a'])
  assert.deepEqual(result.day.pinned, ['a'])
  assert.equal(vaultBytes(result), Buffer.byteLength(JSON.stringify(result)))
})
test('public catalog counts only disclosed stock from the correct branch and visible listings', () => {
  const venue = venues[0]
  const id = 'a'.repeat(24)
  const item = {
    name: 'Hoodi L',
    price: 6700,
    id,
    purchasable_balance: 2,
    should_display_purchasable_balance: false,
    disabled_info: null as string | null,
  }
  const page = () =>
    '<script type="application/ld+json">' +
    JSON.stringify({
      geo: { latitude: venue.lat, longitude: venue.lng },
      address: { addressCountry: 'AZ' },
    }) +
    '</script><script class="query-state">' +
    JSON.stringify({ queries: [{ state: { data: [item, { ...item, id: 'b'.repeat(24) }] } }] }) +
    '</script><a href="/en/aze/baku/venue/' +
    venue.key +
    '/hoodie-itemid-' +
    id +
    '"></a>'
  assert.equal(parsePage(page(), venue).length, 1)
  assert.equal(parsePage(page(), venue)[0].quantity, undefined)
  item.should_display_purchasable_balance = true
  assert.equal(parsePage(page(), venue)[0].quantity, 2)
  assert.equal(parsePage(page(), venue)[0].price, 67)
  item.disabled_info = 'out'
  assert.deepEqual(parsePage(page(), venue), [])
  item.disabled_info = null
  item.purchasable_balance = 0
  assert.deepEqual(parsePage(page(), venue), [])
  assert.throws(() => parsePage(page(), venues[1]))
  assert.equal(distance(venue, venue), 0)
})

test('a 14 degree walk with a requested hoodie avoids shorts and sandals', () => {
  const v = fresh()
  v.day = {
    ...v.day,
    custom: true,
    wanted: ['hoodie'],
    occasion: 'walk',
    weather: { ...v.day.weather, confirmed: true, temp: 14, later: 14 },
  }
  const pool = discoveries(v)
  assert(pool.length > 0)
  assert(
    pool.every(
      (o) =>
        o.pieces.includes(byAsset.hoodie) &&
        !o.pieces.some((i) => i.id === 'shorts' || i.id === 'sandals'),
    ),
  )
})

test('the map labels local clothing descriptions in English and preserves size and model', () => {
  assert.equal(
    listingTitle({ asset: 'shorts', name: 'Uzun Şort Tünd Qırmızı, L', size: 'L' }),
    'Dark red long shorts · L',
  )
  assert.equal(listingTitle({ asset: 'oxford', name: 'Ağ Köynək AZ8421' }), 'White shirt · AZ8421')
  assert.equal(listingTitle({ asset: 'tee', name: 'Classic cotton tee' }), 'Classic cotton tee')
})
