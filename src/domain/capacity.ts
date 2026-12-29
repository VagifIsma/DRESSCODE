import type { Vault } from './model'

export const MiB = 1024 ** 2
// Leave space for request metadata, and keep every local export importable.
export const SYNC_LIMIT = 35 * MiB - 1024
export const BACKUP_LIMIT = 50 * MiB

export function vaultBytes(v: Vault) {
  let photos = 0
  const items = v.items.map((i) => {
    if (!i.photo) return i
    photos += i.photo.length + (i.views?.reduce((n, s) => n + s.length, 0) || 0)
    return { ...i, photo: '', views: i.views?.map(() => '') }
  })
  return photos + new TextEncoder().encode(JSON.stringify({ ...v, items })).length
}

export function capacityError(v: Vault, account: boolean, previous?: Vault) {
  if (v.items.length > 1500)
    return 'Your wardrobe holds up to 1,500 items. Remove some items or add fewer at once.'
  if (v.saved.length > 3000) return 'You have reached 3,000 saved outfits. Remove one to save another.'
  if (v.diary.length > 20000) return 'Your diary has 20,000 entries. Free up space to add more.'
  const max = account ? SYNC_LIMIT : BACKUP_LIMIT
  // Fast path for small wardrobes. Image data is ASCII. The upper bound
  // includes worst-case UTF-8 and JSON escaping of each text field.
  const upper =
    v.items.reduce(
      (n, i) => n + (i.photo?.length ?? 0) + (i.views?.reduce((m, u) => m + u.length, 0) ?? 0) + 3200,
      0,
    ) +
    (v.saved.length + v.diary.length) * 3100 +
    v.metrics.length * 200 +
    256000
  if (upper < max) return ''
  const size = vaultBytes(v)
  if (size <= max || (previous && size < vaultBytes(previous))) return ''
  return account
    ? 'Sync supports up to 35 MB. Make a backup or remove some photos.'
    : 'Your wardrobe would exceed the 50 MB backup limit. Back up your wardrobe and free up space.'
}
