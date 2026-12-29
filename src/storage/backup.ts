import { localDate, vaultSchema, type Vault } from '../domain/model'
import { forDisk } from './local'
import { BACKUP_LIMIT } from '../domain/capacity'
import { native } from './api'
export async function download(text: string, name: string, mime = 'application/json') {
  if (native) {
    const [{ Filesystem, Directory, Encoding }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'),
      import('@capacitor/share'),
    ])
    const result = await Filesystem.writeFile({
      directory: Directory.Cache,
      path: name,
      data: text,
      encoding: Encoding.UTF8,
    })
    try {
      await Share.share({ files: [result.uri], dialogTitle: 'Save backup' })
    } finally {
      await Filesystem.deleteFile({ directory: Directory.Cache, path: name }).catch(() => {})
    }
    return
  }
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export const exportVault = (v: Vault) =>
  download(JSON.stringify(forDisk(v)), 'dresscode-' + localDate() + '.json')
export async function readBackup(file: File, password = '') {
  if (file.size > BACKUP_LIMIT * 1.35) throw Error('The backup is too large.')
  let encrypted = false
  try {
    let raw = JSON.parse(await file.text())
    encrypted = raw?.format === 'dresscode-protected-1'
    if (encrypted) raw = await (await import('./protected')).decrypt(raw.body, password)
    else if (file.size > BACKUP_LIMIT) throw Error()
    const v = vaultSchema.parse(raw)
    if (v.items.length !== new Set(v.items.map((i) => i.id)).size) throw Error()
    return v
  } catch {
    if (encrypted)
      throw Error('Check the password in Encrypted backup and choose the protected file again.')
    throw Error('Couldn’t read this backup. Choose a JSON file exported from DRESSCODE.')
  }
}
