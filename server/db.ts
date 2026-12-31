import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { Pool } from 'pg'

const schema = [
  `CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
    vault TEXT NOT NULL, revision INTEGER NOT NULL DEFAULT 1, updated BIGINT NOT NULL
 )`,
  'CREATE TABLE IF NOT EXISTS vault_parts(owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,idx INTEGER NOT NULL,transfer TEXT NOT NULL,part TEXT NOT NULL,expires BIGINT NOT NULL,PRIMARY KEY(owner,idx))',
  'CREATE TABLE IF NOT EXISTS cloud_objects(id TEXT PRIMARY KEY,owner TEXT REFERENCES accounts(id) ON DELETE SET NULL,parts INTEGER NOT NULL,expires BIGINT NOT NULL)',
  'CREATE TABLE IF NOT EXISTS verified_email(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,address_hash TEXT NOT NULL UNIQUE,subject TEXT NOT NULL UNIQUE)',
  'CREATE TABLE IF NOT EXISTS google_accounts(owner TEXT PRIMARY KEY REFERENCES accounts(id) ON DELETE CASCADE,subject TEXT NOT NULL UNIQUE)',
  'CREATE TABLE IF NOT EXISTS google_nonces(nonce TEXT PRIMARY KEY,expires BIGINT NOT NULL)',
  `CREATE TABLE IF NOT EXISTS sessions (
   digest TEXT PRIMARY KEY, owner TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
   expires BIGINT NOT NULL
 )`,
  'CREATE TABLE IF NOT EXISTS erased_accounts (id TEXT PRIMARY KEY, removed_at BIGINT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS session_expiry ON sessions(expires)',
  'CREATE INDEX IF NOT EXISTS session_owner ON sessions(owner)',
]
type Value = string | number | null
type Statement = [string, ...Value[]]
export type DB = {
  // Commit the other statements only when the first, conditional write succeeds.
  conditional(first: Statement, ...rest: Statement[]): Promise<boolean>
  read<T>(query: string, ...values: Value[]): Promise<T[]>
  write(query: string, ...values: Value[]): Promise<number>
  close(): Promise<void>
}
export async function openDb(target: string): Promise<DB> {
  let db: DB
  if (/^postgres(ql)?:\/\//.test(target)) {
    const managed = process.env.DRESSCODE_MANAGED === '1'
    const ca = process.env.DRESSCODE_PG_CA
    const connection = new URL(target)
    if (ca) {
      for (const option of ['sslmode', 'ssl', 'sslcert', 'sslkey', 'sslrootcert'])
        connection.searchParams.delete(option)
    }
    const pool = new Pool({
      connectionString: ca ? connection.href : target,
      ...(ca ? { ssl: { ca: ca.trim(), rejectUnauthorized: true } } : {}),
      max: managed ? 3 : 8,
      connectionTimeoutMillis: 9000,
    })
    if (managed) {
      try {
        await pool.query('CREATE SCHEMA IF NOT EXISTS dresscode')
        await pool.query('REVOKE ALL ON SCHEMA dresscode FROM PUBLIC')
      } catch (e) {
        await pool.end()
        throw e
      }
    }
    const sql = (query: string) => {
      let i = 0
      return query.replace(/\?/g, () => '$' + ++i)
    }
    // Pin the private schema for each transaction, including pooled connections.
    const query = async (q: string, values: Value[]) => {
      if (!managed) return pool.query(sql(q), values)
      const client = await pool.connect()
      try {
        await client.query('BEGIN')
        await client.query('SET LOCAL search_path TO dresscode')
        const result = await client.query(sql(q), values)
        await client.query('COMMIT')
        return result
      } catch (e) {
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
    }
    db = {
      async read<T>(q: string, ...values: Value[]) {
        return (await query(q, values)).rows as T[]
      },
      async write(q, ...values) {
        return (await query(q, values)).rowCount ?? 0
      },
      async conditional([q, ...params], ...rest) {
        const client = await pool.connect()
        try {
          await client.query('BEGIN')
          if (managed) await client.query('SET LOCAL search_path TO dresscode')
          const ok = !!(await client.query(sql(q), params)).rowCount
          if (ok) for (const [next, ...args] of rest) await client.query(sql(next), args)
          await client.query(ok ? 'COMMIT' : 'ROLLBACK')
          return ok
        } catch (e) {
          await client.query('ROLLBACK')
          throw e
        } finally {
          client.release()
        }
      },
      async close() {
        await pool.end()
      },
    }
  } else {
    if (target !== ':memory:') mkdirSync(path.dirname(target), { recursive: true, mode: 0o700 })
    const local = new DatabaseSync(target)
    local.exec(
      'PRAGMA journal_mode=WAL;PRAGMA foreign_keys=ON;PRAGMA busy_timeout=3000;PRAGMA secure_delete=ON;',
    )
    db = {
      async read<T>(q: string, ...values: Value[]) {
        return local.prepare(q).all(...values) as T[]
      },
      async write(q, ...values) {
        return Number(local.prepare(q).run(...values).changes)
      },
      async conditional([q, ...params], ...rest) {
        local.exec('BEGIN IMMEDIATE')
        try {
          const ok = !!local.prepare(q).run(...params).changes
          if (ok) for (const [next, ...args] of rest) local.prepare(next).run(...args)
          local.exec(ok ? 'COMMIT' : 'ROLLBACK')
          return ok
        } catch (e) {
          local.exec('ROLLBACK')
          throw e
        }
      },
      async close() {
        local.close()
      },
    }
  }
  for (const query of schema) await db.write(query)
  return db
}
export type Account = { id: string; login: string; vault: string; revision: number; updated: number }
export type Credentials = { id: string; login: string; password_hash: string }
