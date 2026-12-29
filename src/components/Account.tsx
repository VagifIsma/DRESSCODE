import { useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  CloudCheck,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { vaultBytes, MiB } from '../domain/capacity'
import { itemCount } from '../domain/model'
import { useApp } from './controller'
import { api, configureServer, native, server } from '../storage/api'
import { exportVault } from '../storage/backup'
import { Chips, ErrorText, getError, Row, SheetFrame, Switch, useNetwork } from './common'

export function Account() {
  const { session, v, go, notify, open } = useApp()
  const { sync, cache, message } = session
  const signed = cache?.key !== 'guest'
  const online = useNetwork()
  const offline = !online || sync === 'offline'
  const [changing, togglePassword] = useState(false),
    [next, password2] = useState('')
  const [mode, choose] = useState<'login' | 'register'>('login')
  const [login, name] = useState(cache?.login || ''),
    [password, secret] = useState(''),
    [move, carry] = useState(false)
  const [busy, set] = useState(false),
    [error, warn] = useState('')
  const [deleting, show] = useState(false),
    [endpoint, edit] = useState(server)
  const [ready, connected] = useState(!native || !!server())
  const hasData = !!(
    v.items.length ||
    v.saved.length ||
    v.diary.length ||
    v.profile.name ||
    v.profile.size ||
    v.profile.height
  )
  const volume = useMemo(() => {
    if (!hasData || signed) return ''
    const bytes = vaultBytes(v)
    return bytes < 0.1 * MiB
      ? Math.ceil(bytes / 1024) + ' КБ'
      : (bytes / MiB).toLocaleString('ru', { maximumFractionDigits: 1 }) + ' МБ'
  }, [hasData, signed, v])
  const registering = mode === 'register'
  async function authenticate() {
    set(true)
    warn('')
    try {
      if (!/^[a-z0-9_.-]{3,36}$/i.test(login.trim()))
        throw Error('В имени нужно от 3 до 36 латинских букв, цифр, точек, подчёркиваний или дефисов.')
      await session.authenticate(mode, login.trim().toLowerCase(), password, move)
      go('profile')
      notify(registering ? 'Аккаунт создан' : 'Вход выполнен')
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function changePassword() {
    set(true)
    warn('')
    try {
      await api('password', 'POST', { password, next }, cache?.key)
      secret('')
      password2('')
      go('profile')
      notify('Пароль изменён. На других устройствах нужен новый вход.')
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function logout(remove = false) {
    await session.signOut(remove ? password : undefined, offline && !remove)
    go('profile')
    notify(remove ? 'Аккаунт удалён' : 'Вы вышли из аккаунта')
  }
  return (
    <SheetFrame title={signed ? 'Аккаунт' : 'Вход и регистрация'}>
      <div className="drawer-body">
        {native && !signed && !import.meta.env.VITE_API_URL && (
          <details className="server-config" open={!ready}>
            <summary>Сервер синхронизации</summary>
            <p className="intro">
              В этой сборке гардероб работает без сервера. Для входа используй адрес своего сайта
              DRESSCODE. Доверяй только знакомому серверу — он будет хранить данные аккаунта.
            </p>
            <label className="field">
              Адрес сайта
              <input
                value={endpoint}
                type="url"
                disabled={busy}
                autoCapitalize="none"
                placeholder="https://…"
                onChange={(e) => {
                  edit(e.target.value)
                  connected(false)
                  name('')
                  secret('')
                  warn('')
                }}
              />
            </label>
            <button
              className="outline"
              disabled={busy}
              onClick={async () => {
                set(true)
                try {
                  await configureServer(endpoint.trim())
                  connected(!!server())
                  edit(server())
                  warn('')
                  notify(server() ? 'Сервер DRESSCODE подключён' : 'Адрес сервера удалён')
                } catch (e) {
                  warn(getError(e))
                } finally {
                  set(false)
                }
              }}
            >
              {busy ? 'Подожди…' : 'Сохранить адрес'}
            </button>
          </details>
        )}
        {signed && (
          <>
            <div className="account-title">
              {sync === 'idle' ? <CloudCheck /> : <CloudOff />}
              <div>
                <b>{cache?.login}</b>
                <small>
                  {cache?.dirty
                    ? 'Есть изменения на этом устройстве'
                    : sync === 'idle'
                      ? 'Синхронизация включена'
                      : 'Проверь синхронизацию'}
                </small>
              </div>
            </div>
            {message && (
              <p role="status" className="error">
                {message}
              </p>
            )}
            {sync === 'conflict' && (
              <>
                <p className="intro">
                  Шкаф изменился сразу на двух устройствах. Скачай копию перед выбором версии. Для
                  объединения можно импортировать её позже.
                </p>
                <Row
                  title="Скачать местную копию"
                  icon={Download}
                  action={() => void exportVault(v).catch((e) => warn(getError(e)))}
                />
                {cache?.edits && !cache.missingPhotos?.length && (
                  <Row
                    title="Объединить изменения"
                    subtitle="Учесть правки с обоих устройств и сохранить удаления"
                    action={() =>
                      open({
                        kind: 'confirm',
                        title: 'Объединить изменения?',
                        text: 'Добавим новые вещи, образы и записи дневника с двух устройств. Удалённые записи останутся удалёнными. Если одну вещь, день или настройку изменили оба устройства, возьмём правку отсюда. Отказ от участия в пилоте сохраняется.',
                        button: 'Объединить',
                        action: () => session.synchronize('merge'),
                      })
                    }
                  />
                )}
                <Row
                  title="Загрузить версию с сервера"
                  action={() =>
                    open({
                      kind: 'confirm',
                      title: 'Взять версию сервера?',
                      text: 'Изменения только на этом устройстве будут заменены.',
                      button: 'Загрузить',
                      action: () => session.synchronize('server'),
                    })
                  }
                />
                {!cache?.missingPhotos?.length && (
                  <Row
                    title="Оставить местную версию"
                    action={() =>
                      open({
                        kind: 'confirm',
                        title: 'Заменить серверную копию?',
                        text: 'Будут перезаписаны изменения с других устройств.',
                        button: 'Перезаписать',
                        action: () => session.synchronize('local'),
                      })
                    }
                  />
                )}
              </>
            )}
            {sync !== 'conflict' && sync !== 'expired' && (
              <button
                className="outline full mt"
                disabled={busy || sync === 'sending'}
                onClick={() => void session.synchronize()}
              >
                <RefreshCw size={18} />
                {sync === 'sending' ? 'Обновляем…' : 'Синхронизировать'}
              </button>
            )}
          </>
        )}
        {(!signed || sync === 'expired') && ready && (
          <>
            {!signed && (
              <Chips
                label="Доступ"
                value={mode}
                change={(m) => {
                  choose(m)
                  warn('')
                }}
                options={{ login: 'Войти', register: 'Регистрация' }}
              />
            )}
            <p className="intro mt">
              Один гардероб на разных устройствах. Синхронизируются вещи с фотографиями, профиль,
              избранное и дневник.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void authenticate()
              }}
            >
              <label className="field">
                Логин
                <input
                  required
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck="false"
                  value={login}
                  minLength={3}
                  maxLength={36}
                  disabled={signed || busy}
                  onChange={(e) => name(e.target.value)}
                  placeholder="Латинские буквы и цифры"
                />
              </label>
              <label className="field">
                Пароль
                <input
                  required
                  type="password"
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  value={password}
                  minLength={10}
                  maxLength={160}
                  onChange={(e) => secret(e.target.value)}
                  placeholder="Не меньше 10 символов"
                />
              </label>
              {registering && (
                <small>
                  Сохрани логин и пароль в менеджере паролей. Восстановление по почте пока недоступно.
                </small>
              )}
              {!signed && hasData && (
                <Switch
                  title="Перенести гостевой гардероб"
                  subtitle={
                    itemCount(v.items.length) +
                    ' · ' +
                    volume +
                    '. При переносе добавим вещи к уже сохранённым. В совпадающих записях сохраним версию аккаунта. Если оставить выключенным, гостевой шкаф останется на устройстве.'
                  }
                  on={move}
                  change={carry}
                />
              )}
              <button className="primary mt full" disabled={busy || !login.trim() || !password}>
                {busy ? 'Подожди…' : registering ? 'Создать аккаунт' : 'Войти'} <ArrowRight size={19} />
              </button>
            </form>
          </>
        )}
        {signed && (
          <div className="row-list mt">
            <Row
              title="Выйти из аккаунта"
              icon={LogOut}
              action={() =>
                open({
                  kind: 'confirm',
                  title: 'Выйти из аккаунта?',
                  text:
                    (cache?.dirty
                      ? 'Есть несохранённые изменения. Скачай копию перед выходом или дождись синхронизации. Местная копия будет удалена.'
                      : 'Местная копия аккаунта удалится. Данные останутся на сервере.') +
                    (offline
                      ? ' Сессию на сервере закроем при следующем открытии приложения с доступом к сети.'
                      : ''),
                  button: 'Выйти',
                  action: () => logout(),
                })
              }
            />
            {sync !== 'expired' && (
              <Row
                title="Сменить пароль"
                icon={KeyRound}
                action={() => {
                  togglePassword(!changing)
                  show(false)
                  warn('')
                  secret('')
                  password2('')
                }}
              />
            )}
            {changing && (
              <form
                className="mt"
                onSubmit={(e) => {
                  e.preventDefault()
                  void changePassword()
                }}
              >
                <p className="intro">
                  На других устройствах понадобится войти заново. Сохрани новый пароль в менеджере
                  паролей.
                </p>
                <input hidden readOnly autoComplete="username" value={login} />
                <label className="field">
                  Текущий пароль
                  <input
                    required
                    minLength={10}
                    maxLength={160}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => secret(e.target.value)}
                  />
                </label>
                <label className="field">
                  Новый пароль
                  <input
                    required
                    minLength={10}
                    maxLength={160}
                    type="password"
                    autoComplete="new-password"
                    value={next}
                    onChange={(e) => password2(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy || password.length < 10 || next.length < 10}>
                  Сохранить пароль <Check size={18} />
                </button>
              </form>
            )}
            <Row
              title="Удалить аккаунт"
              icon={Trash2}
              action={() => {
                show(!deleting)
                secret('')
                warn('')
                password2('')
                togglePassword(false)
              }}
            />
            {deleting && (
              <div className="mt">
                <p className="intro">
                  Профиль, все вещи и фотографии, образы и дневник будут удалены с этого сервера. Сессии
                  на других устройствах завершатся. Выйди и на других устройствах, чтобы убрать их
                  локальные копии.
                </p>
                <label className="field">
                  Пароль для подтверждения
                  <input
                    type="password"
                    value={password}
                    autoComplete="current-password"
                    onChange={(e) => secret(e.target.value)}
                  />
                </label>
                <button
                  className="primary danger"
                  disabled={password.length < 10}
                  onClick={() =>
                    open({
                      kind: 'confirm',
                      title: 'Удалить аккаунт навсегда?',
                      text: 'Это действие нельзя отменить.',
                      button: 'Удалить',
                      danger: true,
                      action: () => logout(true),
                    })
                  }
                >
                  Удалить навсегда <Check size={18} />
                </button>
              </div>
            )}
          </div>
        )}
        <ErrorText message={error} />
      </div>
    </SheetFrame>
  )
}
