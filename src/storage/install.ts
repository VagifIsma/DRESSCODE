import { native } from './api'
interface InstallEvent extends Event {
  prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }>
}
export let installPrompt: InstallEvent | undefined
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault()
  installPrompt = event as InstallEvent
})
window.addEventListener('appinstalled', () => {
  installPrompt = undefined
})
export function setupInstall() {
  if (native || !import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const show = (worker: ServiceWorker) => {
    const update = () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
        once: true,
      })
      worker.postMessage({ type: 'SKIP_WAITING' })
    }
    window.dispatchEvent(new CustomEvent('dresscode-update', { detail: update }))
  }
  void navigator.serviceWorker
    .register('/sw.js')
    .then((registration) => {
      if (registration.waiting) show(registration.waiting)
      registration.addEventListener('updatefound', () => {
        const w = registration.installing
        w?.addEventListener('statechange', () => {
          if (w.state === 'installed' && navigator.serviceWorker.controller) show(w)
        })
      })
    })
    .catch(() => console.warn('Не удалось включить автономный режим'))
}
