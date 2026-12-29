import { mkdir, readFile, rename, writeFile, rm } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { baseEdition, editionSchema, type Edition } from '../src/domain/trends'

export const editionRoot = () => process.env.EDITION_DIR || '.local/editions'

export async function readEdition(filename: string): Promise<Edition> {
  const source = await readFile(filename, { encoding: 'utf8' })
  if (Buffer.byteLength(source) > 128 * 1024) throw Error('Выпуск превышает 128 КБ.')
  return editionSchema.parse(JSON.parse(source))
}

export async function currentEdition(dir = editionRoot()) {
  try {
    return await readEdition(path.join(dir, 'current.json'))
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return baseEdition
    throw e
  }
}

async function activate(dir: string, edition: Edition) {
  const temp = path.join(dir, randomUUID() + '.tmp')
  await mkdir(dir, { recursive: true })
  try {
    await writeFile(temp, JSON.stringify(edition), { flag: 'wx', mode: 0o600 })
    await rename(temp, path.join(dir, 'current.json'))
  } finally {
    await rm(temp, { force: true })
  }
  return edition
}

// Operators cannot rewrite a previously approved edition. Activating an old
// file only replaces the pointer to the current edition, atomically.
export async function publishEdition(dir: string, description: unknown) {
  const edition = editionSchema.parse(description)
  if (edition.version === baseEdition.version || edition.version === 'current')
    throw Error('Используй новый идентификатор выпуска.')
  const json = JSON.stringify(edition)
  if (Buffer.byteLength(json) > 128 * 1024) throw Error('Выпуск превышает 128 КБ.')
  await mkdir(dir, { recursive: true })
  await writeFile(path.join(dir, edition.version + '.json'), json, { flag: 'wx', mode: 0o600 })
  return activate(dir, edition)
}
export async function reissue(dir: string, version: string) {
  if (!/^[a-z0-9_-]{1,64}$/.test(version) || version === 'current') throw Error('Неизвестный выпуск.')
  if (version === baseEdition.version) return activate(dir, baseEdition)
  const edition = await readEdition(path.join(dir, version + '.json'))
  if (edition.version !== version) throw Error('Номер выпуска не совпал.')
  return activate(dir, edition)
}
