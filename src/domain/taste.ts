import { byAsset } from './catalog'
import type { Profile, Garment } from './model'

// Explicit styling combinations. Every key is stable across reordering and reloads.
const recipes = [
  ['Городская классика', 'cream navy oxford', 'trousers chinos', 'loafers boots', 'bomber coat blazer'],
  ['Свободный ритм', 'hoodie tee', 'sweats jeans', 'trainers sneakers', '- raincoat puffer'],
  ['Вечер в городе', 'ruby wrap', '-', 'flats boots loafers', 'bag coat blazer'],
  ['Игра фактур', 'tank navy cream', 'skirt trousers', 'flats boots', 'cardigan blazer'],
  ['Выходной', 'stripe tee oxford', 'jeans chinos', 'sneakers boots', 'denim raincoat'],
  ['Лёгкий день', 'tee tank', 'shorts skirt', 'sandals sneakers', '- cap'],
  ['На тренировку', 'tee hoodie', 'shorts sweats', 'trainers', '- raincoat puffer'],
  ['Зимняя прогулка', 'navy hoodie', 'jeans trousers', 'boots', 'puffer coat'],
]
const seen = new Set<string>()
export const collection: { title: string; key: string; pieces: Garment[] }[] = []
for (const [title, ...groups] of recipes) {
  let variants: string[][] = [[]]
  for (const group of groups)
    variants = variants.flatMap((set) => group.split(' ').map((id) => (id === '-' ? set : [...set, id])))
  for (const ids of variants) {
    const key = ids.join('_')
    if (!seen.has(key)) collection.push({ title, key, pieces: ids.map((id) => byAsset[id]) })
    seen.add(key)
  }
}
const known = new Map(collection.map((o) => [o.key, o]))
export function tasteScore(p: Profile) {
  const weights = new Map<string, number>()
  function tags(i: Garment) {
    return [
      i.asset || '',
      i.slot + i.color,
      i.slot + i.fit,
      i.slot + i.formal,
      i.pattern ? 'pattern' : '',
    ]
  }
  const factors = [3, 1.6, 0.8, 1, 0.8]
  for (const vote of (p.taste || []).slice(-40)) {
    for (const i of known.get(vote.key)?.pieces || []) {
      tags(i).forEach((tag, n) => {
        if (tag) weights.set(tag, (weights.get(tag) || 0) * 0.84 + (vote.like ? 1 : -1) * factors[n])
      })
    }
  }
  return (list: Garment[]) =>
    Math.max(
      -6,
      Math.min(
        6,
        list.reduce((sum, i) => sum + tags(i).reduce((s, t) => s + (weights.get(t) || 0), 0), 0) /
          Math.max(1, list.length),
      ),
    )
}
