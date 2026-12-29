import { appendFile, readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { z } from 'zod'
import type { DB } from './db'

// The journal is kept apart from ordinary database snapshots. Store only the
// random account ID and removal time. It never contains a login or measurements.
const record = z.object({ id: z.uuid(), at: z.number().int().positive() })
const retention = 35 * 86400000
export function erasurePath(target: string) {
  return (
    process.env.ERASURE_LOG ||
    (!/^postgres(ql)?:\/\//.test(target) && target !== ':memory:' ? target + '.erased.jsonl' : undefined)
  )
}
async function apply(db: DB, id: string, at: number) {
  await db.write(
    'INSERT INTO erased_accounts(id,removed_at) VALUES(?,?) ON CONFLICT(id) DO NOTHING',
    id,
    at,
  )
  await db.write('DELETE FROM accounts WHERE id=?', id)
}
export async function erase(db: DB, id: string, log?: string) {
  const next = record.parse({ id, at: Date.now() })
  if (log) {
    await mkdir(path.dirname(log), { recursive: true, mode: 0o700 })
    await appendFile(log, JSON.stringify(next) + '\n', { mode: 0o600, flush: true })
  }
  await apply(db, next.id, next.at)
}
export async function replayErasures(db: DB, log?: string) {
  const cutoff = Date.now() - retention
  if (log) {
    const text = await readFile(log, 'utf8').catch((e: NodeJS.ErrnoException) => {
      if (e.code === 'ENOENT') return ''
      throw e
    })
    const events = text
      .split('\n')
      .filter(Boolean)
      .map((line) => record.parse(JSON.parse(line)))
    for (const { id, at } of events) await apply(db, id, at)
  }
  // An interrupted deletion resumes even if the server went down between
  // recording an intent and deleting the row with its child sessions.
  await db.write('DELETE FROM accounts WHERE id IN (SELECT id FROM erased_accounts)')
  await db.write('DELETE FROM erased_accounts WHERE removed_at<?', cutoff)
}
