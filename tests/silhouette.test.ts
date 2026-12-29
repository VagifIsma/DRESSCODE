import test from 'node:test'
import assert from 'node:assert/strict'
import {
  estimate,
  defaultLevels,
  ellipsePerimeter,
  extractShape,
  section,
} from '../src/vision/silhouette'

function sample(w: number, clipped = false) {
  const alpha = new Uint8ClampedArray(320 ** 2)
  for (let y = clipped ? 0 : 20; y < 300; y++) {
    const width = y < 60 ? 42 : w
    alpha.fill(255, y * 320 + 160 - width / 2, y * 320 + 160 + width / 2)
  }
  return alpha
}
test('two silhouettes with a known aspect preserve the physical units', () => {
  const front = extractShape(sample(100), 0.6),
    side = extractShape(sample(66), 0.6)
  const predicted = estimate(front, side, 175, defaultLevels)
  assert.equal(predicted.waist, Math.round(ellipsePerimeter(37.5, 24.75)))
  assert.equal(section(front, 50).ratio, 60 / 280)
  assert.deepEqual(predicted, { waist: 99, chest: 99, hips: 99 })
  assert.equal(ellipsePerimeter(20, 20), Math.PI * 20)
  assert.throws(() => estimate(front, side, 0, defaultLevels))
})
test('clipped heads and large tilt fail, detached arms do not inflate the torso', () => {
  assert.throws(() => extractShape(sample(72, true), 0.6), /границ/)
  const tilted = sample(88)
  for (let y = 20; y < 62; y++) {
    tilted.fill(0, y * 320, y * 320 + 320)
    tilted.fill(255, y * 320 + 15, y * 320 + 57)
  }
  assert.throws(() => extractShape(tilted, 0.6), /наклон/)
  const extended = sample(88)
  for (let y = 80; y < 165; y++) extended.fill(255, y * 320 + 64, y * 320 + 84)
  assert.equal(section(extractShape(extended, 0.6), 39).ratio, (88 * 0.6) / 280)
})
