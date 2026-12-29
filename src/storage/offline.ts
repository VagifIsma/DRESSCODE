import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import { MiB } from '../domain/capacity'
const cacheName = 'dresscode-vision-v1'

const bundle: [[string, number], ...[string, number][]] = [
  ['/models/labels.json', 75541],
  ['/models/u2netp.onnx', 4574861],
  [wasm, 14848852],
  ['/models/clip-vision.onnx', 89117001],
]
export const supported = () =>
  !!(window.isSecureContext && window.caches && navigator.serviceWorker && import.meta.env.PROD)
export async function remaining() {
  const store = await caches.open(cacheName)
  const keys = new Set((await store.keys()).map((r) => r.url))
  return bundle.filter(([url]) => !keys.has(new URL(url, location.href).href))
}
export const downloadSize = (files: (typeof bundle)[number][]) =>
  Math.ceil(files.reduce((n, row) => n + row[1], 0) / MiB)
export const clearModels = () => caches.delete(cacheName)
export async function prepareModels(signal: AbortSignal, progress: (n: number) => void) {
  const pending = await remaining()
  if (!pending.length) return
  const store = await caches.open(cacheName)
  const total = pending.reduce((n, [, size]) => n + size, 0)
  let completed = 0,
    last = 0
  for (const [path, size] of pending) {
    if (signal.aborted) return
    const response = await fetch(path, {
      headers: { 'X-Dresscode-Preload': '1' },
      signal,
      redirect: 'error',
      cache: 'no-store',
    })
    if (!response.ok || !response.body) throw Error('Image recognition is temporarily unavailable.')
    const reader = response.body.getReader()
    let received = 0
    const stream = new ReadableStream({
      async pull(controller) {
        const { value, done } = await reader.read()
        if (done) {
          if (received !== size) throw Error('The file is damaged.')
          controller.close()
          return
        }
        received += value.byteLength
        const percent = Math.floor(((completed + received) * 100) / total)
        if (percent > last) {
          last = percent
          progress(Math.min(99, percent))
        }
        controller.enqueue(value)
      },
      cancel() {
        return reader.cancel()
      },
    })
    const headers = new Headers({
      'Content-Type': response.headers.get('content-type') || 'application/octet-stream',
    })
    await store.put(path, new Response(stream, { headers }))
    completed += size
  }
  if ((await remaining()).length) throw Error('Your browser didn’t save all the files.')
  progress(100)
}
