import { create, insertMultiple, search } from '@orama/orama'
import { illustration, library } from '../domain/catalog'
import type { Garment } from '../domain/model'
import vectors from './catalog-vectors.json'
export const templateVector = (item: Garment) => vectors[illustration(item) as keyof typeof vectors]
export type Entry = { item: Garment; vector: number[] }
export async function vectorSearch(entries: Entry[], query: number[], limit = 6) {
  if (!entries.length) return []
  for (const value of [query, ...entries.map((e) => e.vector)])
    if (value.length !== 512 || !value.every(Number.isFinite) || !value.some((x) => x !== 0))
      throw Error('Invalid image vector.')
  const index = create({ schema: { position: 'number', image: 'vector[512]' } as const })
  await insertMultiple(
    index,
    entries.map((e, position) => ({ position, image: e.vector })),
  )
  const result = await search(index, {
    mode: 'vector',
    vector: { property: 'image', value: query },
    similarity: 0,
    limit,
  })
  return result.hits.map((hit) => ({
    item: entries[hit.document.position].item,
    score: Math.min(1, hit.score),
  }))
}
export function catalogMatches(source: Garment, limit = 4) {
  return vectorSearch(
    library.filter((v) => v.id !== source.id).map((item) => ({ item, vector: templateVector(item) })),
    templateVector(source),
    limit,
  )
}
