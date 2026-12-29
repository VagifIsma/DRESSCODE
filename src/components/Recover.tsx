import { Component, useRef, useState, type ReactNode } from 'react'
import { Download, RefreshCw } from 'lucide-react'
import { loadCache, emptyCache, recoverShelf, StaleTab, type Cache } from '../storage/local'
import { exportVault, readBackup } from '../storage/backup'
import { api, ApiError, fetchRemote, remoteCache, type Remote } from '../storage/api'
import { itemCount, uid } from '../domain/model'

type Recovery = { failed: boolean; problem: string }
export class Recover extends Component<{ children: ReactNode }, Recovery> {
  state: Recovery = { failed: false, problem: '' }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  async copy() {
    try {
      const entry = await loadCache()
      await exportVault(entry.vault)
    } catch {
      this.setState({ problem: 'Не удалось получить копию. Не очищай данные приложения.' })
    }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="shell">
        <div className="masthead">
          <span className="wordmark">DRESSCODE</span>
        </div>
        <div className="empty">
          <h1>Не удалось открыть экран</h1>
          <p>
            Обнови приложение. Если ошибка повторится, сохрани местную копию гардероба перед
            переустановкой.
          </p>
          <div className="actions">
            <button className="primary" onClick={() => location.reload()}>
              Обновить <RefreshCw size={18} />
            </button>
            <button className="outline" onClick={() => void this.copy()}>
              Скачать копию <Download size={18} />
            </button>
          </div>
          {this.state.problem && (
            <p role="alert" className="error">
              {this.state.problem}
            </p>
          )}
        </div>
      </main>
    )
  }
}

export function StorageIssue({ owner }: { owner?: string }) {
  const [candidate, offer] = useState<Cache>()
  const [message, warn] = useState('')
  const [busy, wait] = useState(false)
  const [expired, signin] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  const guest = owner === 'guest'
  async function attempt(action: () => Promise<Cache | void>) {
    wait(true)
    warn('')
    try {
      const result = await action()
      if (result) offer(result)
    } catch (error) {
      if (error instanceof ApiError && error.code === 401) signin(true)
      warn(
        error instanceof StaleTab
          ? 'Хранилище изменилось. Открой приложение заново.'
          : error instanceof DOMException
            ? 'Не удалось записать копию. Проверь свободное место и попробуй ещё раз.'
            : error instanceof Error
              ? error.message
              : 'Попробуй ещё раз.',
      )
    } finally {
      wait(false)
    }
  }
  const restore = async () => {
    if (!candidate || candidate.key !== owner) return
    await recoverShelf(candidate)
    try {
      localStorage.setItem('dresscode-refresh', uid())
    } catch {
      /* Other tabs may disable storage. */
    }
    location.reload()
  }
  return (
    <main className="shell">
      <div className="masthead">
        <span className="wordmark">DRESSCODE</span>
      </div>
      <div className="empty">
        <h1>Шкаф не открылся</h1>
        <p>
          Проверь свободное место и разреши хранение данных. Попробуй ещё раз, прежде чем заменять копию.
          Мы ничего не перезаписали.
        </p>
        <button className="primary" disabled={busy} onClick={() => location.reload()}>
          Открыть заново <RefreshCw size={18} />
        </button>
        {candidate ? (
          <>
            <h2>Проверь копию</h2>
            <p>
              {itemCount(candidate.vault.items.length)} · Образов в избранном —{' '}
              {candidate.vault.saved.length} · Записей в дневнике — {candidate.vault.diary.length}
            </p>
            <p>
              После подтверждения заменим местный шкаф и удалим его черновики. Изменения, которых нет в
              копии, восстановить не получится.
            </p>
            <div className="actions">
              <button className="primary" disabled={busy} onClick={() => void attempt(restore)}>
                Заменить местный шкаф
              </button>
              <button
                className="outline"
                disabled={busy}
                onClick={() => {
                  offer(undefined)
                  warn('')
                }}
              >
                Отмена
              </button>
            </div>
          </>
        ) : guest ? (
          <>
            <p>
              Если у тебя есть файл DRESSCODE с расширением .json, выбери его. Сначала покажем, что в нём
              сохранено.
            </p>
            <input
              ref={file}
              hidden
              type="file"
              aria-label="Файл для восстановления"
              accept=".json,application/json"
              onChange={(event) => {
                const f = event.target.files?.[0]
                event.target.value = ''
                if (f)
                  void attempt(async () => ({
                    ...emptyCache(),
                    vault: await readBackup(f),
                    stamp: uid(),
                  }))
              }}
            />
            <button className="outline" disabled={busy} onClick={() => file.current?.click()}>
              Восстановить из файла
            </button>
            <details>
              <summary>Если копии нет</summary>
              <p>
                Начинать заново стоит только если другие способы не помогли. При замене пустым шкафом
                пропадут все вещи, образы и записи на этом устройстве.
              </p>
              <button
                className="text-link"
                disabled={busy}
                onClick={() => offer({ ...emptyCache(), stamp: uid() })}
              >
                Выбрать пустой шкаф
              </button>
            </details>
          </>
        ) : owner ? (
          expired ? (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const data = new FormData(event.currentTarget)
                void attempt(async () => {
                  const result = remoteCache(
                    await api<Remote>('login', 'POST', {
                      login: data.get('login'),
                      password: data.get('password'),
                    }),
                  )
                  if (result.key !== owner) {
                    await api('logout', 'POST', undefined, result.key)
                    throw Error('Войди в тот же аккаунт, чтобы получить копию.')
                  }
                  return result
                })
              }}
            >
              <label className="field">
                Логин
                <input name="login" type="text" autoComplete="username" required />
              </label>
              <label className="field">
                Пароль
                <input name="password" type="password" autoComplete="current-password" required />
              </label>
              <button className="outline mt" disabled={busy}>
                Войти и проверить копию
              </button>
            </form>
          ) : (
            <button
              className="outline"
              disabled={busy}
              onClick={() => void attempt(() => fetchRemote({ key: owner }))}
            >
              Проверить копию аккаунта
            </button>
          )
        ) : (
          <p>Доступ к базе пока закрыт. Не очищай данные и не удаляй приложение.</p>
        )}
        {busy && <p role="status">Проверяем…</p>}
        {message && (
          <p role="alert" className="error">
            {message}
          </p>
        )}
      </div>
    </main>
  )
}
