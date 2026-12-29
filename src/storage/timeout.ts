/** Older Android System WebViews do not expose AbortSignal.timeout. */
export function timeout(ms: number) {
  if (typeof AbortSignal.timeout === 'function') return AbortSignal.timeout(ms)
  const controller = new AbortController()
  const id = setTimeout(() => controller.abort(), ms)
  controller.signal.addEventListener('abort', () => clearTimeout(id), { once: true })
  return controller.signal
}
