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
        if (live) warn('Браузер не разрешил сохранить файлы.')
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
        warn('Загрузка прервалась. Проверь соединение и свободное место, затем продолжи.')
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
      <h3>Работа без сети</h3>
      <p className="muted" role="status">
        {ready
          ? 'Гардероб и подбор доступны без интернета. Для обновления прогноза понадобится сеть.'
          : 'Загружаем приложение для работы без сети…'}
      </p>
      {size !== undefined &&
        (size > 0 ? (
          <div className="mt">
            <p>
              Можно заранее загрузить распознавание одежды по фото. Осталось около {size} МБ. Лучше
              использовать Wi-Fi.
            </p>
            {progress !== undefined ? (
              <div className="prepare-progress">
                <progress aria-label="Загрузка моделей" max={100} value={progress} />
                <span>{progress}%</span>
                <button className="text-link" onClick={() => current.current?.abort()}>
                  Остановить <X size={16} />
                </button>
              </div>
            ) : (
              <button className="outline mt full" disabled={!ready} onClick={() => void prepare()}>
                Загрузить распознавание <Download size={18} />
              </button>
            )}
          </div>
        ) : (
          <div className="mt">
            <p className="inline">
              <Check size={19} />
              Распознавание доступно без сети
            </p>
            <button
              className="text-link"
              onClick={() =>
                open({
                  kind: 'confirm',
                  title: 'Удалить файлы распознавания?',
                  text: 'Все вещи, фото и сохранённые образы останутся на месте. Для анализа новых снимков нужно будет заново скачать модели.',
                  button: 'Удалить модели',
                  action: async () => {
                    await clearModels()
                    show(downloadSize(await remaining()))
                  },
                })
              }
            >
              <Trash2 size={18} /> Освободить место
            </button>
          </div>
        ))}
      <ErrorText message={error} />
    </section>
  )
}
