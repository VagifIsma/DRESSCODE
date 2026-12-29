import { useRef, useState } from 'react'
import {
  ArrowRight,
  ScanLine,
  CalendarDays,
  Check,
  Cloud,
  Download,
  FileDown,
  FileUp,
  Heart,
  MonitorSmartphone,
  Ruler,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  UserRound,
} from 'lucide-react'
import { participate, pilotReport } from '../domain/pilot'
import { capacityError, vaultBytes, MiB } from '../domain/capacity'
import { conditionsFor } from '../domain/trends'
import { resetSelection } from '../domain/decisions'
import { parseMaterials } from '../domain/preferences'
import {
  fits,
  colors,
  itemCount,
  displayDate,
  localDate,
  rollDay,
  type Profile as Settings,
  type Vault,
} from '../domain/model'
import { exportVault, download, readBackup } from '../storage/backup'
import { combine, native } from '../storage/api'
import { Chips, ErrorText, getError, Row, SheetFrame, Switch } from './common'
import { ColorPicker } from './Closet'
import { useApp } from './controller'
import { Offline } from './Offline'
import { installPrompt } from '../storage/install'

export function Profile() {
  const { v, session, go, open, edition, patch, notify } = useApp()
  const logged = session.cache?.key !== 'guest'
  const trend = conditionsFor(v.day, v.profile, edition)
  const hideTrend = (id: string) => {
    patch((s) => ({
      ...s,
      profile: { ...s.profile, hiddenStyles: [...(s.profile.hiddenStyles ?? []), id].slice(-64) },
    }))
    notify(
      'Приём скрыт',
      () =>
        patch((s) => ({
          ...s,
          profile: { ...s.profile, hiddenStyles: s.profile.hiddenStyles?.filter((k) => k !== id) },
        })),
      'Отменить',
    )
  }
  const counts = [
    {
      n: v.items.filter((i) => i.status !== 'archive').length,
      title: 'В шкафу',
      icon: Shirt,
      tab: 'closet' as const,
    },
    { n: v.saved.length, title: 'В избранном', icon: Heart, tab: 'looks' as const },
    {
      n: v.diary.filter((i) => ['worn', 'changed'].includes(i.status)).length,
      title: 'Дней носки',
      icon: CalendarDays,
      tab: 'looks' as const,
    },
  ]
  return (
    <section className="page subpage">
      <div className="section-title">
        <div>
          <div className="eyebrow">{logged ? 'Мой аккаунт' : 'Гостевой режим'}</div>
          <h1>{v.profile.name || session.cache?.login || 'Профиль'}</h1>
        </div>
        <button className="outline" onClick={() => open({ kind: 'account' })}>
          <UserRound size={19} />
          {logged ? 'Аккаунт и выход' : 'Войти или создать аккаунт'}
        </button>
      </div>
      <div className="profile-grid">
        <div>
          <div className="counters">
            {counts.map(({ n, title, icon: Icon, tab }) => (
              <button
                key={title}
                onClick={() =>
                  go(tab, tab === 'looks' ? (Icon === Heart ? 'saved' : 'diary') : undefined)
                }
              >
                <Icon size={21} />
                <b>{n}</b>
                {title}
              </button>
            ))}
          </div>
          <p className="profile-note">
            {logged
              ? session.message ||
                (session.cache?.dirty
                  ? 'Изменения сохранены здесь и ждут синхронизации.'
                  : 'Гардероб синхронизируется с аккаунтом.')
              : 'Гардероб хранится только на этом устройстве. Перед очисткой данных сохрани копию или перенеси вещи в аккаунт.'}
          </p>
          {v.profile.trends && trend && (
            <div className="trend">
              <div className="eyebrow">
                <span className="red-rule" />
                Приём редакции
              </div>
              <h2>{trend.title}</h2>
              <p>{trend.explanation}</p>
              <small className="trend-source">
                {trend.source} · {trend.author} · До {displayDate(trend.end)}
              </small>
              <div className="trend-actions">
                <button className="text-link" onClick={() => open({ kind: 'context', mode: 'bold' })}>
                  Попробовать «Смелее» <ArrowRight size={18} />
                </button>
                <button className="text-link" onClick={() => hideTrend(trend.id)}>
                  Скрыть приём
                </button>
              </div>
            </div>
          )}
        </div>
        <div className="row-list">
          <Row
            title="Мой стиль"
            icon={SlidersHorizontal}
            subtitle="Имя, посадка, тепло, цвета и тренды"
            action={() => open({ kind: 'preferences' })}
          />
          <Row
            title="Размеры и мерки"
            icon={Ruler}
            subtitle="Сохрани ориентиры для примерки"
            action={() => open({ kind: 'fit' })}
          />
          <Row
            title="Планы и погода"
            icon={Cloud}
            subtitle={v.day.weather.place?.city || 'Ручная настройка'}
            action={() => open({ kind: 'context' })}
          />
          <Row
            title="Чем дополнить?"
            icon={ShoppingBag}
            subtitle="Проверить покупку со своими вещами"
            action={() => open({ kind: 'shop' })}
          />
          <Row
            title="Данные и приватность"
            icon={ShieldCheck}
            subtitle="Скачать, восстановить или удалить данные"
            action={() => open({ kind: 'data' })}
          />
          {!native && (
            <Row
              title="Установить приложение"
              icon={Smartphone}
              subtitle="Быстрый доступ и работа без сети"
              action={() => open({ kind: 'install' })}
            />
          )}
          <small className="mt">DRESSCODE · 1.0</small>
        </div>
      </div>
    </section>
  )
}

