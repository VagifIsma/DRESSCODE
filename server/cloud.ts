import { randomUUID, createHash } from 'node:crypto'
import { z } from 'zod'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { seal, unseal, storageKey } from './protection'
import { RequestError } from './auth'
import type { DB } from './db'

const bucket = 'dresscode-private-v1'
const endpoint = process.env.SUPABASE_URL?.replace(/\/$/, '')
const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
const enabled = !!(secret && endpoint?.startsWith('https://') && storageKey())
const pointer = z.object({
  cloud: z.uuid(),
  parts: z.int().min(1).max(60),
  digest: z.string(),
  locked: z.boolean(),
})
const bad = () => new RequestError(503, 'Private storage unavailable. Your local copy is unchanged.')
async function storage(path: string, method = 'GET', body?: string) {
  if (!enabled || !secret) throw bad()
  const result = await fetch(endpoint + '/storage/v1/' + path, {
    method,
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: {
      apikey: secret,
      ...(secret.startsWith('ey') ? { Authorization: 'Bearer ' + secret } : {}),
      'Content-Type':
        path.startsWith('object/') && method === 'POST'
          ? 'application/octet-stream'
          : 'application/json',
    },
  })
  return result
}
async function ensure() {
  const check = () => storage('bucket/' + bucket)
  let r = await check()
  if (!r.ok) {
    await storage('bucket', 'POST', JSON.stringify({ id: bucket, name: bucket, public: false }))
    r = await check()
  }
  if (!r.ok || (await r.json()).public !== false) throw bad()
}
function paths(id: string, count: number) {
  return Array.from({ length: count }, (_, i) => id + '/' + i)
}
export async function collect(db: DB) {
  if (!enabled) return
  const rows = await db.read<{ id: string; parts: number }>(
    'SELECT id,parts FROM cloud_objects WHERE owner IS NULL AND expires<? LIMIT 10',
    Date.now(),
  )
  for (const row of rows) {
    const res = await storage(
      'object/' + bucket,
      'DELETE',
      JSON.stringify({ prefixes: paths(row.id, row.parts) }),
    )
    if (!res.ok) throw bad()
    await db.write('DELETE FROM cloud_objects WHERE id=? AND owner IS NULL', row.id)
  }
}
export function cloudRoutes(
  app: FastifyInstance,
  db: DB,
  identify: (req: FastifyRequest) => Promise<{ id: string; revision: number }>,
) {
  const key = storageKey()
  const limits = { bodyLimit: 3900000, config: { rateLimit: { max: 100, timeWindow: '1 minute' } } }
  app.post('/api/parts', limits, async (req) => {
    const user = await identify(req)
    const { revision, transfer, idx, value } = z
      .object({
        revision: z.int(),
        transfer: z.uuid(),
        idx: z.int().min(0).max(59),
        value: z.string().min(1).max(1000000),
      })
      .parse(req.body)
    if (user.revision !== revision) throw new RequestError(409, 'Another device has a newer version.')
    await db.write('DELETE FROM vault_parts WHERE expires<?', Date.now())
    await db.write(
      'INSERT INTO vault_parts(owner,idx,transfer,part,expires) VALUES(?,?,?,?,?) ON CONFLICT(owner,idx) DO UPDATE SET transfer=excluded.transfer,part=excluded.part,expires=excluded.expires',
      user.id,
      idx,
      transfer,
      seal(user.id + transfer + idx, JSON.stringify(value), key),
      Date.now() + 900000,
    )
    return { ok: true }
  })
  app.get('/api/parts/:cloud/:idx', limits, async (req) => {
    const user = await identify(req)
    const { cloud, idx } = z
      .object({ cloud: z.uuid(), idx: z.coerce.number().int().nonnegative() })
      .parse(req.params)
    const [row] = await db.read<{ parts: number }>(
      'SELECT parts FROM cloud_objects WHERE owner=? AND id=?',
      user.id,
      cloud,
    )
    if (!row || idx >= row.parts) throw new RequestError(409, 'Reload the current version.')
    const path = cloud + '/' + idx
    const result = await storage('object/authenticated/' + bucket + '/' + path)
    if (!result.ok) throw bad()
    const raw = await result.text()
    if (!raw.startsWith('dc1.')) throw bad()
    return { value: JSON.parse(unseal(user.id + path, raw, key)) }
  })
  async function assemble(owner: string, body: unknown) {
    const parsed = z
      .object({ transfer: z.uuid(), parts: z.int().min(1).max(60), revision: z.int() })
      .safeParse(body)
    if (!parsed.success) return body
    const { transfer, parts, revision } = parsed.data
    const rows = await db.read<{ part: string; idx: number }>(
      'SELECT idx,part FROM vault_parts WHERE owner=? AND transfer=? AND expires>? ORDER BY idx',
      owner,
      transfer,
      Date.now(),
    )
    if (rows.length !== parts || rows.some((r, i) => r.idx !== i))
      throw new RequestError(409, 'Incomplete upload. Please retry.')
    const data = rows
      .map(({ part, idx }) => JSON.parse(unseal(owner + transfer + idx, part, key)))
      .join('')
    await db.write('DELETE FROM vault_parts WHERE owner=? AND transfer=?', owner, transfer)
    if (Buffer.byteLength(data) > 50 * 1024 ** 2) throw new RequestError(413, 'Sync limit exceeded.')
    try {
      return { revision, vault: JSON.parse(data) }
    } catch {
      throw new RequestError(400, 'Invalid upload.')
    }
  }
  async function save(owner: string, revision: number, encoded: string, locked: boolean) {
    const [prior] = await db.read<{ vault: string; revision: number }>(
      'SELECT vault,revision FROM accounts WHERE id=?',
      owner,
    )
    const conflict = new RequestError(409, 'Another device has a newer version.')
    if (!prior) throw conflict
    const previous = unseal(owner, prior.vault, key)
    const ref = pointer.safeParse(JSON.parse(previous)).data
    const digest = createHash('sha256').update(encoded).digest('hex')
    if (prior.revision !== revision) {
      if (prior.revision === revision + 1 && (previous === encoded || ref?.digest === digest)) return
      throw conflict
    }
    if (ref?.locked && !locked)
      throw new RequestError(409, 'Unlock and sync the encrypted version first.')
    const useCloud = enabled && (locked || encoded.includes('data:image/') || encoded.length > 1000000)
    if (
      !useCloud &&
      process.env.DRESSCODE_MANAGED === '1' &&
      (locked || encoded.includes('data:image/') || encoded.length > 1000000)
    )
      throw bad()
    const cloud = randomUUID()
    const parts = Math.ceil(encoded.length / 1000000)
    if (useCloud) {
      await ensure()
      await db.write(
        'INSERT INTO cloud_objects(id,parts,expires) VALUES(?,?,?)',
        cloud,
        parts,
        Date.now() + 3600000,
      )
      const list = paths(cloud, parts)
      for (let i = 0; i < parts; i += 4)
        await Promise.all(
          list.slice(i, i + 4).map(async (path, j) => {
            const start = (i + j) * 1000000
            const r = await storage(
              'object/' + bucket + '/' + path,
              'POST',
              seal(owner + path, JSON.stringify(encoded.slice(start, start + 1000000)), key),
            )
            if (!r.ok) throw bad()
          }),
        )
    }
    const record = useCloud ? JSON.stringify({ cloud, parts, digest, locked }) : encoded
    const ok = await db.conditional(
      [
        'UPDATE accounts SET vault=?,revision=revision+1,updated=? WHERE id=? AND revision=?',
        seal(owner, record, key),
        Date.now(),
        owner,
        revision,
      ],
      ['UPDATE cloud_objects SET owner=NULL,expires=0 WHERE owner=?', owner],
      ['UPDATE cloud_objects SET owner=?,expires=0 WHERE id=?', owner, cloud],
    )
    await collect(db).catch(() => undefined)
    if (!ok) throw conflict
  }
  return { assemble, save }
}
