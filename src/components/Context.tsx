import { t } from './Language'
import { api } from '../storage/api'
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
  const [manual, setManual] = useState(weatherFirst && !day.weather.place ? false : day.weather.manual)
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
          if (live) warn('City search is unavailable. Enter the weather manually.')
        })
    }, 220)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q, lookup])
  async function estimate() {
    wait(true)
    warn('')
    try {
      const p = await api<Place>('forecast-place')
      await forecast(p)
    } catch {
      warn('No city estimate available. Search by name or use manual weather.')
      wait(false)
    }
  }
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
      warn('Couldn’t get the forecast. Check your connection or enter the weather manually.')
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
      !!omitted.length && 'excluding ' + omitted.map((i) => i.name).join(', '),
      next.second && occasions[next.second],
      duration[next.outside].toLowerCase() + ' outside',
      'until ' + String(next.returnHour).padStart(2, '0') + ':00',
      next.strict && 'strict dress code',
      next.walking && 'walking',
      next.mode !== 'classic' && modes[next.mode].toLowerCase(),
      weatherTouched &&
        (manual
          ? [
              stated.temp !== undefined && current + '°',
              stated.later !== undefined && 'later ' + evening + '°',
              stated.sky && condition[stated.sky].toLowerCase(),
            ]
              .filter(Boolean)
              .join(', ')
          : 'kept the city forecast'),
    ]
      .filter(Boolean)
      .join(' · ')
    suggest(choices)
    set(next)
    lastText(text)
    addSecond(!!next.second)
    warn('')
    say(
      (JSON.stringify(next) === JSON.stringify(day) && !weatherTouched
        ? 'Check your plans and weather. '
        : '') + summary,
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
      warn('Choose which item to pin or tap “Suggest an outfit” again to skip.')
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
      warn('Choose a city or enter the weather manually.')
      return
    } else {
      if ([nowTemp, thenTemp].some((s) => !s.trim() || !Number.isInteger(+s) || +s < -60 || +s > 60)) {
        warn('Enter both temperatures as whole numbers between −60 and +60 °C.')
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
      <h3>Weather</h3>
      <Chips
        options={{ manual: 'Manual', auto: 'City forecast' }}
        value={manual ? 'manual' : 'auto'}
        label="Weather source"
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
              options={{ warm: 'Warm', cool: 'Cool', cold: 'Cold' }}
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
              label="Approximate temperature"
            />
          </div>
          {!touched && (
            <small className="weather-defaults">Choose a sample temperature or enter your own.</small>
          )}
          <div className="pair">
            <label className="field">
              Now, °C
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
              Later, °C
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
            label="Precipitation"
          />
        </div>
      ) : (
        <>
          {place && !lookup && (
            <Row
              title={place.city}
              subtitle="Change city"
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
                  placeholder="e.g. Baku"
                  value={q}
                  aria-label="Search cities"
                  onChange={(e) => {
                    search(e.target.value)
                    list([])
                  }}
                />
              </label>
              {!q && import.meta.env.VITE_STATIC_PREVIEW !== '1' && (
                <div className="weather-locate">
                  <button className="outline" disabled={busy} onClick={() => void estimate()}>
                    <LocateFixed size={16} /> {t('Find city by IP')}
                  </button>
                  <small>Approximate location. Check the city before applying.</small>
                </div>
              )}
              {!q && (
                <button
                  className="text-link"
                  disabled={busy}
                  onClick={() =>
                    void forecast({
                      city: 'Baku',
                      latitude: 40.38,
                      longitude: 49.89,
                      timezone: 'Asia/Baku',
                    })
                  }
                >
                  <LocateFixed size={16} /> Choose Baku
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
              Checking the weather…
            </p>
          ) : (
            !day.weather.manual &&
            !lookup && (
              <div className="weather-summary">
                <WeatherIcon weather={day.weather} />
                <span>
                  Feels like {day.weather.temp}° · {condition[day.weather.sky]}
                  <small>
                    Low {day.weather.later}° through {String(day.returnHour).padStart(2, '0')}:00 · Wind
                    up to {day.weather.wind} km/h
                  </small>
                  {day.weather.fetchedAt && (
                    <small>
                      Forecast updated{' '}
                      {Date.now() - day.weather.fetchedAt < 60000
                        ? 'just now'
                        : Math.floor((Date.now() - day.weather.fetchedAt) / 60000) + ' min ago'}
                    </small>
                  )}
                </span>
              </div>
            )
          )}
          <small className="attribution">
            The forecast uses the city center’s coordinates. Data from{' '}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>{' '}
            and{' '}
            <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
              GeoNames
            </a>
            . Selected and rounded under{' '}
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
      <h3>What look are you going for?</h3>
      <Chips options={modes} value={day.mode} change={(mode) => update({ mode })} label="Mood" />
      {day.mode === 'bold' && (
        <p className="muted mt">
          {trend
            ? 'Style tip · ' + trend.title + '. ' + trend.explanation
            : !v.profile.trends
              ? 'Style tips are off. Turn them on in your profile.'
              : 'No style tips match right now. We’ll use your usual preferences.'}
        </p>
      )}
    </>
  )
  return (
    <SheetFrame title="Plans and weather">
      <div className="drawer-body">
        {' '}
        <details className="context-notes" open={showStory || undefined}>
          <summary>Describe your day in your own words</summary>
          <div className="field">
            <textarea
              autoFocus={showStory}
              aria-label="Day description"
              placeholder="Office in the morning, dinner out, lots of walking"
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
            Fill in from description
          </button>
          <small className={hint ? 'notes-result' : 'mt'} aria-live="polite">
            {hint && applied === text
              ? hint
              : 'Try “I want to wear jeans” or “It’s +12° and raining.” Your text stays on this device.'}
          </small>
          {options.map((group, i) => (
            <div key={i}>
              <p className="mt">Which item?</p>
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
                  <small>Choose</small>
                </Row>
              ))}
            </div>
          ))}
        </details>
        {weatherFirst && weatherPanel}
        {mode && moodPanel}
        <h3>Where are you going?</h3>
        <Chips
          options={occasions}
          value={day.occasion}
          label="Where are you going?"
          change={(occasion) => update({ occasion })}
        />
        {showSecond ? (
          <>
            <h3>And then?</h3>
            <Chips
              options={occasions}
              value={day.second}
              label="Second occasion"
              change={(second) => update({ second })}
            />
            <button
              className="text-link"
              onClick={() => {
                addSecond(false)
                update({ second: undefined })
              }}
            >
              Remove second occasion
            </button>
          </>
        ) : (
          <button className="text-link" onClick={() => addSecond(true)}>
            Add second occasion
          </button>
        )}
        {!!day.wanted?.length && (
          <div className="mt">
            <p>
              Want to wear ·{' '}
              {library
                .filter((i) => day.wanted?.includes(i.id))
                .map((i) => i.name)
                .join(' · ')}
            </p>
            <button className="text-link" onClick={() => update({ wanted: [] })}>
              Remove preference
            </button>
          </div>
        )}
        {!!day.omitted?.length && (
          <div className="mt">
            <h3>Excluded today</h3>
            <p>
              {Array.from(
                new Set(
                  [...v.items, ...library].filter((i) => day.omitted?.includes(i.id)).map((i) => i.name),
                ),
              ).join(' · ')}
            </p>
            <button className="text-link" onClick={() => update({ omitted: [] })}>
              Include again
            </button>
          </div>
        )}
        {day.pinned.length > 0 && (
          <>
            <h3>Pinned for today</h3>
            {v.items
              .filter((i) => day.pinned.includes(i.id))
              .map((i) => (
                <Row
                  key={i.id}
                  title={i.name}
                  action={() => update({ pinned: day.pinned.filter((p) => p !== i.id) })}
                >
                  <small>Unpin</small>
                </Row>
              ))}
          </>
        )}
        <h3>How long will you be outside?</h3>
        <Chips
          options={duration}
          value={day.outside}
          change={(outside) => update({ outside })}
          label="Time outside"
        />
        <Switch title="Lots of walking" on={day.walking} change={(walking) => update({ walking })} />
        <Switch title="Strict dress code" on={day.strict} change={(strict) => update({ strict })} />
        <label className="row">
          <span className="grow">When will you be back?</span>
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
        {overnight && <small>You’ll be back tomorrow, local time.</small>}
        {!weatherFirst && weatherPanel}
        {!mode && moodPanel}
      </div>
      <div className="drawer-footer stack">
        <ErrorText message={error} />
        <button className="primary" onClick={save} disabled={busy}>
          {onSave && weatherFirst ? 'Apply weather' : 'Suggest an outfit'} <ArrowRight />
        </button>
      </div>
    </SheetFrame>
  )
}
