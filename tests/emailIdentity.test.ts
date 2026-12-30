import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer } from '../server/app'

test('email codes bind a verified subject, reset credentials and revoke old sessions', async (t) => {
  const id = randomUUID()
  const env = { ...process.env }
  process.env.SUPABASE_URL = 'https://provider.invalid'
  process.env.SUPABASE_PUBLISHABLE_KEY = 'fixture'
  t.after(() => {
    process.env = env
  })
  const app = await createServer({ origin: '', target: ':memory:', erasureLog: '' })
  t.after(() => app.close())
  const email = 'person@example.org'
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(options.method, 'POST')
    const data = JSON.parse(String(options.body))
    assert.equal(data.password, undefined)
    if (url.endsWith('/otp')) return Response.json({})
    assert.equal(url, 'https://provider.invalid/auth/v1/verify')
    if (data.token !== '461203') return Response.json({}, { status: 400 })
    return Response.json({ user: { id, email, email_confirmed_at: new Date().toISOString() } })
  })
  const post = (route: string, payload: object) =>
    app.inject({ url: '/api/' + route, method: 'POST', headers: { 'x-dresscode': '1' }, payload })
  const credentials = { login: 'outfit-test', password: randomUUID() }
  const proof = { email, token: '461203' }
  assert.equal((await post('register', credentials)).statusCode, 400)
  assert.equal((await post('identity/send', { email, purpose: 'signup' })).statusCode, 200)
  assert.equal((await post('register', { ...credentials, ...proof, token: '000000' })).statusCode, 400)
  assert.equal(
    (await post('register', { ...credentials, ...proof, email: 'other@example.org' })).statusCode,
    400,
  )
  const result = await post('register', { ...credentials, ...proof })
  assert.equal(result.statusCode, 200)
  assert.equal(result.body.includes(email), false)
  assert.equal(
    (await post('register', { ...credentials, ...proof, login: 'other-user' })).statusCode,
    409,
  )
  const password = randomUUID()
  assert.equal((await post('identity/reset', { ...proof, password })).statusCode, 200)
  assert.equal(
    (
      await app.inject({
        url: '/api/vault',
        headers: {
          'x-dresscode': '1',
          'x-wardrobe': result.json().id,
          cookie: result.headers['set-cookie']!.toString().split(';')[0],
        },
      })
    ).statusCode,
    401,
  )
  assert.equal((await post('login', credentials)).statusCode, 401)
  assert.equal((await post('login', { ...credentials, password })).statusCode, 200)
})
