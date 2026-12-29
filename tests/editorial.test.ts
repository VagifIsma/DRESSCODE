import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { currentEdition, publishEdition, reissue } from '../server/edition'
import { baseEdition, conditionsFor, editionSchema } from '../src/domain/trends'
import { fresh } from '../src/domain/model'
import { createServer } from '../server/app'
import { recommend, withoutPiece } from '../src/domain/stylist'
import { byAsset, photoSuggestion } from '../src/domain/catalog'
import { changeAvailability, forget } from '../src/domain/decisions'
import { capacityError, vaultBytes } from '../src/domain/capacity'
const sample = () => ({
  ...fresh('2026-12-28'),
  items: ['ruby', 'sneakers', 'trousers', 'cream', 'blazer'].map((k) => ({ ...byAsset[k] })),
})
const winter = {
  ...baseEdition,
  version: 'winter-02',
  rules: [
    {
      ...baseEdition.rules[0],
      cities: ['Baku'],
      contexts: ['office' as const],
      exclude: ['sport' as const],
    },
  ],
}
test('T14 editor releases are immutable, replaceable while the app is running and reversible', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'dc-edition-'))
  const app = await createServer({ serve: false, target: ':memory:', editorialDir: dir })
  t.after(async () => {
    await app.close()
    await rm(dir, { recursive: true, force: true })
  })
  const check = async () =>
    editionSchema.parse(
      (await app.inject({ url: '/api/edition', headers: { 'X-Dresscode': '1' } })).json(),
    ).version
  assert.equal(await check(), baseEdition.version)
  await publishEdition(dir, winter)
  assert.equal(await check(), winter.version)
  await assert.rejects(publishEdition(dir, winter))
  await reissue(dir, baseEdition.version)
  assert.equal((await currentEdition(dir)).version, baseEdition.version)
  await reissue(dir, winter.version)
  assert.equal(await check(), winter.version)
  assert.throws(() =>
    editionSchema.parse({ ...winter, rules: [{ ...winter.rules[0], end: '2027-03-31' }] }),
  )
  assert.throws(() =>
    editionSchema.parse({ ...winter, rules: [{ ...winter.rules[0], campaign: 'paid' }] }),
  )
})
test('editorial filters are local and optional, expiry and opt-out use the same baseline', () => {
  const v = sample()
  v.day.mode = 'bold'
  const rule = () => conditionsFor(v.day, v.profile, winter)
  assert.equal(rule(), undefined)
  v.day.occasion = 'office'
  v.day.weather.place = { city: 'Baku', latitude: 40, longitude: 49, timezone: 'Asia/Baku' }
  assert.equal(rule()?.id, 'accent')
  v.day.second = 'sport'
  assert.equal(rule(), undefined)
  v.day.second = undefined
  v.profile.hiddenStyles = ['accent']
  assert.equal(rule(), undefined)
  const hidden = recommend(v, winter)
  v.profile.trends = false
  assert.deepEqual(hidden, recommend(v, winter))
  v.profile.trends = true
  v.profile.hiddenStyles = []
  v.day.date = '2027-01-01'
  assert.equal(rule(), undefined)
})
test('T04 undo restores both pin and original selection, preserving a later deletion', () => {
  const v = sample(),
    look = v.items.slice(0, 2),
    shoes = look[1]
  v.day.selected = look.map((i) => i.id)
  v.day.pinned = [shoes.id]
  const { apply, undo } = changeAvailability(shoes, { status: 'wash' }, v.day, look)
  const next = apply(v)
  assert.equal(next.day.pinned.length, 0)
  assert.deepEqual(undo(next).day, v.day)
  assert.ok(!undo(forget(next, shoes.id)).items.some((i) => i.id === shoes.id))
})
test('an optional layer can be removed, dress can switch to separates, pins never disappear', () => {
  const v = sample(),
    [dress, shoe, , , blazer] = v.items
  const look = [dress, shoe, blazer]
  const reduced = withoutPiece(v, look, blazer)
  assert.ok(reduced?.remove)
  assert.deepEqual(reduced.pieces, [dress, shoe])
  const alternate = withoutPiece(v, look, dress)
  assert.ok(alternate)
  assert.ok(alternate.pieces.some((i) => i.slot === 'top'))
  assert.ok(alternate.pieces.some((i) => i.slot === 'bottom'))
  assert.ok(alternate.pieces.includes(shoe))
  v.day.pinned = [dress.id]
  assert.equal(withoutPiece(v, look, dress), undefined)
})
test('photo suggestions avoid claiming weather resistance or comfort and backup size counts UTF-8', () => {
  const shoes = photoSuggestion(byAsset.boots)
  assert.equal(shoes.rain, 'unknown')
  assert.equal(shoes.walk, false)
  const v = sample()
  v.items[0].photo = 'data:image/webp;base64,AABB'
  assert.equal(vaultBytes(v), Buffer.byteLength(JSON.stringify(v)))
  assert.equal(capacityError(v, false), '')
  const huge = { ...v, items: Array(1501).fill(shoes) }
  assert.ok(capacityError(huge, false))
  const large = { ...v, items: Array(55).fill({ ...shoes, photo: 'a'.repeat(800000) }) }
  assert.ok(capacityError(large, true))
  assert.equal(capacityError(large, false), '')
})
