import assert from 'node:assert/strict'
import test from 'node:test'
import { readForecast, interpret } from '../src/domain/weather'
import { expireWeather, fresh, rollDay } from '../src/domain/model'

const city = { city: 'Baku', timezone: 'Asia/Baku', latitude: 40.38, longitude: 49.89 }
const now = new Date('2026-12-28T18:10:00Z')
const h = {
  time: [
    '2026-12-28T22:00',
    '2026-12-28T23:00',
    '2026-12-29T00:00',
    '2026-12-29T01:00',
    '2026-12-29T02:00',
  ],
  apparent_temperature: [14, 15, 9, 10, -1],
  weather_code: [0, 1, 71, 61, 1],
  wind_speed_10m: [8, 4, 19, 11, 39],
  precipitation_probability: [0, 0, 99, 90, 90],
}
test('T06 hourly weather honors the return hour, including after midnight', () => {
  assert.equal(readForecast(h, city, 23, now).sky, 'sun')
  const w = readForecast(h, city, 1, now)
  assert.deepEqual([w.sky, w.temp, w.later, w.wind], ['snow', 14, 9, 19])
  const v = fresh('2026-12-28')
  v.day.weather = w
  const next = expireWeather(v, now.getTime() + 7200001)
  assert.equal(next.day.weather.place?.city, city.city)
  assert.equal(next.day.weather.fetchedAt, undefined)
  assert.equal(next.day.weather.sky, 'cloud')
  const tomorrow = rollDay(v, Date.parse('2026-12-28T20:10:00Z'))
  assert.equal(tomorrow.day.date, '2026-12-29')
})
test('free text is interpreted locally and captures two occasions', () => {
  const next = interpret(
    'Office this morning, restaurant tonight, lots of walking. No dress code. Back at 22:00',
    fresh().day,
  )
  assert.deepEqual(
    [next.occasion, next.second, next.walking, next.outside, next.strict, next.returnHour],
    ['office', 'dinner', true, 'long', false, 22],
  )
})

import { exclusions, mentioned } from '../src/domain/requests'
import { byAsset, library } from '../src/domain/catalog'
test('garment references are explicit, unique and editable', () => {
  assert.deepEqual(mentioned('Dinner after work, I want to wear these jeans', library), [
    [byAsset.jeans],
  ])
  assert.deepEqual(mentioned('I want the red dress', library), [[byAsset.ruby]])
  assert.equal(mentioned('I don’t want to wear these jeans', library).length, 0)
  assert.equal(mentioned('Work at 10:00', library).length, 0)
  assert.equal(mentioned('I want trousers', library)[0].length, 2)
})

import { describedWeather } from '../src/domain/weather'
test('free text distinguishes duration, negation, return time, active clothing and precipitation', () => {
  const base = fresh().day
  const walk = interpret('Not the office, a date. Up to 15 minutes on foot. No dress code.', {
    ...base,
    strict: true,
  })
  assert.deepEqual(
    [walk.occasion, walk.second, walk.outside, walk.returnHour, walk.strict],
    ['date', undefined, 'short', base.returnHour, false],
  )
  const day = interpret(
    'Meeting cancelled. Going to the theater, I want joggers, back by 7 pm. Walking 40 minutes.',
    base,
  )
  assert.deepEqual(
    [day.occasion, day.second, day.outside, day.walking, day.returnHour],
    ['event', undefined, 'medium', true, 19],
  )
  assert.equal(interpret('Back by seven in the evening', base).returnHour, 19)
  assert.equal(interpret('Home at two in the morning', base).returnHour, 2)
  assert.equal(interpret('Up to an hour outside', base).returnHour, base.returnHour)
  assert.equal(interpret('Dinner until midnight', base).returnHour, 0)
  assert.equal(interpret('Work with no strict dress code', { ...base, strict: true }).strict, false)
  assert.deepEqual(describedWeather('Outside +12°, by evening –3, snow expected.'), {
    temp: 12,
    later: -3,
    sky: 'snow',
  })
  assert.deepEqual(describedWeather('Now minus 4 degrees, no rain expected.'), {
    temp: -4,
    sky: 'cloud',
  })
  assert.deepEqual(describedWeather('Back at 20:30, leaving the raincoat, 20 minutes on foot'), {})
  assert.deepEqual(describedWeather('Tonight +8 degrees, rain'), { later: 8, sky: 'rain' })
  assert.deepEqual(describedWeather('Outside 15 degrees, sunny and dry'), {
    temp: 15,
    sky: 'sun',
  })
})

test('separates exclusions from requested clothes and counts walking as travel', () => {
  const note = "I don't want jeans or loafers, but I want the red dress. Interview, walk for 20 minutes."
  assert.deepEqual(mentioned(note, library), [[byAsset.ruby]])
  assert.deepEqual(
    exclusions(note, library)
      .map((i) => i.asset)
      .sort(),
    ['jeans', 'loafers'],
  )
  const day = interpret(note, fresh().day)
  assert.deepEqual([day.occasion, day.second, day.walking], ['meeting', undefined, true])
})
