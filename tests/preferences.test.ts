import { test } from 'node:test'
import assert from 'node:assert/strict'
import { byAsset, fromTemplate, photoSuggestion } from '../src/domain/catalog'
import { fresh, vaultSchema, type Wear } from '../src/domain/model'
import { blockedBy, identity, recommend, validateSelection, withoutPiece } from '../src/domain/stylist'
import { parseMaterials, comfortHistory } from '../src/domain/preferences'
import { recordWear } from '../src/domain/decisions'

const wardrobe = (...keys: string[]) => {
  const v = fresh('2026-12-28')
  v.items = keys.map((key) => ({ ...byAsset[key] }))
  v.day.custom = true
  v.day.weather = { ...v.day.weather, temp: 14, later: 14, confirmed: true }
  return v
}
const felt = (patch: Partial<Wear> = {}): Wear => ({
  id: 'last',
  date: '2026-12-24',
  at: 1,
  title: 'Пешком до кафе',
  temp: 14,
  occasion: 'everyday',
  items: ['oxford', 'jeans', 'sneakers'],
  status: 'worn',
  feedback: 'cold',
  feedbackArea: 'feet',
  ...patch,
})

test('feedback about feet affects the next similar day, not other occasions or an old note', () => {
  const v = wardrobe('oxford', 'jeans', 'sneakers', 'boots', 'cardigan')
  const plain = recommend(v)
  v.diary = [felt()]
  const next = recommend(v)
  assert.ok(next.looks[0].pieces.some((i) => i.id === 'boots'))
  assert.match(next.looks[0].reason, /мёрзли ноги/)
  assert.equal(comfortHistory(v.diary, v.items).whole, 0)
  assert.equal(comfortHistory(v.diary, v.items).upper, 0)
  for (const row of [
    felt({ date: '2026-09-01' }),
    felt({ occasion: 'office' }),
    felt({ temp: 0 }),
    felt({ status: 'skipped' }),
  ]) {
    v.diary = [{ ...row, items: ['removed', 'earlier'] }]
    assert.deepEqual(recommend(v), plain)
  }
  v.diary = [felt({ actual: ['oxford', 'jeans', 'boots'], status: 'changed', feedback: 'hot' })]
  const light = recommend(v).looks[0]
  assert.ok(light.pieces.some((i) => i.id === 'sneakers'))
  assert.match(light.reason, /ногам было жарко/)
  assert.equal(recordWear(v, 'last', 'planned').diary[0].feedbackArea, undefined)
  assert.ok(vaultSchema.safeParse(v).success)
})

test('upper layer feedback does not infer anything about shoes and respects user pins', () => {
  const v = wardrobe('tee', 'cream', 'cardigan', 'jeans', 'boots', 'sneakers')
  v.diary = [felt({ feedbackArea: 'upper', items: ['tee', 'jeans', 'sneakers'] })]
  assert.equal(comfortHistory(v.diary, v.items).shoes, 0)
  v.day.pinned = ['sneakers']
  const next = recommend(v).looks[0]
  assert.match(next.reason, /верх подобран теплее/)
  assert.ok(next.pieces.some((i) => i.id === 'sneakers'))
  assert.ok(next.pieces.some((i) => ['cream', 'cardigan'].includes(i.id)))
})

test('cut and fabric exclusions are reversible, known materials distinguish linen and polyethylene', () => {
  const v = wardrobe('cream', 'trousers', 'sneakers', 'jeans')
  v.items[0].material = '80% Merino wool, 20% Cotton'
  const { entries } = parseMaterials(' Шерсть, лён; ШЕРСТЬ ')
  assert.deepEqual(entries, ['шерсть', 'лён'])
  assert.ok(parseMaterials('ш').error)
  v.profile.avoidMaterials = entries
  assert.match(blockedBy(v.items[0], v.day, v.profile), /шерсть/)
  assert.match(recommend(v).gap!, /материал/)
  assert.ok(!blockedBy({ ...v.items[0], material: 'Полиэтилен' }, v.day, v.profile))
  assert.match(blockedBy({ ...v.items[0], material: '70% льна' }, v.day, v.profile), /лён/)
  v.profile.requireMaterial = true
  assert.match(blockedBy(v.items[1], v.day, v.profile), /состав/)
  assert.equal(fromTemplate(byAsset.coat).material, 'Шерсть')
  assert.equal(photoSuggestion(byAsset.coat).material, undefined)
  v.profile.avoidMaterials = undefined
  v.profile.avoidFits = ['loose']
  const choice = recommend(v).looks[0].pieces
  assert.equal(identity(choice), 'cream|jeans|sneakers')
  v.day.pinned = ['trousers']
  assert.ok(recommend(v).conflict)
  v.profile.avoidFits = []
  assert.ok(recommend(v).looks[0].pieces.some((i) => i.id === 'trousers'))
})

test('a weather-appropriate accessory is optional and stays removed after a manual change', () => {
  const v = wardrobe('cream', 'jeans', 'boots', 'coat', 'scarf', 'socks', 'cap')
  v.day.outside = 'long'
  v.day.weather.later = 2
  const look = recommend(v).looks[0]
  assert.ok(look.pieces.some((i) => i.id === 'scarf'))
  assert.ok(
    validateSelection(
      v,
      look.pieces.map((i) => i.id),
    ),
  )
  const removed = withoutPiece(v, look.pieces, byAsset.scarf)
  assert.ok(removed?.remove)
  v.day.selected = removed.pieces.map((i) => i.id)
  assert.ok(!recommend(v).looks[0].pieces.some((i) => i.slot === 'extra'))
  v.day.selected = []
  v.day.weather = { ...v.day.weather, temp: 27, later: 24, sky: 'sun' }
  assert.ok(recommend(v).looks[0].pieces.some((i) => i.id === 'cap'))
  v.day.mode = 'simple'
  assert.ok(!recommend(v).looks[0].pieces.some((i) => i.slot === 'extra'))
  v.day.pinned = ['socks']
  assert.ok(recommend(v).looks[0].pieces.some((i) => i.id === 'socks'))
})

test('cool return prioritizes a removable layer, manual removal and laundry take precedence', () => {
  const v = wardrobe('bomber', 'cream', 'loafers', 'oxford', 'sneakers', 'jeans', 'boots')
  v.day.occasion = 'office'
  v.day.second = 'dinner'
  v.day.pinned = ['jeans']
  v.day.weather.later = 9
  const layered = recommend(v).looks[0]
  assert.ok(layered.pieces.some((i) => i.id === 'bomber'))
  assert.match(layered.reason, /\+9°/)
  assert.ok(layered.pieces.some((i) => i.slot === 'top'))
  v.day.selected = layered.pieces.filter((i) => i.id !== 'bomber').map((i) => i.id)
  assert.ok(!recommend(v).looks[0].pieces.some((i) => i.id === 'bomber'))
  v.day.selected = []
  v.items[0].status = 'wash'
  const unlayered = recommend(v).looks[0]
  assert.ok(!unlayered.pieces.some((i) => i.id === 'bomber'))
  assert.match(unlayered.reason, /тёплый слой/)
  v.items[0].status = 'ready'
  v.day.weather = { ...v.day.weather, temp: 26, later: 23 }
  assert.ok(!recommend(v).looks[0].pieces.some((i) => i.id === 'bomber'))
})
