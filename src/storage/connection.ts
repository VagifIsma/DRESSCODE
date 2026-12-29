// Some browser engines update navigator.onLine after an offline reload without
// emitting "online". Recheck the browser flag while offline. No network probe,
// background task or continuous timer is needed while the app is online.
const listeners = new Set<() => void>()
let previous: boolean | undefined
let timer: number | undefined
const events = ['online', 'offline', 'focus', 'pageshow'] as const
export const connected = () => navigator.onLine
function check() {
  const state = connected()
  const changed = previous !== undefined && previous !== state
  previous = state
  if (timer !== undefined) window.clearTimeout(timer)
  timer = !state && !document.hidden && listeners.size ? window.setTimeout(check, 3000) : undefined
  if (changed) for (const fn of [...listeners]) fn()
}
export function watchConnection(fn: () => void) {
  listeners.add(fn)
  if (listeners.size === 1) {
    for (const event of events) window.addEventListener(event, check)
    document.addEventListener('visibilitychange', check)
    check()
  }
  return () => {
    listeners.delete(fn)
    if (listeners.size) return
    for (const event of events) window.removeEventListener(event, check)
    document.removeEventListener('visibilitychange', check)
    if (timer !== undefined) window.clearTimeout(timer)
    timer = undefined
    previous = undefined
  }
}
export const onReconnect = (fn: () => void) =>
  watchConnection(() => {
    if (connected()) fn()
  })
