import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { generateKeyPair, exportJWK, SignJWT } from 'jose'
import { createServer } from '../server/app'

test('Explicit Google linking, audience, nonce, session and disconnect', async (t) => {
  const previous = process.env.DRESSCODE_GOOGLE_CLIENT_ID
  const audience = 'sample.apps.googleusercontent.com'
  process.env.DRESSCODE_GOOGLE_CLIENT_ID = audience
  t.after(() => {
    if (previous === undefined) delete process.env.DRESSCODE_GOOGLE_CLIENT_ID
    else process.env.DRESSCODE_GOOGLE_CLIENT_ID = previous
  })
  const { privateKey, publicKey } = await generateKeyPair('RS256')
  const jwk = await exportJWK(publicKey)
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ keys: [{ ...jwk, kid: 'fixture', alg: 'RS256' }] }),
  )
  const app = await createServer({
    target: process.env.DC_TEST_POSTGRES || ':memory:',
    serve: false,
    erasureLog: '',
    origin: 'https://dress.example',
  })
  t.after(() => app.close())
  const post = (url: string, payload: object, headers: Record<string, string> = {}) =>
    app.inject({
      method: 'POST',
      url: '/api/' + url,
      headers: { 'x-dresscode': '1', ...headers },
      payload,
    })
  const password = randomUUID()
  const signup = await post('register', { login: randomUUID(), password })
  assert.equal(signup.statusCode, 200, signup.body)
  const headers = { 'x-wardrobe': signup.json().id, cookie: 'dc_session=' + signup.cookies[0].value }
  const sub = randomUUID()
  async function proof(client = audience) {
    const nonce = (await post('google/nonce', {})).json().nonce
    const token = await new SignJWT({ nonce })
      .setProtectedHeader({ alg: 'RS256', kid: 'fixture' })
      .setSubject(sub)
      .setIssuer('https://accounts.google.com')
      .setAudience(client)
      .setIssuedAt()
      .setExpirationTime('2m')
      .sign(privateKey)
    return { token, nonce }
  }
  const link = await proof()
  assert.equal((await post('google/login', link)).statusCode, 403)
  const connected = await post('google/link', { password, remove: false, ...link }, headers)
  assert.equal(connected.statusCode, 200, connected.body)
  assert.equal((await post('google/login', link)).statusCode, 403)
  assert.equal((await post('google/login', await proof('another'))).statusCode, 403)
  const login = await proof()
  assert.equal((await post('google/login', { ...login, nonce: (await proof()).nonce })).statusCode, 403)
  const success = await post('google/login', login)
  assert.equal(success.json().id, signup.json().id)
  assert.ok(success.cookies[0].httpOnly)
  assert.equal((await post('google/login', login)).statusCode, 403)
  assert.equal((await post('google/link', { password, remove: true }, headers)).statusCode, 200)
  assert.equal((await post('google/login', await proof())).statusCode, 403)
})
