import { useEffect, useState } from 'react'
import { ArrowRight, ChevronRight, LocateFixed, MapPin, Search } from 'lucide-react'
import {
  condition,
  duration,
  type Garment,
  localDate,
  manualWeather,
  modes,
  occasions,
  type Day,
  type Place,
  type Weather,
} from '../domain/model'
import { conditionsFor } from '../domain/trends'
import { describedWeather, interpret, localHour } from '../domain/weather'
import { library } from '../domain/catalog'
import { exclusions, mentioned } from '../domain/requests'
import { resetSelection } from '../domain/decisions'
import { findPlaces, weatherFor } from '../storage/weather'
import { Chips, ErrorText, Row, SheetFrame, Switch, WeatherIcon } from './common'
import { useApp } from './controller'

export function Context({
  story: showStory,
  onSave,
  mode,
  weatherFirst,
}: {
  story?: boolean
  weatherFirst?: boolean
  onSave?: (d: Day) => void
  mode?: Day['mode']
}) {
  const { v, patch, close, go, tab, edition } = useApp()
  const [day, set] = useState(() => (mode ? { ...v.day, mode } : v.day))
  const [temp, setTemp] = useState(String(day.weather.temp)),
    [later, setLater] = useState(String(day.weather.later))
  const [text, write] = useState('')
  const [applied, lastText] = useState('')
  const [q, search] = useState(''),
    [results, list] = useState<(Place & { country: string })[]>([])
  const [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const [manual, setManual] = useState(day.weather.manual)
  const [explicitLater, manualLater] = useState(false)
  const [touched, touch] = useState(day.weather.confirmed ?? !!day.custom)
  const [options, suggest] = useState<Garment[][]>([])
  const [showSecond, addSecond] = useState(!!day.second)
  const [place, select] = useState<Place | undefined>(day.weather.place)
  const [lookup, locate] = useState(!day.weather.place)
  const [hint, say] = useState('')
  const trend = conditionsFor(day, v.profile, edition)
  const overnight = day.returnHour < localHour(new Date(), manual ? undefined : place?.timezone)
  function pin(next: Day, item: Garment) {
    const previous = next.pinned.filter((id) => v.items.find((g) => g.id === id)?.slot !== item.slot)
    return { ...next, pinned: [...previous, item.id].slice(-7) }
  }
  function update(change: Partial<Day>) {
    set((s) => ({ ...s, ...change }))
  }
  function editWeather(change: Partial<Weather>) {
    touch(true)
    set((s) => ({
      ...s,
      weather: {
        ...s.weather,
        ...change,
        manual: true,
        place: undefined,
        wind: 0,
        fetchedAt: undefined,
      },
    }))
  }
  useEffect(() => {
    if (!lookup || q.trim().length < 2) return
    let live = true
    const t = setTimeout(() => {
      findPlaces(q)
        .then((rows) => {
          if (live) list(rows)
        })
        .catch(() => {
          if (live) warn('Справочник недоступен. Укажи погоду вручную.')
        })
    }, 220)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, lookup])
  async function forecast(p: Place, hour = day.returnHour) {
    wait(true)
    warn('')
    try {
      const w = await weatherFor(p, hour)
      set((s) => ({ ...s, weather: w, returnHour: hour }))
      locate(false)
      select(p)
      setManual(false)
      setTemp(String(w.temp))
      setLater(String(w.later))
      return w
    } catch {
      warn('Не удалось получить прогноз. Проверь сеть или укажи погоду вручную.')
    } finally {
      wait(false)
    }
  }
  function readPlan() {
    let next = interpret(text, day)
    const pool = v.items.length ? v.items : library
    const omitted = exclusions(text, pool)
    if (omitted.length) {
      next.omitted = omitted.map((g) => g.id)
      next.pinned = next.pinned.filter((id) => !next.omitted?.includes(id))
    }
    if (!v.items.length)
      next.wanted = mentioned(text, library)
        .filter((group) => group.length === 1)
        .map((group) => group[0].id)
        .filter((id) => !next.omitted?.includes(id))
        .slice(0, 7)
    const choices: Garment[][] = []
    for (const group of mentioned(
      text,
      v.items.filter((i) => i.status === 'ready'),
    )) {
      if (group.some((i) => omitted.includes(i))) continue
      if (group.length === 1 && next.omitted?.includes(group[0].id))
        next.omitted = next.omitted.filter((id) => id !== group[0].id)
      if (group.some((item) => next.pinned.includes(item.id))) continue
      if (
        group.length === 1 &&
        !next.pinned.some((id) => v.items.find((item) => item.id === id)?.slot === group[0].slot)
      )
        next = pin(next, group[0])
      else choices.push(group)
    }
    const stated = describedWeather(text)
    const weatherTouched = Object.keys(stated).length > 0
    const current = manual && stated.temp !== undefined ? String(stated.temp) : temp
    const evening =
      manual && stated.later !== undefined
        ? String(stated.later)
        : manual && stated.temp !== undefined && !explicitLater
          ? current
          : later
    if (manual && weatherTouched) {
      next = {
        ...next,
        weather: {
          ...next.weather,
          ...stated,
          manual: true,
          place: undefined,
          wind: 0,
          fetchedAt: undefined,
        },
      }
      setTemp(current)
      setLater(evening)
      touch(true)
    }
    const summary = [
      occasions[next.occasion],
      !!omitted.length && 'без этих вещей — ' + omitted.map((i) => i.name).join(', '),
      next.second && occasions[next.second],
      duration[next.outside].toLowerCase() + ' на улице',
      'до ' + String(next.returnHour).padStart(2, '0') + ':00',
      next.strict && 'строгий дресс-код',
      next.walking && 'пешком',
      next.mode !== 'classic' && modes[next.mode].toLowerCase(),
      weatherTouched &&
        (manual
          ? [
              stated.temp !== undefined && current + '°',
              stated.later !== undefined && 'позже ' + evening + '°',
              stated.sky && condition[stated.sky].toLowerCase(),
            ]
              .filter(Boolean)
              .join(', ')
          : 'сохранён прогноз по городу'),
    ]
      .filter(Boolean)
      .join(' · ')
    suggest(choices)
    set(next)
    lastText(text)
    addSecond(!!next.second)
    warn('')
    say(
      (JSON.stringify(next) === JSON.stringify(day) && !weatherTouched ? 'Проверь условия. ' : '') +
        summary,
    )
    return {
      next,
      current,
      evening,
      confirmed: touched || (manual && weatherTouched),
      choose: !!choices.length,
    }
  }
  async function save() {
    const story = text.trim() && applied !== text ? readPlan() : undefined
    if (story?.choose) {
      warn('Уточни, какую вещь закрепить, или нажми «Подобрать образ» ещё раз, чтобы пропустить.')
      return
    }
    const planned = story?.next ?? day
    const nowTemp = story?.current ?? temp
    const thenTemp = story?.evening ?? later
    let weather = planned.weather
    if (!manual && place && !lookup) {
      const refreshed = await forecast(place, planned.returnHour)
      if (!refreshed) return
      weather = refreshed
    } else if (!manual) {
      warn('Выбери город или укажи погоду вручную.')
      return
    } else {
      if ([nowTemp, thenTemp].some((s) => !s.trim() || !Number.isInteger(+s) || +s < -60 || +s > 60)) {
        warn('Введи обе температуры целыми числами от −60 до +60 °C.')
        return
      }
      weather = {
        ...weather,
        temp: +nowTemp,
        later: +thenTemp,
        manual: true,
        confirmed: story?.confirmed ?? touched,
        place: undefined,
        fetchedAt: undefined,
        wind: 0,
      }
    }
    const beforeBold =
      planned.mode === 'bold' ? (v.day.mode === 'bold' ? v.day.beforeBold : v.day.selected) : undefined
    const newDay = resetSelection({
      ...planned,
      beforeBold,
      date: localDate(new Date(), weather.place?.timezone),
      weather,
      custom: true,
      second: (story || showSecond) && planned.occasion !== planned.second ? planned.second : undefined,
    })
    if (onSave) onSave(newDay)
    else patch((s) => ({ ...s, day: newDay }))
    if (!onSave && tab !== 'today' && tab !== 'ideas') go('today')
    else close()
  }
  const weatherPanel = (
    <>
      <h3>Погода</h3>
      <Chips
        options={{ manual: 'Вручную', auto: 'Прогноз по городу' }}
        value={manual ? 'manual' : 'auto'}
        label="Источник погоды"
        change={(key) => {
          if (busy) return
          warn('')
          setManual(key === 'manual')
          if (key === 'manual') touch(true)
          if (key === 'manual' && !day.weather.manual)
            update({
              weather: {
                ...manualWeather,
                temp: day.weather.temp,
                later: day.weather.later,
                sky: day.weather.sky,
              },
            })
          if (key === 'auto' && place) void forecast(place)
        }}
      />
      {manual ? (
        <div className="mt">
          <div className="quick-weather">
            <Chips
              options={{ warm: 'Тепло', cool: 'Прохладно', cold: 'Холодно' }}
              value={
                temp === '24' && later === '21'
                  ? 'warm'
                  : temp === '14' && later === '10'
                    ? 'cool'
                    : temp === '5' && later === '1'
                      ? 'cold'
                      : undefined
              }
              change={(choice) => {
                const [a, b] = { warm: ['24', '21'], cool: ['14', '10'], cold: ['5', '1'] }[choice]
                touch(true)
                warn('')
                setTemp(a)
                setLater(b)
              }}
              label="Примерная температура"
            />
          </div>
          {!touched && (
            <small className="weather-defaults">
              Значения для примера. Выбери подходящую температуру или укажи свою.
            </small>
          )}
          <div className="pair">
            <label className="field">
              Сейчас, °C
              <input
                type="number"
                step="1"
                min="-60"
                max="60"
                value={temp}
                onChange={(e) => {
                  setTemp(e.target.value)
                  touch(true)
                  warn('')
                }}
              />
            </label>
            <label className="field">
              Позже, °C
              <input
                type="number"
                step="1"
                min="-60"
                max="60"
                value={later}
                onChange={(e) => {
                  manualLater(true)
                  setLater(e.target.value)
                  touch(true)
                  warn('')
                }}
              />
            </label>
          </div>
          <Chips
            options={condition}
            value={day.weather.sky}
            change={(sky) => editWeather({ sky })}
            label="Осадки"
          />
        </div>
      ) : (
        <>
          {place && !lookup && (
            <Row
              title={place.city}
              subtitle="Изменить город"
              icon={MapPin}
              action={() => {
                locate(true)
                search('')
                list([])
              }}
            />
          )}
          {lookup && (
            <div className="mt">
              <label className="search">
                <Search size={18} />
                <input
                  placeholder="Например, Баку"
                  value={q}
                  aria-label="Поиск города"
                  onChange={(e) => {
                    search(e.target.value)
                    list([])
                  }}
                />
              </label>
              {!q && (
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() =>
                    void forecast({
                      city: 'Баку',
                      latitude: 40.38,
                      longitude: 49.89,
                      timezone: 'Asia/Baku',
                    })
                  }
                >
                  <LocateFixed size={16} /> Выбрать Баку
                </button>
              )}
              {results.map((p, i) => (
                <button key={i} disabled={busy} className="row" onClick={() => void forecast(p)}>
                  <span className="grow">
                    {p.city}
                    <small>{p.country}</small>
                  </span>
                  <ChevronRight size={18} />
                </button>
              ))}
            </div>
          )}
          {busy ? (
            <p role="status" className="muted mt">
              Уточняем погоду…
            </p>
          ) : (
            !day.weather.manual &&
            !lookup && (
              <div className="weather-summary">
                <WeatherIcon weather={day.weather} />
                <span>
                  {day.weather.temp}° по ощущениям · {condition[day.weather.sky]}
                  <small>
                    Минимум до возвращения {day.weather.later}° · ветер до {day.weather.wind} км/ч
                  </small>
                  {day.weather.fetchedAt && (
                    <small>
                      Прогноз получен{' '}
                      {Date.now() - day.weather.fetchedAt < 60000
                        ? 'только что'
                        : Math.floor((Date.now() - day.weather.fetchedAt) / 60000) + ' мин назад'}
                    </small>
                  )}
                </span>
              </div>
            )
          )}
          <small className="attribution">
            Координаты центра города нужны для прогноза. Данные{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>{' '}
            и{' '}
            <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
              GeoNames
            </a>
            . Выбраны и округлены по{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
              CC BY 4.0
            </a>
            .
          </small>
        </>
      )}
    </>
  )
  const moodPanel = (
    <>
      <h3>Как хочется выглядеть?</h3>
      <Chips options={modes} value={day.mode} change={(mode) => update({ mode })} label="Настроение" />
      {day.mode === 'bold' && (
        <p className="muted mt">
          {trend
            ? 'Приём редакции «' + trend.title + '». ' + trend.explanation
            : !v.profile.trends
              ? 'Редакционные приёмы выключены. Включить их можно в профиле.'
              : 'Сейчас подходящих приёмов нет. Сохраним обычный подбор.'}
        </p>
      )}
    </>
  )
  return (
    <SheetFrame title="Планы и погода">
      <div className="drawer-body">
        {' '}
        <details className="context-notes" open={showStory || undefined}>
          <summary>Описать день своими словами</summary>
          <div className="field">
            <textarea
              autoFocus={showStory}
              aria-label="Описание дня"
              placeholder="С утра в офис, вечером в ресторан, много пешком"
              maxLength={400}
              value={text}
              onChange={(e) => {
                write(e.target.value)
                say('')
                suggest([])
                warn('')
              }}
            />
          </div>
          <button className="outline" disabled={!text.trim() || busy} onClick={readPlan}>
            Заполнить по описанию
          </button>
          <small className={hint ? 'notes-result' : 'mt'} aria-live="polite">
            {hint && applied === text
              ? hint
              : 'Попробуй «хочу в джинсах» или «на улице +12°, дождь». Текст остаётся на устройстве.'}
          </small>
          {options.map((group, i) => (
            <div key={i}>
              <p className="mt">Какая именно вещь?</p>
              {group.map((g) => (
                <Row
                  key={g.id}
                  title={g.name}
                  subtitle={g.brand}
                  action={() => {
                    set(pin(day, g))
                    warn('')
                    suggest(options.filter((o) => o !== group))
                  }}
                >
                  <small>Выбрать</small>
                </Row>
              ))}
            </div>
          ))}
        </details>
        {weatherFirst && weatherPanel}
        {mode && moodPanel}
        <h3>Куда сегодня?</h3>
        <Chips
          options={occasions}
          value={day.occasion}
          label="Куда сегодня?"
          change={(occasion) => update({ occasion })}
        />
        {showSecond ? (
          <>
            <h3>А потом?</h3>
            <Chips
              options={occasions}
              value={day.second}
              label="Второй повод"
              change={(second) => update({ second })}
            />
            <button
              className="text-link"
              onClick={() => {
                addSecond(false)
                update({ second: undefined })
              }}
            >
              Убрать второй повод
            </button>
          </>
        ) : (
          <button className="text-link" onClick={() => addSecond(true)}>
            Добавить второй повод
          </button>
        )}
        {!!day.wanted?.length && (
          <div className="mt">
            <p>
              Хочется надеть ·{' '}
              {library
                .filter((i) => day.wanted?.includes(i.id))
                .map((i) => i.name)
                .join(' · ')}
            </p>
            <button className="text-link" onClick={() => update({ wanted: [] })}>
              Снять условие
            </button>
          </div>
        )}
        {!!day.omitted?.length && (
          <div className="mt">
            <h3>Исключено сегодня</h3>
            <p>
              {Array.from(
                new Set(
                  [...v.items, ...library].filter((i) => day.omitted?.includes(i.id)).map((i) => i.name),
                ),
              ).join(' · ')}
            </p>
            <button className="text-link" onClick={() => update({ omitted: [] })}>
              Вернуть в подбор
            </button>
          </div>
        )}
        {day.pinned.length > 0 && (
          <>
            <h3>Закреплено на сегодня</h3>
            {v.items
              .filter((i) => day.pinned.includes(i.id))
              .map((i) => (
                <Row
                  key={i.id}
                  title={i.name}
                  action={() => update({ pinned: day.pinned.filter((p) => p !== i.id) })}
                >
                  <small>Открепить</small>
                </Row>
              ))}
          </>
        )}
        <h3>Сколько будешь на улице?</h3>
        <Chips
          options={duration}
          value={day.outside}
          change={(outside) => update({ outside })}
          label="Время на улице"
        />
        <Switch title="Много пешком" on={day.walking} change={(walking) => update({ walking })} />
        <Switch title="Строгий дресс-код" on={day.strict} change={(strict) => update({ strict })} />
        <label className="row">
          <span className="grow">Когда вернёшься?</span>
          <select
            value={day.returnHour}
            disabled={busy}
            onChange={(e) => {
              const hour = +e.target.value
              update({ returnHour: hour })
              if (!manual && place && !lookup) void forecast(place, hour)
            }}
          >
            {Array.from({ length: 24 }, (_, i) => (
              <option key={i} value={i}>
                {String(i).padStart(2, '0')}:00
              </option>
            ))}
          </select>
        </label>
        {overnight && <small>Время возвращения — завтра по местному времени.</small>}
        {!weatherFirst && weatherPanel}
        {!mode && moodPanel}
      </div>
      <div className="drawer-footer stack">
        <ErrorText message={error} />
        <button className="primary" onClick={save} disabled={busy}>
          Подобрать образ <ArrowRight />
        </button>
      </div>
    </SheetFrame>
  )
}
