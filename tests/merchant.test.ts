import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdtemp, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from '../server/app'
import { openDb } from '../server/db'
import { createFeeds, updateFeed } from '../server/partner'
import { sampleStock, stockKey } from '../src/domain/market'
import { overview, type StoreView } from '../src/domain/merchant'
import { training } from '../scripts/training'
import { library, byAsset } from '../src/domain/catalog'
import { templateVector, vectorSearch, catalogMatches } from '../src/vision/vector'

test('Orama uses CLIP similarity, rejects damaged embeddings and respects the search scope', async () => {
  const index = library.map((item) => ({ item, vector: templateVector(item) }))
  for (const e of index) {
    const [hit] = await vectorSearch(index, e.vector, 1)
    assert.equal(hit.item.id, e.item.id)
    assert.ok(hit.score > 0.999)
  }
  const results = await catalogMatches(byAsset.oxford)
  assert.equal(results.length, 4)
  assert.ok(results.every((v, i) => v.item.id !== 'oxford' && (!i || v.score <= results[i - 1].score)))
  await assert.rejects(vectorSearch(index, [0]))
  assert.deepEqual(await vectorSearch([], index[0].vector), [])
})
test('Merchant scope, CSV preview and commit, live stock, stale edits and campaign pause', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'merchant-'))
  const target = join(root, 'test.sqlite')
  const env = process.env.DRESSCODE_MERCHANTS
  const opts = { target, serve: false, erasureLog: '' }
  let app = await createServer(opts)
  t.after(async () => {
    await app.close()
    if (env === undefined) delete process.env.DRESSCODE_MERCHANTS
    else process.env.DRESSCODE_MERCHANTS = env
    await rm(root, { recursive: true, force: true })
  })
  async function account() {
    const res = await app.inject({
      url: '/api/register',
      method: 'POST',
      headers: { 'x-dresscode': '1' },
      payload: { login: randomUUID(), password: randomUUID() },
    })
    const id = res.json().id
    return {
      id,
      request: (url: string, payload?: object) =>
        app.inject({
          url: '/api/' + url,
          method: payload ? 'POST' : 'GET',
          headers: {
            'x-dresscode': '1',
            'x-wardrobe': id,
            cookie: 'dc_session=' + res.cookies[0].value,
          },
          payload,
        }),
    }
  }
  const a = await account(),
    b = await account()
  await app.close()
  const db = await openDb(target),
    now = Date.now(),
    { campaign, delta, payment } = training(now)
  await createFeeds(db)
  await updateFeed(db, {
    campaign: { ...campaign, enabled: true },
    rows: sampleStock(now),
    events: [payment],
    stamp: 0,
  })
  await db.close()
  process.env.DRESSCODE_MERCHANTS = JSON.stringify({ [a.id]: ['preview'], [b.id]: ['other'] })
  app = await createServer(opts)
  const current = async () => (await a.request('merchant?id=preview')).json<StoreView>()
  const view = await current()
  assert.equal(view.report.orders, 1)
  assert.ok(!JSON.stringify(view).includes(payment.order))
  assert.equal(overview(view, now).status, 'Active')
  assert.equal((await b.request('merchant?id=preview')).statusCode, 404)
  assert.deepEqual((await b.request('merchant')).json(), [])
  const upload = { kind: 'preview', mode: 'delta', csv: delta, id: 'preview', stamp: view.stamp }
  assert.equal((await b.request('merchant', upload)).statusCode, 404)
  assert.equal(
    (await a.request('merchant', { ...upload, csv: delta.replace('example.org', 'other.example') }))
      .statusCode,
    400,
  )
  assert.equal((await a.request('merchant', upload)).json().changed, 1)
  assert.equal((await current()).stamp, view.stamp)
  assert.equal((await a.request('merchant', { ...upload, kind: 'import' })).statusCode, 200)
  assert.equal((await current()).rows[0].quantity, 0)
  assert.equal((await a.request('merchant', upload)).statusCode, 409)
  const row = {
    kind: 'edit',
    id: 'preview',
    stamp: (await current()).stamp,
    key: stockKey(view.rows[0]),
    price: 12,
    quantity: 2,
  }
  assert.equal((await a.request('merchant', row)).statusCode, 200)
  assert.equal((await a.request('stock')).json().rows[0].price, 12)
  assert.equal(
    (
      await a.request('merchant', {
        kind: 'toggle',
        id: 'preview',
        stamp: (await current()).stamp,
        enabled: false,
      })
    ).statusCode,
    200,
  )
  assert.deepEqual((await a.request('stock')).json().rows, [])
})
