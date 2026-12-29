import test from 'node:test'
import assert from 'node:assert/strict'
import { chartFields, parseRows, parseRange, pasteRows, matchSizes } from '../src/domain/sizing'
test('size charts require all requested body ranges, including shared boundaries', () => {
  const fields = chartFields.fitted
  const rows = parseRows(pasteRows('M 88–94 72-76\nL 94 – 98 76–80', fields), fields)
  assert.deepEqual(matchSizes({ chest: 94, waist: 76 }, rows, fields).matches.sort(), ['L', 'M'])
  const mismatch = matchSizes({ chest: 93, waist: 79 }, rows, fields)
  assert.deepEqual(mismatch.matches, [])
  assert.deepEqual(
    mismatch.comparisons.map((x) => x.misses),
    [['waist'], ['chest']],
  )
  assert.throws(() => matchSizes({ waist: 76 }, rows, fields))
  assert.throws(() => pasteRows('L 88-94', fields))
  assert.throws(() => pasteRows('M 94-98 76-80\nM 94-98 76-80', fields))
  assert.equal(parseRange('80–75'), undefined)
  assert.deepEqual(parseRange('83,5 — 90'), { min: 83.5, max: 90 })
})
