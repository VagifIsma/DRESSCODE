import test from 'node:test'
import assert from 'node:assert/strict'
import { byAsset } from '../src/domain/catalog'
import { fresh } from '../src/domain/model'
import { matchGroups, weatherAdvice } from '../src/domain/matches'
import { outfitParts } from '../src/vision/outfit'
import { readForecast } from '../src/domain/weather'
test('one person yields categories, never body parts or a separate item per shoe', () => {
  const labels = new Uint8ClampedArray(512 ** 2)
  let n = 0
  for (const id of [11, 2, 4, 6, 9, 10, 16, 14, 15]) {
    labels.fill(id, n, n + 3500)
    n += 3500
  }
  labels.fill(1, n, n + 10)
  assert.deepEqual(
    outfitParts(labels).map((p) => p.name),
    ['Top', 'Trousers', 'Shoes', 'Bag'],
  )
  assert.deepEqual(outfitParts(new Uint8ClampedArray(512 ** 2)), [])
})
test('dress matches group real items first and exclude unavailable clothing and mismatched bases', () => {
  const v = fresh()
  v.items = [
    byAsset.wrap,
    byAsset.tee,
    byAsset.trousers,
    byAsset.boots,
    byAsset.cap,
    { ...byAsset.flats, status: 'wash' },
  ]
  const groups = matchGroups(v, byAsset.wrap)
  assert.ok(!groups.some((g) => ['one', 'top', 'bottom'].includes(g.key)))
  for (const key of ['hat', 'shoes']) {
    const g = groups.find((x) => x.key === key)!
    assert.ok(g.entries.length >= 3)
    assert.equal(g.entries[0].idea, false)
    assert.ok(g.entries.slice(1).every((x) => x.idea))
  }
})
test('forecast through midnight changes shoe and coat suggestions', () => {
  const v = fresh()
  v.items = [
    byAsset.wrap,
    byAsset.coat,
    byAsset.raincoat,
    byAsset.boots,
    byAsset.sandals,
    byAsset.sneakers,
  ]
  const weather = readForecast(
    {
      time: ['2027-01-01T23:00', '2027-01-02T00:00'],
      weather_code: [1, 61],
      wind_speed_10m: [4, 30],
      apparent_temperature: [15, 4],
      precipitation_probability: [0, 90],
    },
    { city: 'Baku', latitude: 40.38, longitude: 49.89, timezone: 'Asia/Baku' },
    0,
    new Date('2027-01-01T19:10:00Z'),
  )
  v.day.weather = { ...weather, fetchedAt: Date.now() }
  v.day.outside = 'long'
  assert.equal(weather.later, 4)
  assert.match(weatherAdvice(v.day), /water-resistant/)
  const groups = matchGroups(v, byAsset.wrap)
  assert.equal(groups[0].key, 'outer')
  assert.equal(groups[0].entries[0].item.id, 'raincoat')
  assert.deepEqual(
    groups.find((g) => g.key === 'shoes')?.entries.map((x) => x.item.id),
    ['boots'],
  )
  v.day.weather = { ...weather, temp: 29, later: 26, sky: 'sun', fetchedAt: Date.now() }
  const hot = matchGroups(v, byAsset.wrap)
  assert.ok(!hot.some((g) => g.key === 'outer'))
  assert.ok(hot.find((g) => g.key === 'shoes')?.entries.some((x) => x.item.id === 'sandals'))
})
