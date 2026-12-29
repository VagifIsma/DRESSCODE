import { useState, useRef, useEffect } from 'react'
import { Check, Download, Trash2, X } from 'lucide-react'
import { clearModels, downloadSize, prepareModels, remaining, supported } from '../storage/offline'
import { ErrorText } from './common'
import { useApp } from './controller'

export function Offline() {
  const { open } = useApp()
  const [size, show] = useState<number>()
  const [error, warn] = useState('')
  const [progress, set] = useState<number>()
  const current = useRef<AbortController | undefined>(undefined)
  const [ready, connected] = useState(false)
  useEffect(() => {
    if (!supported()) return
    let live = true
    void navigator.serviceWorker.ready.then(() => {
      if (live) connected(true)
    })
    void remaining()
      .then((files) => {
        if (live) show(downloadSize(files))
      })
      .catch(() => {
        if (live) warn('Your browser blocked file storage.')
      })
    return () => {
      live = false
      current.current?.abort()
      current.current = undefined
    }
  }, [])
  async function prepare() {
    if (current.current) return
    warn('')
    set(0)
    const task = new AbortController()
    current.current = task
    try {
      await prepareModels(task.signal, set)
    } catch {
      if (current.current && !task.signal.aborted)
        warn('Download interrupted. Check your connection and available storage, then resume.')
    } finally {
      if (current.current === task) {
        current.current = undefined
        set(undefined)
        void remaining()
          .then((files) => show(downloadSize(files)))
          .catch(() => {})
      }
    }
  }
  if (!supported()) return null
  return (
    <section className="offline-tools">
      <h3>Offline access</h3>
      <p className="muted" role="status">
        {ready
          ? 'Your wardrobe and outfit suggestions work offline. You’ll need a connection to update the forecast.'
          : 'Downloading the app for offline use…'}
      </p>
      {size !== undefined &&
        (size > 0 ? (
          <div className="mt">
            <p>Download photo recognition for offline use. About {size} MB left. We recommend Wi-Fi.</p>
            {progress !== undefined ? (
              <div className="prepare-progress">
                <progress aria-label="Downloading models" max={100} value={progress} />
                <span>{progress}%</span>
                <button className="text-link" onClick={() => current.current?.abort()}>
                  Stop <X size={16} />
                </button>
              </div>
            ) : (
              <button className="outline mt full" disabled={!ready} onClick={() => void prepare()}>
                Download photo recognition <Download size={18} />
              </button>
            )}
          </div>
        ) : (
          <div className="mt">
            <p className="inline">
              <Check size={19} />
              Photo recognition is available offline
            </p>
            <button
              className="text-link"
              onClick={() =>
                open({
                  kind: 'confirm',
                  title: 'Delete recognition files?',
                  text: 'Your items, photos and saved outfits will stay here. You’ll need to download the models again to analyze new photos.',
                  button: 'Delete models',
                  action: async () => {
                    await clearModels()
                    show(downloadSize(await remaining()))
                  },
                })
              }
            >
              <Trash2 size={18} /> Free up space
            </button>
          </div>
        ))}
      <ErrorText message={error} />
    </section>
  )
}
