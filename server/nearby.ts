import type { FastifyInstance } from 'fastify'
import { venues, getInventory, type Inventory } from '../src/domain/nearby'
export function nearby(app: FastifyInstance) {
  const cache = new Map<string, { until: number; request: Promise<Inventory> }>()
  app.get(
    '/api/nearby/:shop',
    { config: { rateLimit: { max: 60, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const v = venues.find((x) => x.key === (req.params as { shop: string }).shop)
      if (!v) return reply.code(404).send({ error: 'Store not found.' })
      const old = cache.get(v.key)
      const now = Date.now()
      const request =
        old && old.until > now
          ? old.request
          : getInventory(v, async (url) => {
              const response = await fetch(url, {
                signal: AbortSignal.timeout(9500),
                redirect: 'error',
                headers: { 'Accept-Language': 'en' },
              })
              if (!response.ok || Number(response.headers.get('content-length')) > 8e6) throw Error()
              const text = await response.text()
              if (text.length > 8e6) throw Error()
              return text
            })
      if (old?.request !== request) cache.set(v.key, { until: now + 180000, request })
      try {
        return await request
      } catch {
        if (cache.get(v.key)?.request === request) cache.set(v.key, { until: now + 30000, request })
        return reply.code(503).send({ error: 'Check availability with the store.' })
      }
    },
  )
}
