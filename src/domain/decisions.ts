import { type Vault, type Day, type Wear, type Garment, track, uid } from './model'
import { identity, signature, titleOf, validateSelection } from './stylist'

export const resetSelection = (day: Day): Day => ({
  ...day,
  selected: [],
  rejected: [],
  selectionOrigin: undefined,
})
export function updateItem(v: Vault, item: Garment): Vault {
  const existing = v.items.some((i) => i.id === item.id)
  const next = {
    ...v,
    items: existing ? v.items.map((i) => (i.id === item.id ? item : i)) : [item, ...v.items],
  }
  if (v.day.selected.length && !validateSelection(next, v.day.selected))
    return { ...next, day: resetSelection(v.day) }
  return next
}
export function forget(v: Vault, id: string): Vault {
  return {
    ...v,
    items: v.items.filter((i) => i.id !== id),
    day: { ...resetSelection(v.day), pinned: v.day.pinned.filter((p) => p !== id) },
  }
}
export function bookmark(v: Vault, items: Garment[], title = titleOf(v.day)): Vault {
  const found = v.saved.find((l) => signature(l.items) === identity(items))
  return {
    ...v,
    saved: found
      ? v.saved.filter((l) => l.id !== found.id)
      : [
          { id: uid(), title, items: items.map((i) => i.id), date: v.day.date, at: Date.now() },
          ...v.saved,
        ],
  }
}
export function plan(v: Vault, items: Garment[], elapsed?: number, title = titleOf(v.day)): Vault {
  const ids = items.map((i) => i.id)
  if (!validateSelection(v, ids)) throw new Error('Conditions have changed. Check the outfit.')
  const prev = v.diary.find((w) => w.date === v.day.date)
  if (prev && signature(prev.items) === signature(ids) && prev.status !== 'skipped') return v
  const origin =
    signature(v.day.selected) === signature(ids) ? (v.day.selectionOrigin ?? 'stylist') : 'stylist'
  const entry: Wear = {
    origin,
    id: prev?.id ?? uid(),
    date: v.day.date,
    items: ids,
    title,
    at: Date.now(),
    status: 'planned',
    occasion: v.day.occasion,
    temp: Math.min(v.day.weather.temp, v.day.weather.later),
  }
  return track(
    {
      ...v,
      diary: [...v.diary.filter((w) => w.date !== entry.date), entry],
      day: { ...v.day, selected: ids },
    },
    'intent_saved',
    { elapsed },
  )
}
export function recordWear(v: Vault, id: string, status: Wear['status'], actual?: string[]): Vault {
  const old = v.diary.find((w) => w.id === id)
  if (!old || (old.status === status && signature(old.actual ?? []) === signature(actual ?? [])))
    return v
  const diary = v.diary.map((w) =>
    w.id === id ? { ...w, status, actual, feedback: undefined, feedbackArea: undefined } : w,
  )
  const next = { ...v, diary }
  return status === 'planned'
    ? next
    : track(
        next,
        status === 'worn' ? 'wear_confirmed' : status === 'changed' ? 'wear_edited' : 'wear_skipped',
      )
}

// Undo is conditional, so a late tap cannot bring back a deleted or edited item.
export function changeAvailability(
  item: Garment,
  diff: Partial<Garment>,
  original: Day,
  shown?: Garment[],
) {
  const updated = Date.now()
  let changed: Day | undefined
  const apply = (s: Vault) => {
    const current = s.items.find((i) => i.id === item.id)
    if (!current) return s
    const day = { ...s.day, pinned: s.day.pinned.filter((p) => p !== item.id) }
    const next = updateItem({ ...s, day }, { ...current, ...diff, updated })
    changed = next.day
    return next
  }
  const undo = (s: Vault) => {
    const current = s.items.find((i) => i.id === item.id)
    if (!current || current.updated !== updated) return s
    const next = updateItem(s, { ...current, status: item.status, skip: item.skip, updated: Date.now() })
    if (!changed || s.day !== changed || s.day.date !== original.date) return next
    const day = { ...original, selected: shown?.map((i) => i.id) ?? original.selected }
    const restored = { ...next, day }
    if (day.selected.length && !validateSelection(restored, day.selected)) return next
    return restored
  }
  return { apply, undo }
}

export function mergeAngles(v: Vault, keep: string, remove: string): Vault {
  const primary = v.items.find((i) => i.id === keep)
  const other = v.items.find((i) => i.id === remove)
  if (keep === remove || !primary?.photo || !other?.photo) return v
  const views = [...(primary.views || []), other.photo, ...(other.views || [])]
  if (views.length > 11) return v
  const replace = (ids: string[]) => Array.from(new Set(ids.map((id) => (id === remove ? keep : id))))
  const item = {
    ...primary,
    views,
    pattern: primary.pattern || other.pattern,
    favorite: primary.favorite || other.favorite,
    updated: Date.now(),
  }
  return {
    ...v,
    items: v.items.filter((i) => i.id !== remove).map((i) => (i.id === keep ? item : i)),
    saved: v.saved.map((l) => ({ ...l, items: replace(l.items) })),
    diary: v.diary.map((w) => ({
      ...w,
      items: replace(w.items),
      actual: w.actual && replace(w.actual),
    })),
    day: {
      ...resetSelection(v.day),
      pinned: replace(v.day.pinned),
      omitted: v.day.omitted && replace(v.day.omitted),
      beforeBold: undefined,
    },
  }
}
