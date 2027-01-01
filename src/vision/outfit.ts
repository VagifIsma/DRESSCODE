import type { Slot } from '../domain/model'

// ATR classes. Face, hair, arms and legs never become garments.
const definitions: [number, string, Slot, string | undefined, number][] = [
  [1, 'Hat', 'extra', 'cap', 700],
  [3, 'Sunglasses', 'extra', undefined, 240],
  [4, 'Top', 'top', 'tee', 1700],
  [7, 'Dress', 'one', 'wrap', 2500],
  [5, 'Skirt', 'bottom', 'skirt', 1400],
  [6, 'Trousers', 'bottom', 'trousers', 1400],
  [9, 'Shoes', 'shoes', 'sneakers', 480],
  [16, 'Bag', 'extra', 'bag', 1100],
  [17, 'Scarf', 'extra', 'scarf', 850],
  [8, 'Belt', 'extra', undefined, 500],
]
export function outfitParts(labels: Uint8ClampedArray, force = false) {
  if (labels.length !== 512 * 512) return []
  const counts = new Uint32Array(18)
  for (const raw of labels) if (raw < 18) counts[raw === 10 ? 9 : raw]++
  const body = counts[2] + counts[11] + counts[12] + counts[13] + counts[14] + counts[15]
  if (!force && body < 1500) return []
  const parts = definitions
    .filter(([id, , , , min]) => counts[id] >= min)
    .map(([id, name, slot, asset]) => ({ id, name, slot, asset }))
  if (!force && !parts.some((p) => ['top', 'bottom', 'one'].includes(p.slot))) return []
  return parts
}
