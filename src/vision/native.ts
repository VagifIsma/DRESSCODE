import { Capacitor } from '@capacitor/core'
import type { RestoredListenerEvent } from '@capacitor/app'
import type { MediaResult } from '@capacitor/camera'

const key = 'dresscode-camera-pending'
const max = 12
async function openFiles(files: MediaResult[]) {
  return Promise.all(
    files.slice(0, max).map(async (file) => {
      const url = file.webPath ?? (file.uri && Capacitor.convertFileSrc(file.uri))
      if (
        !url ||
        (!url.startsWith('blob:') && !url.startsWith(location.protocol + '//' + location.host + '/'))
      )
        throw Error('Couldn’t open the photo.')
      const response = await fetch(url)
      if (!response.ok) throw Error('This photo is unavailable.')
      const blob = await response.blob()
      // Only remove the Camera plugin's own disposable copy, never a gallery URI.
      const temporary = file.uri?.match(
        /^\/?data\/user\/\d+\/studio\.dresscode\.wardrobe\/cache\/(IMG_[a-zA-Z0-9_-]+\.(?:jpeg|jpg|png|webp))$/i,
      )
      if (temporary) {
        const { Filesystem, Directory } = await import('@capacitor/filesystem')
        await Filesystem.deleteFile({ directory: Directory.Cache, path: temporary[1] }).catch(() => {})
      }
      return blob
    }),
  )
}
export async function nativePhoto(camera: boolean, owner: string, compare: boolean) {
  const { Camera } = await import('@capacitor/camera')
  const settings = { quality: 90, targetWidth: 1600, targetHeight: 1600, saveToGallery: false }
  localStorage.setItem(key, JSON.stringify({ owner, compare, at: Date.now() }))
  try {
    const files = camera
      ? [await Camera.takePhoto(settings)]
      : (
          await Camera.chooseFromGallery({
            ...settings,
            allowMultipleSelection: !compare,
            limit: compare ? 1 : max,
          })
        ).results
    return await openFiles(files)
  } finally {
    localStorage.removeItem(key)
  }
}
export async function restoredCapture(event: RestoredListenerEvent, owner: string) {
  if (event.pluginId !== 'Camera' || !['takePhoto', 'chooseFromGallery'].includes(event.methodName))
    return
  const pending = localStorage.getItem(key)
  localStorage.removeItem(key)
  if (!event.success || !event.data || !pending) return
  const info = JSON.parse(pending)
  if (info.owner !== owner || !(Date.now() - Number(info.at) < 3600000)) return
  const input = event.methodName === 'takePhoto' ? [event.data] : event.data.results
  if (!Array.isArray(input) || !input.length) return
  return { compare: !!info.compare, files: await openFiles(input) }
}