export function Preferences({ fit = false }: { fit?: boolean }) {
  const { v, patch, close, notify, open, session, tab } = useApp()
  const [p, set] = useState(v.profile)
  const [materials, setMaterials] = useState(v.profile.avoidMaterials?.join(', ') ?? '')
  const edit = (next: Partial<Settings>) => set((s) => ({ ...s, ...next }))
  const dims = [
    ['height', 'Рост', 80, 255],
    ['chest', 'Грудь', 30, 250],
    ['waist', 'Талия', 25, 250],
    ['hips', 'Бёдра', 30, 260],
  ] as const
  const [error, warn] = useState('')
  const save = async () => {
    for (const [k, name, min, max] of dims) {
      const val = p[k]
      if (val !== undefined && (val < min || val > max)) {
        warn(name + ' — от ' + min + ' до ' + max + ' см.')
        return
      }
    }
    const parsed = parseMaterials(materials)
    if (parsed.error) {
      warn(parsed.error)
      return
    }
    const avoidMaterials = parsed.entries?.length ? parsed.entries : undefined
    patch((s) => ({
      ...s,
      profile: {
        ...p,
        name: p.name.trim(),
        avoidMaterials,
        requireMaterial: (!!avoidMaterials && p.requireMaterial) || undefined,
      },
      day: resetSelection(s.day),
    }))
    if (!(await session.flush())) {
      warn('Не получилось записать профиль. Проверь свободное место или обнови страницу.')
      return
    }
    close()
    if (fit && tab === 'today' && !v.items.length)
      notify('Мерки сохранены', () => open({ kind: 'photo' }), 'Снять вещи')
    else notify('Профиль обновлён')
  }
  return (
    <SheetFrame
      title={fit ? 'Размеры и мерки' : 'Мой стиль'}
      onExit={() => {
        if (!session.saving) close()
      }}
    >
      <div className="drawer-body">
        {fit ? (
          <>
            <Row
              title="Мерки по двум фото"
              subtitle="Эксперимент · на этом устройстве"
              icon={ScanLine}
              action={() => open({ kind: 'scan', height: p.height, apply: (values) => edit(values) })}
            />
            <div className="field">
              Любимая посадка
              <Chips
                label="Посадка"
                options={fits}
                value={p.fit}
                change={(fit) => edit({ fit, avoidFits: p.avoidFits?.filter((f) => f !== fit) })}
              />
            </div>{' '}
            <p className="intro">
              Размер по ярлыку любимой вещи поможет при покупке. У разных марок посадка отличается,
              поэтому сверяйся с их таблицами. Все поля необязательны.
            </p>
            <div className="pair">
              <label className="field">
                Одежда
                <input
                  value={p.size}
                  maxLength={16}
                  onChange={(e) => edit({ size: e.target.value })}
                  placeholder="Например, M"
                />
              </label>
              <label className="field">
                Обувь
                <input
                  value={p.shoeSize}
                  maxLength={16}
                  onChange={(e) => edit({ shoeSize: e.target.value })}
                  placeholder="EU 42"
                />
              </label>
            </div>
            <label className="field">
              Марка любимой вещи
              <input value={p.brand} maxLength={48} onChange={(e) => edit({ brand: e.target.value })} />
            </label>
            <h3>Мерки тела в сантиметрах</h3>
            <div className="pair">
              {dims.map(([k, name, min, max]) => (
                <label className="field" key={k}>
                  {name}
                  <input
                    type="number"
                    inputMode="decimal"
                    value={p[k] ?? ''}
                    min={min}
                    max={max}
                    step={0.5}
                    onChange={(e) => edit({ [k]: e.target.value ? Number(e.target.value) : undefined })}
                  />
                </label>
              ))}
            </div>
            <button
              className="outline full mt"
              onClick={() => open({ kind: 'chart', body: p, pick: (size) => edit({ size }) })}
            >
              <Ruler size={18} /> Сверить с таблицей марки
            </button>
            <details className="more-fields">
              <summary>Как снять мерки</summary>
              <p>
                Измерь обхваты в тонкой одежде. Держи ленту горизонтально, без натяжения. Грудь и бёдра
                измеряй по самой широкой части, талию — на уровне естественного сгиба. Для длины брюк
                ориентируйся на внутренний шов любимой пары.
              </p>
            </details>
            <button
              className="text-link"
              onClick={() =>
                edit({ height: undefined, chest: undefined, waist: undefined, hips: undefined })
              }
            >
              Очистить мерки
            </button>
          </>
        ) : (
          <>
            <label className="field">
              Как к тебе обращаться?
              <input
                value={p.name}
                maxLength={48}
                placeholder="Имя"
                onChange={(e) => edit({ name: e.target.value })}
              />
            </label>
            <div className="field">
              Любимая посадка
              <Chips
                label="Посадка"
                options={fits}
                value={p.fit}
                change={(fit) => edit({ fit, avoidFits: p.avoidFits?.filter((f) => f !== fit) })}
              />
            </div>
            <div className="field">
              Как ты ощущаешь температуру?
              <Chips
                label="Ощущение температуры"
                options={{ '1': 'Часто мёрзну', '0': 'Обычно комфортно', '-1': 'Мне жарко' }}
                value={String(p.warmth)}
                change={(n) => edit({ warmth: Number(n) })}
              />
            </div>
            <Switch
              title="Закрытые образы"
              subtitle="Брать только вещи, отмеченные как подходящие для закрытого образа"
              on={p.covered}
              change={(covered) => edit({ covered })}
            />
            <Switch
              title="Приёмы редакции"
              subtitle="Учитывать тренды в режиме «Смелее»"
              on={p.trends}
              change={(trends) => edit({ trends })}
            />
            {!!p.hiddenStyles?.length && (
              <button className="text-link" onClick={() => edit({ hiddenStyles: [] })}>
                Вернуть скрытые приёмы
              </button>
            )}
            <h3>Какие цвета исключить?</h3>
            <ColorPicker
              value={p.exclude}
              change={(c) =>
                edit({
                  exclude: p.exclude.includes(c) ? p.exclude.filter((x) => x !== c) : [...p.exclude, c],
                })
              }
            />
            <p className="muted mt">
              {p.exclude.map((c) => colors[c][0]).join(', ') || 'Сейчас доступны все цвета.'}
            </p>
            {p.exclude.length > 0 && (
              <button className="text-link" onClick={() => edit({ exclude: [] })}>
                Вернуть все цвета
              </button>
            )}
            <details className="more-fields">
              <summary>Исключить посадку или материал</summary>
              <p className="muted">
                Здесь можно исключить крой одежды. Для обуви и аксессуаров посадку не проверяем.
              </p>
              <div role="group" aria-label="Исключить посадку" className="chips mt">
                {(['slim', 'regular', 'loose'] as const).map((fit) => {
                  const blocked = p.avoidFits?.includes(fit) ?? false
                  return (
                    <button
                      key={fit}
                      type="button"
                      aria-pressed={blocked}
                      onClick={() =>
                        edit({
                          avoidFits: blocked
                            ? p.avoidFits?.filter((f) => f !== fit)
                            : [...(p.avoidFits ?? []), fit],
                          fit: !blocked && p.fit === fit ? 'any' : p.fit,
                        })
                      }
                    >
                      {fits[fit]}
                    </button>
                  )
                })}
              </div>
              <label className="field">
                Материалы через запятую
                <input
                  maxLength={406}
                  value={materials}
                  placeholder="Шерсть, акрил"
                  onChange={(e) => setMaterials(e.target.value)}
                />
              </label>
              <p className="muted">
                Сверим с полем «Материал» в карточке вещи. Состав ткани по фотографии не определяем.
              </p>
              {!!materials.trim() && (
                <Switch
                  title="Только с указанным составом"
                  subtitle="Пропускать вещи, у которых не заполнен материал"
                  on={!!p.requireMaterial}
                  change={(requireMaterial) => edit({ requireMaterial })}
                />
              )}
              {p.avoidFits?.length || materials.trim() ? (
                <button
                  type="button"
                  className="text-link mt"
                  onClick={() => {
                    setMaterials('')
                    edit({ avoidFits: undefined, requireMaterial: undefined })
                  }}
                >
                  Вернуть все посадки и ткани
                </button>
              ) : null}
            </details>
          </>
        )}
      </div>
      <div className="drawer-footer stack">
        <ErrorText message={error} />
        <button className="primary" disabled={session.saving} onClick={save}>
          Сохранить <Check size={18} />
        </button>
      </div>
    </SheetFrame>
  )
}

