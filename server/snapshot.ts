import { backup, DatabaseSync } from 'node:sqlite'
import { access, appendFile, chmod, link, mkdir, mkdtemp, rm } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { openDb, type DB } from './db'
import { replayErasures } from './erasure'

type Options = { source: string; destination: string; journal: string; restore: boolean }

async function count(db: DB) {
  const [row] = await db.read<{ count: number }>('SELECT count(*) AS count FROM accounts')
  return row.count
}

// Work on a private copy with a consistent view of SQLite's WAL. The output
// name appears only after checks have passed. Never overwrite an existing file.
export async function snapshot({ source, destination, journal, restore }: Options) {
  if ([source, destination].some((s) => !s || /^postgres(ql)?:\/\//.test(s) || s === ':memory:'))
    throw Error('Нужна файловая база SQLite. Для PostgreSQL используй pg_dump.')
  if (!journal || new Set([source, destination, journal].map((s) => resolve(s))).size !== 3)
    throw Error('Укажи отдельные пути к исходнику, результату и журналу удалений.')
  await access(source)
  if (restore) {
    await access(journal).catch(() => {
      throw Error('Не найден действующий журнал удалений. Проверь ERASURE_LOG.')
    })
  }
  await mkdir(dirname(destination), { recursive: true, mode: 0o700 })
  const dir = await mkdtemp(join(dirname(destination), '.dresscode-copy-'))
  const tmp = join(dir, 'copy.sqlite')
  try {
    const original = new DatabaseSync(source, { readOnly: true })
    try {
      original.prepare('SELECT id, revision, vault FROM accounts LIMIT 0').all()
      original.prepare('SELECT owner FROM sessions LIMIT 0').all()
      const isCopy = !!original
        .prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='dresscode_snapshot'")
        .get()
      if (isCopy !== restore)
        throw Error(
          restore
            ? 'Укажи снимок DRESSCODE, созданный командой save.'
            : 'Выбрана резервная копия вместо рабочей базы.',
        )
      await backup(original, tmp)
    } finally {
      original.close()
    }
    await chmod(tmp, 0o600)
    if (!restore) {
      await mkdir(dirname(journal), { recursive: true, mode: 0o700 })
      await appendFile(journal, '', { mode: 0o600, flush: true })
    }
    const db = await openDb(tmp)
    let report
    try {
      const before = await count(db)
      // A restored database starts without sessions, even for existing accounts.
      await db.write('DELETE FROM sessions')
      await replayErasures(db, journal)
      const after = await count(db)
      let created = Date.now()
      if (restore) {
        const [metadata] = await db.read<{ created: number }>(
          'SELECT created FROM dresscode_snapshot WHERE version=1',
        )
        if (!metadata || !Number.isSafeInteger(metadata.created))
          throw Error('Неизвестная версия копии.')
        created = metadata.created
        await db.write('DROP TABLE dresscode_snapshot')
      } else {
        await db.write('CREATE TABLE dresscode_snapshot (version INTEGER, created INTEGER)')
        await db.write('INSERT INTO dresscode_snapshot VALUES (1,?)', created)
      }
      await db.write('VACUUM')
      const [check] = await db.read<{ quick_check: string }>('PRAGMA quick_check')
      const references = await db.read('PRAGMA foreign_key_check')
      if (check.quick_check !== 'ok' || references.length)
        throw Error('Проверка целостности не пройдена.')
      report = { created, accounts: after, removed: before - after, sessions: 0 }
    } finally {
      await db.close()
    }
    await link(tmp, destination)
    return report
  } finally {
    await rm(dir, { force: true, recursive: true })
  }
}
