import test from 'node:test'
import { mkdtemp, copyFile, readFile, rm } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { createServer } from '../server/app'

test('T16 restoring an older SQLite snapshot cannot bring a deleted profile back', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'dresscode-restore-'))
  const target = join(folder, 'source.sqlite'),
    older = join(folder, 'older.sqlite'),
    erasureLog = join(folder, 'erased.jsonl')
  const options = { serve: false, noncommercial: false, erasureLog }
  const payload = { login: 'demo-' + randomUUID().slice(0, 8), password: randomUUID() }
  const headers = { 'x-dresscode': '1' }
  let app = await createServer({ ...options, target })
  t.after(async () => {
    await app.close()
    await rm(folder, { recursive: true, force: true })
  })
  const response = await app.inject({ method: 'POST', url: '/api/register', headers, payload })
  const credentials = {
    ...headers,
    'x-wardrobe': response.json().id,
    cookie: 'dc_session=' + response.cookies[0].value,
  }
  assert.equal(response.statusCode, 200)
  await app.close()
  await copyFile(target, older)
  app = await createServer({ ...options, target })
  const result = await app.inject({
    method: 'DELETE',
    url: '/api/account',
    headers: credentials,
    payload: { password: payload.password },
  })
  assert.equal(result.statusCode, 200)
  await app.close()
  const erased = JSON.parse(await readFile(erasureLog, 'utf8'))
  assert.deepEqual(Object.keys(erased).sort(), ['at', 'id'])
  app = await createServer({ ...options, target: older })
  assert.equal((await app.inject({ url: '/api/session', headers: credentials })).statusCode, 410)
  assert.equal(
    (await app.inject({ method: 'POST', url: '/api/login', headers, payload })).statusCode,
    401,
  )
  assert.equal(
    (await app.inject({ method: 'POST', url: '/api/register', headers, payload })).statusCode,
    200,
  )
})