export function DataSettings() {
  const { v, open, go, notify, session, patch } = useApp()
  const [error, warn] = useState('')
  const [backup, preview] = useState<Vault>()
  const file = useRef<HTMLInputElement>(null)
  const logged = session.cache?.key !== 'guest'
  const report = pilotReport(v)
  const [timing, writeTiming] = useState('')
  const addTime = () => {
    const value = Number(timing.trim().replace(',', '.'))
    if (!Number.isFinite(value) || value < 1 || value > 7200) {
      warn('Введи время от 1 до 7200 секунд.')
      return
    }
    if (v.profile.pilot)
      change({
        pilot: {
          ...v.profile.pilot,
          baselineSeconds: [...v.profile.pilot.baselineSeconds, value].slice(-14),
        },
      })
    writeTiming('')
    warn('')
  }
  const change = (diff: Partial<Settings>) =>
    patch((s) => ({ ...s, profile: { ...s.profile, ...diff } }))
  const restore = (copy: Vault, merge: boolean) => {
    const result = merge ? combine(copy, v) : copy
    const issue = capacityError(result, logged)
    if (issue) {
      warn(issue)
      return
    }
    open({
      kind: 'confirm',
      title: merge ? 'Объединить гардеробы?' : 'Заменить текущий гардероб?',
      text:
        (merge
          ? 'При совпадении ID сохранятся текущие вещи.'
          : 'Нынешние данные будут заменены данными из файла.') +
        (logged ? ' Изменения перейдут в аккаунт.' : ''),
      button: 'Восстановить',
      action: () => {
        if (!patch(() => rollDay(result), merge ? undefined : 'replace'))
          throw Error('Не удалось восстановить гардероб из копии.')
        go('closet')
        notify('Данные восстановлены')
      },
    })
  }
  return (
    <SheetFrame title="Данные и приватность">
      <div className="drawer-body">
        <p className="intro">
          {itemCount(v.items.length)} ·{' '}
          {logged ? 'Синхронизация с аккаунтом' : 'Только на этом устройстве'}
          <small>
            Копия занимает {(vaultBytes(v) / MiB).toLocaleString('ru', { maximumFractionDigits: 1 })} из{' '}
            {logged ? 35 : 50} МБ
          </small>
        </p>
        <Row
          title="Скачать копию"
          subtitle="JSON с фото и профилем. Храни файл в надёжном месте."
          icon={FileDown}
          action={() => void exportVault(v).catch((e) => warn(getError(e)))}
        />
        <Row title="Восстановить из файла" icon={FileUp} action={() => file.current?.click()} />
        <input
          hidden
          ref={file}
          type="file"
          aria-label="Копия гардероба"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (!f) return
            warn('')
            preview(undefined)
            void readBackup(f)
              .then(preview)
              .catch((err) => warn(getError(err)))
          }}
        />
        <ErrorText message={error} />
        {backup && (
          <div className="restore">
            <p>
              В файле — {itemCount(backup.items.length)} и записей в дневнике — {backup.diary.length}.
            </p>
            <div className="actions mt">
              <button className="outline" onClick={() => restore(backup, true)}>
                Объединить
              </button>
              <button className="outline" onClick={() => restore(backup, false)}>
                Заменить
              </button>
            </div>
          </div>
        )}
        <h3>Разрешения</h3>
        <Switch
          title="Запоминать город"
          subtitle="Можно выбирать его заново при каждом посещении."
          on={v.profile.rememberPlace}
          change={(rememberPlace) => change({ rememberPlace })}
        />
        <Switch
          title="Предложения партнёров"
          subtitle="Только в разделе «Чем дополнить?»"
          on={v.profile.offers}
          change={(offers) => change({ offers })}
        />
        {v.profile.hiddenOffers.length > 0 && (
          <button className="text-link" onClick={() => change({ hiddenOffers: [] })}>
            Вернуть скрытые предложения
          </button>
        )}
        <Switch
          title="Участвовать в пилоте"
          subtitle="Для совершеннолетних. Сохранять длительность выбора и события за 30 дней. Файл отчёта можно передать вручную. Отключение очистит статистику пилота."
          on={v.profile.analytics}
          change={(analytics) => patch((s) => participate(s, analytics))}
        />
        {report && (
          <div className="pilot">
            <h3>Пилот · день {report.observedDays}</h3>
            <p className="muted">
              В отчёт попадут случайный код, номера дней участия, статусы носки, события и длительность.
              В нём нет имени, снимков, города, мерок и названий вещей.
            </p>
            <details className="more-fields">
              <summary>Сколько времени уходило раньше?</summary>
              <p className="muted">
                Запиши замеры до начала пилота в похожие дни, без времени на переодевание.
              </p>
              <div className="pair">
                <label className="field">
                  Секунды
                  <input
                    type="number"
                    inputMode="decimal"
                    value={timing}
                    onChange={(e) => writeTiming(e.target.value)}
                    max={7200}
                    min={1}
                  />
                </label>
                <button
                  className="outline"
                  style={{ alignSelf: 'end' }}
                  onClick={addTime}
                  disabled={!timing || report.baselineSeconds.length >= 14}
                >
                  Добавить
                </button>
              </div>
              {report.baselineSeconds.length > 0 && (
                <>
                  <p>{report.baselineSeconds.join(' · ')} с</p>
                  <button
                    className="text-link"
                    onClick={() =>
                      change({
                        pilot: {
                          ...v.profile.pilot!,
                          baselineSeconds: report.baselineSeconds.slice(0, -1),
                        },
                      })
                    }
                  >
                    Убрать последний замер
                  </button>
                </>
              )}
            </details>
            <button
              className="text-link"
              onClick={() =>
                void download(
                  JSON.stringify(report),
                  'pilot-' + report.code.slice(0, 10) + '-' + localDate() + '.json',
                ).catch((e) => warn(getError(e)))
              }
            >
              Скачать отчёт пилота <Download size={18} />
            </button>
          </div>
        )}
        {v.profile.analytics && !report && (
          <small>Чтобы начать новый пилот, отключи и снова включи участие.</small>
        )}
        <h3>Обработка данных</h3>
        <p className="muted">
          Распознавание одежды работает на устройстве. При входе в аккаунт сохраняются выбранные фото
          вещей, настройки, дневник и разрешённые тобой данные. Прогноз использует центр выбранного
          города. Магазины не получают содержимое шкафа.
        </p>
        <details className="more-fields">
          <summary>Источники и лицензии</summary>
          <p className="muted">
            Прогноз{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
            , справочник{' '}
            <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
              GeoNames
            </a>
            . Данные отобраны и округлены,{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            . Распознавание — OpenAI CLIP, U²-Net, ONNX Runtime. Снимки каталога созданы с помощью
            генеративной модели.
          </p>
          <p className="muted mt">
            <a href="/licenses.txt" target="_blank">
              Источники и лицензии
            </a>
          </p>
        </details>
        {logged ? (
          <Row title="Управление аккаунтом" icon={UserRound} action={() => open({ kind: 'account' })} />
        ) : (
          <Row
            title="Удалить местные данные"
            icon={Trash2}
            action={() =>
              open({
                kind: 'confirm',
                title: 'Очистить устройство?',
                text: 'Вещи, фото, избранное, мерки и дневник в гостевом режиме будут удалены без возможности отмены.',
                button: 'Удалить всё',
                danger: true,
                action: async () => {
                  await session.reset()
                  go('today')
                  notify('Местные данные удалены')
                },
              })
            }
          />
        )}
      </div>
    </SheetFrame>
  )
}

