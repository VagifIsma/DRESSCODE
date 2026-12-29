import { type Garment, type Day, type Vault } from './model'
import { blockedBy, validParts, validateSelection, recommend, identity, signature } from './stylist'
import type { Edition } from './trends'
import { resetSelection } from './decisions'

export function togglePiece(selected: Garment[], item: Garment) {
  if (selected.some((g) => g.id === item.id)) return selected.filter((g) => g.id !== item.id)
  const separate = (g: Garment) => g.slot === 'top' || g.slot === 'bottom'
  const preserved = selected.filter(
    (g) =>
      g.slot !== item.slot &&
      !(g.slot === 'one' && separate(item)) &&
      !(separate(g) && item.slot === 'one'),
  )
  return [...preserved, item]
}
export function completeLook(selected: Garment[], day: Day) {
  return validParts(selected, { ...day, outside: 'short' })
}
export function assist(v: Vault, selected: Garment[], edition?: Edition) {
  const ids = selected.map((g) => g.id)
  const complete = completeLook(selected, v.day)
  const suited = validateSelection(v, ids)
  const saved = v.saved.some((o) => signature(o.items) === identity(selected))
  const blocked = selected.find((g) => blockedBy(g, v.day, v.profile))
  const issue = blocked ? '“' + blocked.name + '” — ' + blockedBy(blocked, v.day, v.profile) + '.' : ''
  if (complete && suited) return { complete, suited, saved, issue }
  if (issue) return { complete, suited, saved, issue }
  const pinned = [...new Set([...v.day.pinned, ...ids])]
  const result = recommend({ ...v, day: { ...resetSelection(v.day), pinned } }, edition)
  const next = result.looks[0]?.pieces
  return { complete, suited, saved, issue: result.gap || '', next }
}
