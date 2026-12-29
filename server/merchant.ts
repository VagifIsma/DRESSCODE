import type { FastifyInstance, FastifyRequest } from 'fastify'
import { z } from 'zod'
import { RequestError } from './auth'
import type { DB } from './db'
import { loadFeed, importStock, report, updateFeed } from './partner'
import { stockKey } from '../src/domain/market'
import { changes } from '../src/domain/merchant'

const grants = z.record(z.uuid(), z.array(z.string().regex(/^[\w-]{1,40}$/)).max(50))
const campaign = z.string().regex(/^[\w-]{1,60}$/)
const base = { id: campaign, stamp: z.int().positive() }
const action = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('toggle'), enabled: z.boolean() }),
  z.strictObject({
    ...base,
    kind: z.literal('edit'),
    key: z.string().max(200),
    price: z.number().positive().max(100000),
    quantity: z.int().min(0).max(50000),
  }),
  z.strictObject({
    ...base,
    kind: z.enum(['preview', 'import']),
    csv: z.string().min(1).max(3000000),
    mode: z.enum(['delta', 'full']),
  }),
])
export function merchantRoutes(
  app: FastifyInstance,
  db: DB,
  identify: (r: FastifyRequest) => Promise<{ id: string }>,
) {
  const access = grants.parse(JSON.parse(process.env.DRESSCODE_MERCHANTS || '{}'))
  const limits = { config: { rateLimit: { max: 40, timeWindow: '1 minute' } } }
  async function permissions(r: FastifyRequest) {
    const user = await identify(r)
    return access[user.id] ?? []
  }
  async function authorized(id: string, granted: string[]) {
    const feed = await loadFeed(db, id)
    if (!feed || !granted.includes(feed.campaign.partner))
      throw new RequestError(404, 'Campaign unavailable.')
    return feed
  }
  app.get('/api/merchant', limits, async (req) => {
    const granted = await permissions(req)
    const { id } = z.strictObject({ id: campaign.optional() }).parse(req.query)
    if (!id) {
      if (!granted.length) return []
      return db.read(
        'SELECT id,partner FROM campaigns WHERE partner IN (' +
          granted.map(() => '?').join(',') +
          ') ORDER BY partner,id',
        ...granted,
      )
    }
    const { campaign: c, stamp, rows, events } = await authorized(id, granted)
    return { campaign: c, stamp, rows, report: report(c, events) }
  })
  app.post('/api/merchant', { ...limits, bodyLimit: 4200000 }, async (req) => {
    const granted = await permissions(req)
    const a = action.parse(req.body)
    const feed = await authorized(a.id, granted)
    const conflict = () =>
      new RequestError(409, 'Someone updated this campaign. Refresh and review the changes.')
    if (a.stamp !== feed.stamp) throw conflict()
    const next = { ...feed }
    if (a.kind === 'toggle') next.campaign = { ...feed.campaign, enabled: a.enabled }
    else if (a.kind === 'edit') {
      const row = feed.rows.find((r) => stockKey(r) === a.key)
      if (!row) throw new RequestError(404, 'Variant unavailable.')
      const now = Date.now()
      next.rows = feed.rows.map((r) =>
        r !== row
          ? r
          : {
              ...r,
              price: a.price,
              quantity: a.quantity,
              observed: new Date(now).toISOString(),
              expires: new Date(now + 3600000).toISOString(),
            },
      )
    } else {
      try {
        next.rows = importStock(a.csv, feed.campaign, feed.rows, a.mode, Date.now())
      } catch (error) {
        throw new RequestError(
          400,
          error instanceof Error ? error.message.slice(0, 500) : 'Invalid inventory.',
        )
      }
      if (next.rows.length > 5000) throw new RequestError(400, 'Limit each campaign to 5,000 variants.')
      if (a.kind === 'preview') return changes(feed.rows, next.rows)
    }
    try {
      await updateFeed(db, next, feed)
    } catch (e) {
      if (e instanceof Error && e.message.includes('feed has changed')) throw conflict()
      throw e
    }
    return { ok: true }
  })
}