export function Install() {
  const [ready, set] = useState(window.matchMedia('(display-mode: standalone)').matches)
  const standalone = ready || native
  const [prompt, save] = useState(installPrompt)
  return (
    <SheetFrame title="Установить приложение">
      <div className="drawer-body">
        <div className="app-preview">
          <img src="/icon-192.png" alt="" />
          <div>
            <strong>DRESSCODE</strong>
            <small>{standalone ? 'Уже открыто как приложение' : 'Гардероб на главном экране'}</small>
          </div>
        </div>
        {prompt && !standalone && (
          <button
            className="primary full"
            onClick={async () => {
              const result = await prompt.prompt()
              save(undefined)
              set(result.outcome === 'accepted')
            }}
          >
            <Download size={18} />
            Установить
          </button>
        )}
        {!standalone && (
          <>
            <h3>На iPhone или iPad</h3>
            <p>Открой сайт в Safari, нажми «Поделиться», затем «На экран Домой» и «Добавить».</p>
            <h3>На Android</h3>
            <p>В Chrome открой меню и выбери «Установить приложение» или «Добавить на главный экран».</p>
            <h3>На компьютере</h3>
            <p>В Chrome или Edge нажми на значок установки в адресной строке, если он доступен.</p>
          </>
        )}
        <Offline />
        <div className="row">
          <MonitorSmartphone />
          <small>
            Установка с сайта доступна по HTTPS или на localhost. Для доступа на другом устройстве войди
            в аккаунт или перенеси копию из раздела данных.
          </small>
        </div>
      </div>
    </SheetFrame>
  )
}
