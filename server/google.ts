import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'
import { randomBytes } from 'node:crypto'
import { z } from 'zod'
import type { DB } from './db'
import { RequestError } from './auth'
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'))
const denied = () =>
  new RequestError(403, 'Google sign-in unavailable. Check the linked account or use your password.')
export async function googleSubject(
  token: string,
  nonce: string,
  audience: string,
  resolver: JWTVerifyGetKey = keys,
) {
  const { payload } = await jwtVerify(token, resolver, {
    algorithms: ['RS256'],
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    audience,
    requiredClaims: ['sub', 'iat', 'exp', 'nonce'],
    maxTokenAge: '5m',
  })
  if (payload.nonce !== nonce || !payload.sub || payload.sub.length > 255) throw denied()
  return payload.sub
}
export function googleIdentity(db: DB, origin?: string) {
  const client = process.env.DRESSCODE_GOOGLE_CLIENT_ID
  const enabled = client?.endsWith('.apps.googleusercontent.com') && origin?.startsWith('https://')
  async function challenge() {
    if (!enabled) throw denied()
    const nonce = randomBytes(32).toString('base64url')
    await db.write('DELETE FROM google_nonces WHERE expires<=?', Date.now())
    await db.write('INSERT INTO google_nonces VALUES(?,?)', nonce, Date.now() + 180000)
    return { nonce, clientId: client }
  }
  async function proof(body: unknown) {
    if (!enabled || !client) throw denied()
    const { token, nonce } = z
      .object({ token: z.string().max(8192), nonce: z.string().length(43) })
      .parse(body)
    const [valid] = await db.read(
      'SELECT nonce FROM google_nonces WHERE nonce=? AND expires>?',
      nonce,
      Date.now(),
    )
    if (!valid) throw denied()
    const subject = await googleSubject(token, nonce, client).catch(() => {
      throw denied()
    })
    return {
      subject,
      async consume() {
        if (
          !(await db.write('DELETE FROM google_nonces WHERE nonce=? AND expires>?', nonce, Date.now()))
        )
          throw denied()
      },
    }
  }
  return { challenge, proof, denied }
}
