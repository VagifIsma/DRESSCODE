import { keys, rollDay, type Profile, type Vault } from '../domain/model'
import { validateSelection } from '../domain/stylist'
import { resetSelection } from '../domain/decisions'

// Store only identifiers and the names of changed fields, never a second
// wardrobe, photograph or old measurement. The baseline lives until the
// corresponding revision is saved, even across an offline restart.
type Changes = { baseline: string[]; edited: string[] }
export interface LocalEdits {
  items: Changes
  saved: Changes
  diary: Changes
  profile: (keyof Profile)[]
  day: boolean
}
function differs(a: unknown, b: unknown) {
  return a !== b && JSON.stringify(a) !== JSON.stringify(b)
}
const byId = (i: { id: string }) => i.id
const byDate = (i: { date: string }) => i.date
function changes<T>(before: T[], after: T[], key: (i: T) => string, previous?: Changes): Changes {
  if (before === after && previous) return previous
  const rows = new Map(before.map((item) => [key(item), item]))
  const edited = new Set(previous?.edited)
  for (const item of after) {
    const id = key(item)
    if (differs(rows.get(id), item)) edited.add(id)
  }
  return { baseline: previous?.baseline ?? [...rows.keys()], edited: [...edited] }
}
export function recordEdits(before: Vault, after: Vault, previous?: LocalEdits): LocalEdits {
  const profile = new Set(previous?.profile)
  if (before.profile !== after.profile)
    for (const field of keys({ ...before.profile, ...after.profile }))
      if (differs(before.profile[field], after.profile[field])) profile.add(field)
  return {
    items: changes(before.items, after.items, byId, previous?.items),
    saved: changes(before.saved, after.saved, byId, previous?.saved),
    diary: changes(before.diary, after.diary, byDate, previous?.diary),
    profile: [...profile],
    day: !!previous?.day || differs(before.day, after.day),
  }
}

function mergeRows<T>(local: T[], remote: T[], key: (i: T) => string, edits: Changes) {
  const old = new Set(edits.baseline)
  const edited = new Set(edits.edited)
  const fromServer = new Map(remote.map((i) => [key(i), i]))
  const result: T[] = []
  for (const item of local) {
    const id = key(item)
    const other = fromServer.get(id)
    fromServer.delete(id)
    // A missing record that was present in the common revision was deleted.
    if (other) result.push(edited.has(id) ? item : other)
    else if (!old.has(id)) result.push(item)
  }
  for (const [id, item] of fromServer) if (!old.has(id)) result.push(item)
  return result
}
export function reconcile(local: Vault, remote: Vault, edits: LocalEdits): Vault {
  const items = mergeRows(local.items, remote.items, byId, edits.items)
  const saved = mergeRows(local.saved, remote.saved, byId, edits.saved)
  const diary = mergeRows(local.diary, remote.diary, byDate, edits.diary)
  const profile = { ...remote.profile }
  for (const field of edits.profile) Object.assign(profile, { [field]: local.profile[field] })
  // Withdrawal on either device wins over pending pilot events.
  if (
    !remote.profile.analytics ||
    !local.profile.analytics ||
    remote.profile.pilot?.code !== local.profile.pilot?.code
  ) {
    profile.analytics = false
    profile.pilot = undefined
  }
  const metrics = profile.analytics
    ? [
        ...new Map(
          [...remote.metrics, ...local.metrics].map((m) => [[m.name, m.when, m.day].join('|'), m]),
        ).values(),
      ]
        .sort((a, b) => a.when - b.when)
        .slice(-2000)
    : []
  const source = edits.day ? local.day : remote.day
  const available = new Set(items.filter((i) => i.status === 'ready').map((i) => i.id))
  const day = { ...source, pinned: source.pinned.filter((id) => available.has(id)) }
  if (day.beforeBold?.some((id) => !available.has(id))) day.beforeBold = undefined
  const next = rollDay({ ...remote, items, saved, diary, day, profile, metrics })
  if (next.day.selected.length && !validateSelection(next, next.day.selected))
    next.day = resetSelection(next.day)
  return next
}
