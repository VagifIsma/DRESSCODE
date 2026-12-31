import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import { imageSize } from 'image-size'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { seal, unseal, storageKey } from './protection'
import { visible } from './circle'
import { audience } from './network'
import { RequestError } from './auth'
import type { DB } from './db'
import { notifyDevice } from './push'

const tag = z.string().trim().max(45).default('')
const caption = z.object({ style: tag, brand: tag, country: tag, city: tag })
const upload = caption.extend({
  consent: z.literal(true),
  kind: z.enum(['story', 'look', 'direct']),
  alias: z.uuid().optional(),
  photo: z
    .string()
    .max(320000)
    .regex(/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/),
})
const day = 86400000
type Row = {
  id: string
  alias: string
  owner: string
  kind: string
  created: number
  tags: string
  bio: string | null
}
export async function moments(
  app: FastifyInstance,
  db: DB,
  identify: (r: FastifyRequest) => Promise<{ id: string }>,
  peer: (id: string, alias: string) => Promise<string>,
) {
  await db.write(
    'CREATE TABLE IF NOT EXISTS moments(id TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,target TEXT REFERENCES accounts(id) ON DELETE CASCADE,kind TEXT NOT NULL,created BIGINT NOT NULL,tags TEXT NOT NULL,photo TEXT NOT NULL)',
  )
  await db.write('CREATE INDEX IF NOT EXISTS moments_time ON moments(kind,created)')
  const key = storageKey()
  const limit = { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }
  const expire = () =>
    db.write("DELETE FROM moments WHERE kind='story' AND created<=?", Date.now() - day)
  app.post(
    '/api/moments',
    { bodyLimit: 340000, config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req) => {
      const { id } = await identify(req),
        body = upload.parse(req.body)
      const target = body.kind === 'direct' ? await peer(id, z.uuid().parse(body.alias)) : null
      try {
        const info = imageSize(Buffer.from(body.photo.split(',')[1], 'base64'))
        if (
          info.type !== 'jpg' ||
          !info.width ||
          !info.height ||
          info.width > 1280 ||
          info.height > 1280
        )
          throw Error()
      } catch {
        throw new RequestError(400, 'Choose a valid JPEG photo.')
      }
      await expire()
      await db.write(
        'INSERT INTO style_authors(owner,alias) VALUES(?,?) ON CONFLICT DO NOTHING',
        id,
        randomUUID(),
      )
      const photoId = randomUUID()
      const saved = await db.write(
        'INSERT INTO moments(id,owner,target,kind,created,tags,photo) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM moments WHERE owner=?)<80',
        photoId,
        id,
        target,
        body.kind,
        Date.now(),
        JSON.stringify(caption.parse(body)),
        seal(photoId, body.photo, key),
        id,
      )
      if (!saved) throw new RequestError(409, 'Remove a photo before adding another.')
      if (target) await notifyDevice(db, target)
      return { id: photoId }
    },
  )
  app.delete('/api/moments/:id', limit, async (req) => {
    const { id } = await identify(req)
    await db.write(
      'DELETE FROM moments WHERE id=? AND owner=?',
      z.object({ id: z.uuid() }).parse(req.params).id,
      id,
    )
    return { ok: true }
  })
  const access = async (id: string, alias?: string) => {
    if (alias) {
      const other = await peer(id, alias)
      return {
        where: "m.kind='direct' AND ((m.owner=? AND m.target=?) OR (m.owner=? AND m.target=?))",
        args: [id, other, other, id],
      }
    }
    return {
      where: `m.target IS NULL AND (m.kind='look' OR (m.kind='story' AND m.created>?)) AND ${visible('me.id', 'm.owner')} AND ${audience('me.id', 'm.owner')}`,
      args: [Date.now() - day],
    }
  }
  const from =
    ' FROM moments m JOIN accounts me ON me.id=? JOIN style_authors a ON a.owner=m.owner LEFT JOIN style_profiles p ON p.owner=m.owner WHERE '
  app.get('/api/moments', limit, async (req) => {
    const { id } = await identify(req)
    const { direct, author, q } = z
      .object({
        direct: z.uuid().optional(),
        author: z.uuid().optional(),
        q: z.string().trim().max(48).default(''),
      })
      .parse(req.query)
    const { where, args } = await access(id, direct)
    const filter = '%' + q.toLowerCase().replace(/[!%_]/g, '!$&') + '%'
    const rows = await db.read<Row>(
      `SELECT m.id,m.kind,m.owner,m.created,m.tags,a.alias,CASE WHEN p.listed=1 THEN p.bio ELSE NULL END AS bio ${from} ${where} AND (LOWER(m.tags) LIKE ? ESCAPE '!' OR LOWER(a.alias) LIKE ? ESCAPE '!' OR (p.listed=1 AND LOWER(p.bio) LIKE ? ESCAPE '!')) ${author ? 'AND a.alias=?' : ''} ORDER BY m.created DESC LIMIT 80`,
      id,
      ...args,
      filter,
      filter,
      filter,
      ...(author ? [author] : []),
    )
    return rows.map((r) => ({
      id: r.id,
      alias: r.alias,
      mine: r.owner === id,
      kind: r.kind,
      created: Number(r.created),
      bio: r.bio,
      tags: JSON.parse(r.tags),
    }))
  })
  app.get('/api/moments/:id', limit, async (req) => {
    const { id } = await identify(req)
    const photo = z.object({ id: z.uuid() }).parse(req.params).id
    const { where, args } = await access(
      id,
      z.object({ direct: z.uuid().optional() }).parse(req.query).direct,
    )
    const [row] = await db.read<{ photo: string }>(
      'SELECT m.photo' + from + where + ' AND m.id=?',
      id,
      ...args,
      photo,
    )
    if (!row) throw new RequestError(404, 'Photo unavailable.')
    return { photo: unseal(photo, row.photo, key) }
  })
  app.get('/api/stylist/:alias', limit, async (req) => {
    const { id } = await identify(req)
    const alias = z.object({ alias: z.uuid() }).parse(req.params).alias
    const [r] = await db.read<{ bio: string | null; followers: number; looks: number }>(
      `SELECT CASE WHEN p.listed=1 THEN p.bio ELSE NULL END AS bio,(SELECT COUNT(*) FROM style_follows f WHERE f.target=a.owner) AS followers,(SELECT COUNT(*) FROM style_posts s WHERE s.author=a.owner) AS looks FROM style_authors a JOIN accounts me ON me.id=? LEFT JOIN style_profiles p ON p.owner=a.owner WHERE a.alias=? AND ${visible('me.id', 'a.owner')} AND ${audience('me.id', 'a.owner')}`,
      id,
      alias,
    )
    if (!r) throw new RequestError(404, 'Profile unavailable.')
    return { ...r, alias }
  })
}
