import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, profileSchema } from '../src/domain/model'
import { recordReaction, trainPairs, reactionFor } from '../src/domain/pairLearning'
import { outlook } from '../src/domain/pulse'
import { byAsset } from '../src/domain/catalog'
test('pair learning is reversible, symmetric, bounded and stored without photos', () => {
  const v = fresh(),
    a = byAsset.cream,
    b = byAsset.trousers,
    o = v.day.occasion
  const yes = profileSchema.parse(recordReaction(v.profile, a, b, o, true))
  assert.ok(trainPairs(yes, o)(b, a) > 0)
  assert.equal(reactionFor(yes, b, a, o), true)
  assert.ok(!('name' in yes.pairReactions![0].a))
  const no = recordReaction(yes, b, a, o, false)
  assert.equal(no.pairReactions?.length, 1)
  assert.ok(trainPairs(no, o)(a, b) < 0 && trainPairs(no, o)(a, b) >= -4)
  assert.equal(trainPairs(recordReaction(no, b, a, o, null), o)(a, b), 0)
})
test('outlook checks sample sizes, recent reversals and repeated measurements', () => {
  const windows = [60, 50, 40, 30].map((n, i) => ({
    sample: 10,
    mix: { black: n, white: i === 0 ? 30 : 90 },
    pieces: { Coat: 100 - n },
  }))
  assert.deepEqual(
    outlook(windows).map((x) => x.projected),
    [70, 30],
  )
  windows[2].sample = 9
  assert.deepEqual(outlook(windows), [])
  assert.deepEqual(outlook(windows.slice(0, 2)), [])
})
