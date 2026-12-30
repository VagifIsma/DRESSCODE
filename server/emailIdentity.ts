import { createHash } from 'node:crypto'
import { z } from 'zod'
import { RequestError } from './auth'
import type { DB } from './db'
import type { FastifyInstance } from 'fastify'

const address = z
  .email()
  .max(254)
  .transform((x) => x.toLowerCase())
const identifier = (s: string) =>
  createHash('sha256')
    .update('dresscode-email:' + s)
    .digest('hex')
const code = z.string().regex(/^\d{6,10}$/)
export function emailIdentity(app: FastifyInstance, db: DB, hash: (p: string) => Promise<string>) {
  const base = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const key = process.env.SUPABASE_PUBLISHABLE_KEY
  if ((base || key) && (!base?.startsWith('https://') || !key))
    throw Error('Configure both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.')
  const enabled = !!base && !!key
  const usernameSignup = process.env.DRESSCODE_USERNAME_SIGNUP === '1'
  const limit = { config: { rateLimit: { max: 5, timeWindow: '5 minutes' } } }
  async function request(path: string, body: object) {
    if (!base || !key) throw new RequestError(503, 'Email verification is unavailable on this server.')
    const response = await fetch(base + '/auth/v1/' + path, {
      method: 'POST',
      redirect: 'error',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(12000),
    })
    if (response.status === 429)
      throw new RequestError(429, 'Please wait before requesting another code.')
    return response
  }
  app.get('/api/identity', async () => ({ emailCodes: enabled, usernameSignup }))
  app.post('/api/identity/send', limit, async (req) => {
    const { email, purpose } = z
      .object({ email: address, purpose: z.enum(['signup', 'reset']) })
      .parse(req.body)
    const r = await request('otp', { email, create_user: purpose === 'signup' })
    if (!r.ok && (purpose === 'signup' || r.status >= 500))
      throw new RequestError(503, 'Unable to send a verification code. Try again later.')
    return { ok: true }
  })
  async function verify(email: string, token: string) {
    const r = await request('verify', { type: 'email', email, token })
    const result = r.ok
      ? z
          .object({
            user: z.object({ id: z.uuid(), email: address, email_confirmed_at: z.string().min(1) }),
          })
          .safeParse(await r.json())
      : undefined
    if (!result?.success || result.data.user.email !== email)
      throw new RequestError(400, 'Check the code and email or request a new code.')
    return result.data.user.id
  }
  app.post('/api/identity/reset', limit, async (req) => {
    const { email, token, password } = z
      .object({ email: address, token: code, password: z.string().min(10).max(160) })
      .parse(req.body)
    const subject = await verify(email, token)
    const [user] = await db.read<{ owner: string }>(
      'SELECT owner FROM verified_email WHERE address_hash=? AND subject=?',
      identifier(email),
      subject,
    )
    if (!user) throw new RequestError(400, 'No verified account matches these details.')
    const changed = await db.conditional(
      [
        'UPDATE accounts SET password_hash=?,updated=? WHERE id=?',
        await hash(password),
        Date.now(),
        user.owner,
      ],
      ['DELETE FROM sessions WHERE owner=?', user.owner],
      ['DELETE FROM security_challenges WHERE owner=?', user.owner],
    )
    if (!changed) throw new RequestError(409, 'Sign in again.')
    return { ok: true }
  })
  return async (body: unknown, id: string): Promise<[string, string, string, string] | undefined> => {
    const data = z.object({ email: address.optional(), token: code.optional() }).parse(body)
    if (!enabled) return
    if (
      usernameSignup &&
      !data.email &&
      !data.token &&
      z.object({ usernameOnly: z.literal(true) }).safeParse(body).success
    )
      return
    if (!data.email || !data.token)
      throw new RequestError(400, 'Verify your email to create an account.')
    const subject = await verify(data.email, data.token)
    const digest = identifier(data.email)
    if (
      (
        await db.read(
          'SELECT owner FROM verified_email WHERE address_hash=? OR subject=?',
          digest,
          subject,
        )
      ).length
    )
      throw new RequestError(409, 'Sign in or reset your password instead.')
    return ['INSERT INTO verified_email(owner,address_hash,subject) VALUES(?,?,?)', id, digest, subject]
  }
}
