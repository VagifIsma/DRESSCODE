import { nearby } from './nearby'
import path from 'node:path'
import { z } from 'zod'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import files from '@fastify/static'
import rateLimit from '@fastify/rate-limit'
import { openDb } from './db'
import { currentEdition } from './edition'
import { shopFeed } from './partner'
import { accounts, RequestError } from './auth'
import { erasurePath, replayErasures } from './erasure'
import { forecastQuery, hourlySchema, type Hourly } from '../src/domain/weather'

type Settings = {
  target?: string
  serve?: boolean
  origin?: string
  key?: string
  noncommercial?: boolean
  erasureLog?: string
  editorialDir?: string
}
const FRAME =
  "default-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; img-src 'self' data: blob: https://imageproxy.wolt.com; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self';"
export async function createServer({
  target = process.env.DATABASE_URL || '.local/data/dresscode.sqlite',
  serve = true,
  origin = process.env.PUBLIC_ORIGIN,
  key = process.env.OPEN_METEO_API_KEY,
  editorialDir,
  erasureLog = erasurePath(target),
  noncommercial = process.env.NODE_ENV !== 'production',
}: Settings = {}) {
  const app = Fastify({ logger: false, bodyLimit: 128 * 1024, requestTimeout: 30000 })
  const db = await openDb(target)
  try {
    await replayErasures(db, erasureLog)
  } catch (e) {
    await db.close()
    throw e
  }
  app.addHook('onClose', async () => db.close())
  await app.register(cookie)
  await app.register(rateLimit, { max: 240, timeWindow: '1 minute', global: false })
  app.addHook('onRequest', async (req, reply) => {
    reply
      .header('X-Content-Type-Options', 'nosniff')
      .header('Referrer-Policy', 'no-referrer')
      .header('Permissions-Policy', 'microphone=(), geolocation=(self)')
      .header('Content-Security-Policy', FRAME)
    if (!req.url.startsWith('/api/')) return
    reply.header('Cache-Control', 'private, no-store')
    if (req.method === 'GET' && req.url.startsWith('/api/weather?')) return
    const source = req.headers.origin
    if (
      source &&
      source !== origin &&
      ((!origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(source)) || !!origin)
    )
      throw new RequestError(403, 'Недоступный источник запроса.')
    if (req.headers['x-dresscode'] !== '1' || req.headers['sec-fetch-site'] === 'cross-site')
      throw new RequestError(403, 'Запрос недоступен.')
  })
  app.setErrorHandler((error, _req, reply) => {
    if (error instanceof z.ZodError)
      return reply.code(400).send({ message: 'Проверь введённые данные.' })
    if (error instanceof RequestError) return reply.code(error.status).send({ message: error.message })
    const status =
      error && typeof error === 'object' && 'statusCode' in error ? Number(error.statusCode) : 500
    const msg =
      status === 429
        ? 'Слишком много запросов. Подожди минуту.'
        : status === 413
          ? 'Превышен лимит синхронизации. Сохрани локальную копию.'
          : 'Не удалось выполнить запрос.'
    reply.code(status >= 400 && status < 600 ? status : 500).send({ message: msg })
  })
  app.get('/api/health', () => ({
    ok: true,
    product: 'DRESSCODE',
    version: '1.0',
    weather: !!key || noncommercial,
  }))
  accounts(app, db, origin?.startsWith('https://') ?? false, erasureLog)
  await shopFeed(app, db)
  nearby(app)
  app.get('/api/edition', { config: { rateLimit: { max: 30, timeWindow: '1 minute' } } }, async () =>
    currentEdition(editorialDir),
  )
  const cache = new Map<string, { at: number; response: Promise<Hourly> }>()
  app.get(
    '/api/weather',
    { config: { rateLimit: { max: 45, timeWindow: '1 minute' } } },
    async (req) => {
      if (!key && !noncommercial) throw new RequestError(503, 'Прогноз не настроен.')
      const { latitude, longitude } = z
        .object({
          latitude: z.coerce.number().min(-90).max(90),
          longitude: z.coerce.number().min(-180).max(180),
        })
        .parse(req.query)
      const params = forecastQuery(latitude, longitude)
      const id = params.toString(),
        prev = cache.get(id)
      if (prev && Date.now() - prev.at < 1800000) return { hourly: await prev.response }
      if (key) params.set('apikey', key)
      const url = 'https://' + (key ? 'customer-api' : 'api') + '.open-meteo.com/v1/forecast?' + params
      const response = fetch(url, { signal: AbortSignal.timeout(6500) })
        .then(async (res) => {
          if (!res.ok) throw Error()
          return hourlySchema.parse((await res.json()).hourly)
        })
        .catch(() => {
          cache.delete(id)
          throw new RequestError(503, 'Не удалось получить погоду.')
        })
      if (cache.size >= 500) cache.delete(cache.keys().next().value!)
      cache.set(id, { at: Date.now(), response })
      return { hourly: await response }
    },
  )
  if (serve) {
    await app.register(files, {
      root: path.resolve(process.env.DRESSCODE_STATIC_DIR || 'dist'),
      maxAge: 0,
      setHeaders(reply, file) {
        if (file.includes(path.sep + 'assets' + path.sep))
          reply.header('Cache-Control', 'public, max-age=31536000, immutable')
        if (file.endsWith('.onnx')) reply.header('Content-Type', 'application/octet-stream')
      },
    })
  }
  return app
}
