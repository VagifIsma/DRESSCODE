import * as webpush from 'web-push'
import { createHash } from 'node:crypto'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import type { DB } from './db'
import { seal, unseal, storageKey } from './protection'
import { RequestError } from './auth'

const vapid = process.env.DRESSCODE_PUSH ? JSON.parse(process.env.DRESSCODE_PUSH) : undefined
const digest = (s: string) => createHash('sha256').update(s).digest('hex')
const subscription = z.object({
  endpoint: z
    .string()
    .max(2048)
    .regex(
      /^https:\/\/(?:fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[a-zA-Z0-9_:/.-]+$/,
    ),
  keys: z.object({ p256dh: z.base64url().length(87), auth: z.base64url().length(22) }),
})
export async function pushRoutes(
  app: FastifyInstance,
  db: DB,
  identify: (r: FastifyRequest) => Promise<{ id: string }>,
) {
  await db.write(
    'CREATE TABLE IF NOT EXISTS push_devices(id TEXT PRIMARY KEY,session_id TEXT UNIQUE NOT NULL REFERENCES sessions(digest) ON DELETE CASCADE,subscription TEXT NOT NULL)',
  )
  app.get('/api/push', async (req) => {
    await identify(req)
    const [device] = await db.read(
      'SELECT id FROM push_devices WHERE session_id=?',
      digest(req.cookies.dc_session!),
    )
    return { publicKey: vapid?.publicKey, active: !!device }
  })
  app.post('/api/push', { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } }, async (req) => {
    await identify(req)
    const session = digest(req.cookies.dc_session!)
    if (!vapid) throw new RequestError(503, 'Push unavailable.')
    const sub = z.object({ subscription: subscription.nullable() }).parse(req.body).subscription
    if (sub) {
      const id = digest(sub.endpoint)
      await db.write(
        'INSERT INTO push_devices(id,session_id,subscription) VALUES(?,?,?) ON CONFLICT(session_id) DO UPDATE SET id=excluded.id,subscription=excluded.subscription',
        id,
        session,
        seal(id, JSON.stringify(sub), storageKey()),
      )
    } else await db.write('DELETE FROM push_devices WHERE session_id=?', session)
    return { ok: true }
  })
}
export async function notifyDevice(db: DB, owner: string) {
  if (!vapid) return
  const rows = await db
    .read<{ id: string; subscription: string }>(
      'SELECT d.id,d.subscription FROM push_devices d JOIN sessions s ON d.session_id=s.digest WHERE s.owner=? AND s.expires>? LIMIT 5',
      owner,
      Date.now(),
    )
    .catch(() => [])
  await Promise.allSettled(
    rows.map(async (r) => {
      try {
        await webpush.sendNotification(
          subscription.parse(JSON.parse(unseal(r.id, r.subscription, storageKey()))),
          'activity',
          {
            vapidDetails: { ...vapid, subject: 'https://dresscode-nine-kappa.vercel.app' },
            TTL: 300,
            timeout: 3000,
          },
        )
      } catch (e) {
        if (e instanceof webpush.WebPushError && [404, 410].includes(e.statusCode))
          await db.write('DELETE FROM push_devices WHERE id=?', r.id)
      }
    }),
  )
}
