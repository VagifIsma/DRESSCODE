import { createServer } from './app'
import type { IncomingMessage, ServerResponse } from 'node:http'
async function connect() {
  const env = process.env
  if (
    !env.DRESSCODE_VAULT_KEY ||
    !env.SUPABASE_URL ||
    !env.SUPABASE_PUBLISHABLE_KEY ||
    !env.POSTGRES_URL ||
    !env.VERCEL_PROJECT_PRODUCTION_URL
  )
    throw Error('Missing production settings')
  env.DRESSCODE_MANAGED = '1'
  env.DRESSCODE_USERNAME_SIGNUP = '1'
  const app = await createServer({
    target: env.POSTGRES_URL,
    origin: 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL,
    serve: false,
    noncommercial: !env.OPEN_METEO_API_KEY,
  })
  await app.ready()
  return app
}
let instance: ReturnType<typeof connect> | undefined
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  try {
    const url = new URL(req.url || '/', 'https://local.invalid')
    const route = url.searchParams.get('__dc_route') ?? url.pathname.slice(5)
    url.searchParams.delete('__dc_route')
    if (!/^[a-z0-9_-]+(?:\/[a-z0-9_-]+)*$/i.test(route)) {
      res.writeHead(404).end()
      return
    }
    req.url = '/api/' + route + url.search
    const app = await (instance ??= connect().catch((e) => {
      instance = undefined
      throw e
    }))
    await new Promise<void>((resolve) => {
      res.once('finish', resolve)
      res.once('close', resolve)
      app.server.emit('request', req, res)
    })
  } catch (error) {
    const e = error as { name?: string; code?: string }
    console.error('API unavailable', e.name, e.code)
    if (!res.headersSent)
      res.writeHead(503, { 'content-type': 'application/json', 'cache-control': 'no-store' })
    res.end(JSON.stringify({ message: 'Service unavailable. Please try again shortly.' }))
  }
}
