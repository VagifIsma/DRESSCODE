import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from '../server/app'

test('attach recovery to an existing username and reassemble a multipart encrypted backup', async (t) => {
  const before = { ...process.env }
  t.after(() => {
    process.env = before
  })
  Object.assign(process.env, {
    DRESSCODE_USERNAME_SIGNUP: '1',
    SUPABASE_URL: 'https://provider.invalid',
    SUPABASE_PUBLISHABLE_KEY: 'fixture',
  })
  const app = await createServer({ target: ':memory:', serve: false, origin: '', erasureLog: '' })
  t.after(() => app.close())
  const email = 'qa@example.org',
    password = randomUUID()
  const base = { 'x-dresscode': '1' }
  const signup = await app.inject({
    url: '/api/register',
    method: 'POST',
    headers: base,
    payload: { login: randomUUID(), password, usernameOnly: true },
  })
  assert.equal(signup.statusCode, 200)
  const headers = {
    ...base,
    'x-wardrobe': signup.json().id,
    cookie: 'dc_session=' + signup.cookies[0].value,
  }
  const post = (url: string, payload: object) =>
    app.inject({ url: '/api/' + url, method: 'POST', payload, headers })
  const state = async () => (await app.inject({ url: '/api/identity/link', headers })).json().verified
  assert.equal(await state(), false)
  const id = randomUUID()
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, 'https://provider.invalid/auth/v1/verify')
    return Response.json({ user: { email, id, email_confirmed_at: new Date().toISOString() } })
  })
  const proof = { email, token: '419248', password }
  assert.equal((await post('identity/link', { ...proof, password: randomUUID() })).statusCode, 403)
  assert.equal((await post('identity/link', proof)).statusCode, 200)
  assert.equal(await state(), true)
  assert.equal((await post('identity/link', proof)).statusCode, 409)
  const vault = {
    format: 'dc-private-1',
    salt: 'a'.repeat(24),
    iv: 'b'.repeat(16),
    body: 'c'.repeat(4600000),
  }
  const raw = JSON.stringify(vault),
    transfer = randomUUID(),
    revision = 1
  const put = () =>
    app.inject({ url: '/api/vault', method: 'PUT', headers, payload: { transfer, revision, parts: 5 } })
  for (const idx of [1, 0, 2, 4, 3]) {
    if (idx === 3) assert.equal((await put()).statusCode, 409)
    assert.equal(
      (
        await post('parts', {
          idx,
          transfer,
          revision,
          value: raw.slice(idx * 1000000, (idx + 1) * 1000000),
        })
      ).statusCode,
      200,
    )
  }
  assert.equal((await put()).statusCode, 200)
  const current = (await app.inject({ url: '/api/vault', headers })).json()
  assert.equal(current.revision, 2)
  assert.ok(JSON.stringify(current.vault) === raw)
})
