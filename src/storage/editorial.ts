import { onReconnect } from './connection'
import { useEffect, useState } from 'react'
import { baseEdition, editionSchema } from '../domain/trends'
import { api, native, server } from './api'

function key() {
  return 'dresscode-studio-v1:' + server()
}
function cached() {
  try {
    return editionSchema.parse(JSON.parse(localStorage.getItem(key()) || 'null'))
  } catch {
    return baseEdition
  }
}
export function useEdition(enabled: boolean) {
  const [edition, set] = useState(cached)
  useEffect(() => {
    if (!enabled || import.meta.env.VITE_STATIC_PREVIEW === '1') return
    let stopped = false,
      loading = false,
      last = 0
    const refresh = async (force = false) => {
      if (stopped || loading || document.hidden || !navigator.onLine || (native && !server())) return
      const target = key()
      if (!force && Date.now() - last < 3600000) return
      loading = true
      try {
        const issue = editionSchema.parse(await api<unknown>('edition'))
        if (stopped || key() !== target) return
        last = Date.now()
        set((current) => (current.version === issue.version ? current : issue))
        try {
          localStorage.setItem(target, JSON.stringify(issue))
        } catch {
          /* The in-memory edition remains usable. */
        }
      } catch {
        /* An expired rule never applies, including offline. */
      } finally {
        loading = false
      }
    }
    const check = () => void refresh()
    const changed = () => {
      set(cached())
      void refresh(true)
    }
    check()
    const timer = setInterval(check, 3600000)
    const stopWatching = onReconnect(check)
    document.addEventListener('visibilitychange', check)
    window.addEventListener('dresscode-server', changed)
    return () => {
      stopped = true
      clearInterval(timer)
      stopWatching()
      document.removeEventListener('visibilitychange', check)
      window.removeEventListener('dresscode-server', changed)
    }
  }, [enabled])
  return edition
}
