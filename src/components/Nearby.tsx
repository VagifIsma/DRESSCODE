import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { Geolocation } from '@capacitor/geolocation'
import { ArrowUpRight, LocateFixed, RefreshCw } from 'lucide-react'
import {
  distance,
  getInventory,
  venueUrl,
  venues,
  type Point,
  type Inventory,
  type Venue,
} from '../domain/nearby'
import { byAsset, library } from '../domain/catalog'
import { tasteScore } from '../domain/taste'
import { useApp } from './controller'
type XY = [number, number]
type City = Record<'park' | 'water' | 'road' | 'main' | 'local', XY[][]> &
  Record<'label' | 'station', [number, number, string][]>
const project = ([x, y]: number[]): XY => [40.3 + y / 1e5, 49.8 + x / 1e5]
const bounds = L.latLngBounds([
  [40.32, 49.77],
  [40.46, 50],
])
function cityLayers(map: L.Map, city: City) {
  const renderer = L.canvas({ padding: 0.5 })
  for (const k of ['water', 'park', 'local', 'road', 'main'] as const) {
    const paths = city[k].map((path) => path.map(project))
    const color = {
      water: '#aed3e2',
      park: '#b9d5b3',
      local: '#fffefa',
      road: '#fffefa',
      main: '#dbb675',
    }[k]
    const style = {
      renderer,
      interactive: false,
      color,
      weight: k === 'local' ? 1 : k === 'main' ? 2.5 : 3,
    }
    if (k === 'park' || k === 'water')
      L.polygon(
        paths.map((p) => [p]),
        { ...style, stroke: false, fillOpacity: 1 },
      ).addTo(map)
    else L.polyline(paths, style).addTo(map)
  }
  const labels = L.layerGroup().addTo(map)
  function refresh() {
    labels.clearLayers()
    const z = map.getZoom()
    for (const k of ['label', 'station'] as const) {
      for (const [x, y, name] of city[k]) {
        if (k === 'station' && z < 13) continue
        const html = document.createElement('span')
        html.textContent = k === 'label' ? name : z >= 14 ? 'Ⓜ ' + name : 'Ⓜ'
        L.marker(project([x, y]), {
          interactive: false,
          keyboard: false,
          zIndexOffset: -2000,
          icon: L.divIcon({ className: 'city-' + k, html, iconSize: [1, 1] }),
        }).addTo(labels)
      }
    }
  }
  refresh()
  map.on('zoomend', refresh)
}
async function request(v: Venue) {
  if (Capacitor.isNativePlatform())
    return getInventory(v, async (url) => {
      const res = await CapacitorHttp.get({
        url,
        responseType: 'text',
        readTimeout: 11500,
        connectTimeout: 9500,
        headers: { 'Accept-Language': 'en' },
      })
      if (res.status !== 200 || typeof res.data !== 'string') throw Error()
      return res.data
    })
  const result = await fetch('/api/nearby/' + v.key, {
    headers: { 'x-dresscode': '1' },
    cache: 'no-store',
  })
  if (!result.ok) throw Error()
  return (await result.json()) as Inventory
}
const categories: Record<string, string> = {
  hoodie: 'Худи и свитшоты',
  raincoat: 'Куртки',
  tee: 'Футболки',
  oxford: 'Рубашки',
  cream: 'Джемперы',
  shorts: 'Шорты',
  sweats: 'Брюки',
  trainers: 'Кроссовки',
  wrap: 'Платья',
  cap: 'Кепки и шапки',
  scarf: 'Шарфы',
  blazer: 'Пиджаки и жилеты',
}
const similar: Record<string, string> = {
  bomber: 'raincoat',
  denim: 'raincoat',
  coat: 'raincoat',
  puffer: 'raincoat',
  trousers: 'sweats',
  chinos: 'sweats',
  sneakers: 'trainers',
  ruby: 'wrap',
  navy: 'cream',
  stripe: 'tee',
}
const label = (v: Venue) => v.title + ' · ' + v.place
export default function Nearby({ target }: { target?: string }) {
  const { v, open } = useApp()
  const root = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const [issue, fail] = useState(false)
  const [user, locate] = useState<Point>()
  const [notice, say] = useState('')
  const [selected, select] = useState<string>()
  const [feed, receive] = useState<Record<string, Inventory | null>>({})
  const [tick, reload] = useState(0)
  const [category, filter] = useState((target && similar[target]) || target || '')
  const [max, budget] = useState('')
  const [size, fit] = useState('')
  const [qty, quantify] = useState(false)
  const [clock, now] = useState(Date.now)
  const score = tasteScore(v.profile)
  function relevance(i: Inventory['items'][number]) {
    const declared = i.name.match(/(\d{3})\s*(?:sm|cm)\s*boy/i)
    const reference =
      declared && v.profile.height
        ? Math.max(0, 3 - Math.abs(v.profile.height - Number(declared[1])) / 5)
        : 0
    return (
      score([byAsset[i.asset]]) +
      reference +
      (i.size && v.profile.size && i.size.split(/[-/]/).includes(v.profile.size.toUpperCase()) ? 5 : 0)
    )
  }
  const list = venues
    .map((venue, i) => {
      const data = feed[venue.key]
      const current = data && clock - data.checked >= 180000 ? undefined : data
      const matches = (current?.items || [])
        .filter(
          (item) =>
            (!category || item.asset === category) &&
            (!max || item.price <= Number(max)) &&
            (!qty || item.quantity) &&
            (!size ||
              item.size?.toUpperCase().split(/[-/]/).includes(size.trim().toUpperCase()) ||
              item.size === size.trim().toUpperCase()),
        )
        .sort(
          (a, b) =>
            Number(!!b.quantity) - Number(!!a.quantity) ||
            relevance(b) - relevance(a) ||
            a.price - b.price,
        )
      return { venue, n: i + 1, current, matches, km: user ? distance(user, venue) : 0 }
    })
    .sort((a, b) => Number(!!b.matches.length) - Number(!!a.matches.length) || a.km - b.km)
  const withBalance = list.find((row) => row.matches.some((item) => !!item.quantity))
  const active = list.find((r) => r.venue.key === selected) || withBalance || list[0]
  const { venue, current, matches } = active
  useEffect(() => {
    const m = L.map(root.current!, {
      minZoom: 12,
      maxZoom: 17,
      maxBounds: bounds,
      zoomControl: false,
      scrollWheelZoom: false,
    })
    map.current = m
    m.attributionControl
      .setPrefix(false)
      .addAttribution(
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
      )
    L.control.zoom({ position: 'topleft' }).addTo(m)
    m.fitBounds(L.latLngBounds(venues.map((x) => L.latLng(x))), { padding: [32, 38], maxZoom: 14 })
    m.on('click', (e) => {
      locate({ lat: e.latlng.lat, lng: e.latlng.lng })
      select(undefined)
      say('Расстояния по прямой от выбранной точки.')
    })
    const observer = new ResizeObserver(() => m.invalidateSize())
    observer.observe(root.current!)
    void fetch('/baku.json')
      .then((res) => res.json())
      .then((city: City) => {
        if (map.current === m) cityLayers(m, city)
      })
      .catch(() => {
        if (map.current === m) fail(true)
      })
    return () => {
      observer.disconnect()
      m.remove()
      map.current = null
    }
  }, [])
  useEffect(() => {
    const m = map.current!
    const group = L.layerGroup().addTo(m)
    if (user && bounds.contains(user))
      L.circleMarker(user, {
        radius: 8,
        color: 'white',
        fillColor: '#2768c8',
        fillOpacity: 1,
        interactive: false,
      }).addTo(group)
    venues.forEach((x, i) => {
      const on = x.key === venue.key
      L.marker(x, {
        icon: L.divIcon({
          className: 'store-pin' + (on ? ' active' : ''),
          html: '<b>' + (i + 1) + '</b>',
          iconSize: [34, 34],
        }),
        zIndexOffset: on ? 1000 : 0,
        title: label(x),
        alt: label(x),
      })
        .addTo(group)
        .bindTooltip(label(x), { direction: 'top', offset: [0, -18] })
        .on('click', () => select(x.key))
    })
    return () => {
      group.remove()
    }
  }, [user, venue])
  useEffect(() => {
    let live = true
    const due = new Map<string, number>()
    function update() {
      if (document.hidden) return
      const time = Date.now()
      now(time)
      for (const x of venues) {
        if (time < (due.get(x.key) || 0)) continue
        due.set(x.key, Infinity)
        void request(x)
          .then((data) => {
            if (live) {
              due.set(x.key, Math.max(Date.now() + 5000, data.checked + 180000))
              now(Date.now())
              receive((prev) => ({ ...prev, [x.key]: data }))
            }
          })
          .catch(() => {
            due.set(x.key, Date.now() + 60000)
            if (live) receive((prev) => ({ ...prev, [x.key]: null }))
          })
      }
    }
    update()
    const timer = setInterval(update, 5000)
    document.addEventListener('visibilitychange', update)
    return () => {
      live = false
      clearInterval(timer)

      document.removeEventListener('visibilitychange', update)
    }
  }, [tick])
  async function gps() {
    say('Определяем местоположение…')
    try {
      const { coords } = await Geolocation.getCurrentPosition({
        timeout: 12000,
        enableHighAccuracy: false,
      })
      const p = { lat: coords.latitude, lng: coords.longitude }
      locate(p)
      select(undefined)
      if (bounds.contains(p)) {
        map.current?.fitBounds(L.latLngBounds([...venues, p]), { padding: [20, 30] })
        say('Расстояния по прямой от тебя. Координаты остаются на устройстве.')
      } else say('Ты за пределами карты. Пока доступны только магазины Баку.')
    } catch {
      say('Не удалось определить место. Отметь точку на карте вручную.')
    }
  }
  function reset() {
    select(undefined)
    budget('')
    fit('')
    quantify(false)
    filter('')
  }
  return (
    <section className="nearby page">
      <div className="map-title">
        <h1>Магазины Баку</h1>
        <button className="outline" onClick={gps}>
          <LocateFixed size={18} />
          Рядом со мной
        </button>
      </div>
      <p className="idea-note" aria-live="polite">
        {notice || 'Нажми на карту, чтобы задать точку отсчёта, или выбери магазин по номеру.'}
      </p>
      <div className="store-filters">
        <select
          aria-label="Категория товара"
          value={category}
          onChange={(e) => {
            filter(e.target.value)
            select(undefined)
            fit('')
          }}
        >
          <option value="">Все категории</option>
          {library
            .filter((i) => categories[i.id] || category === i.id)
            .map((i) => (
              <option key={i.id} value={i.id}>
                {categories[i.id] || i.name}
              </option>
            ))}
        </select>
        <input
          type="number"
          min="0"
          inputMode="decimal"
          value={max}
          placeholder="До ₼"
          aria-label="Бюджет в манатах"
          onChange={(e) => {
            budget(e.target.value)
            select(undefined)
          }}
        />
        <input
          value={size}
          maxLength={12}
          placeholder={v.profile.size ? 'Напр. ' + v.profile.size : 'Размер'}
          aria-label="Размер на витрине"
          onChange={(e) => {
            fit(e.target.value)
            select(undefined)
          }}
        />
        <label>
          <input
            type="checkbox"
            checked={qty}
            onChange={(e) => {
              quantify(e.target.checked)
              select(undefined)
            }}
          />
          С остатком
        </label>
        <button className="text-link" onClick={reset}>
          Сбросить
        </button>
        {v.profile.size && category !== 'trainers' && (
          <button
            className="text-link"
            onClick={() => {
              fit(v.profile.size)
              select(undefined)
            }}
          >
            Мой размер · {v.profile.size}
          </button>
        )}
      </div>
      {withBalance &&
        withBalance.matches[0].quantity &&
        (!selected || selected === withBalance.venue.key) && (
          <button
            className="closest-stock"
            onClick={() => {
              select(withBalance.venue.key)
              map.current?.setView(withBalance.venue, 14)
              root.current
                ?.closest('.map-layout')
                ?.querySelector('.store-stock')
                ?.scrollIntoView({ block: 'nearest' })
            }}
          >
            <b>{withBalance.n}</b>
            <span>
              <strong>
                {withBalance.venue.title} · {withBalance.venue.place}
                {user ? ' · ' + withBalance.km.toFixed(1) + ' км' : ''}
              </strong>
              <small>
                {withBalance.matches[0].name} · {withBalance.matches[0].price.toFixed(2)} ₼ · Wolt,
                осталось {withBalance.matches[0].quantity}
              </small>
            </span>
            <ArrowUpRight size={18} />
          </button>
        )}
      <div className="map-layout">
        <div>
          <div className="city-map" ref={root} aria-label="Интерактивная карта Баку" />
          {issue && <p role="alert">Не удалось загрузить улицы. Выбери магазин из списка.</p>}
          <div className="store-list">
            {list.map(({ venue: x, km, n, matches, current }) => (
              <button
                key={x.key}
                aria-pressed={x === venue}
                onClick={() => {
                  select(x.key)
                  map.current?.setView(x, 14)
                }}
              >
                <b>{n}</b>
                <span>
                  {x.title}
                  <small>{x.place}</small>
                </span>
                <span>
                  {user ? km.toFixed(1) + ' км' : ''}
                  <small>
                    {current
                      ? 'Товаров · ' + matches.length
                      : current === null
                        ? 'Нет связи'
                        : 'Загрузка…'}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="store-stock">
          <div className="map-title">
            <h2>{venue.title}</h2>
            <button
              className="text-link"
              aria-label="Обновить витрины"
              onClick={() => reload((n) => n + 1)}
            >
              <RefreshCw size={19} />
            </button>
          </div>
          <p>
            {venue.place} {user && ' · ' + active.km.toFixed(1) + ' км'}
          </p>
          <div className="actions">
            <a
              target="_blank"
              rel="noreferrer"
              className="text-link"
              href={'https://www.google.com/maps/dir/?api=1&destination=' + venue.lat + ',' + venue.lng}
            >
              Маршрут <ArrowUpRight size={15} />
            </a>
            <a target="_blank" rel="noreferrer" className="text-link" href={venueUrl(venue)}>
              Витрина Wolt <ArrowUpRight size={15} />
            </a>
          </div>
          {category && byAsset[category] && !['shoes', 'extra'].includes(byAsset[category].slot) && (
            <button
              className="text-link"
              onClick={() =>
                open({
                  kind: 'chart',
                  body: v.profile,
                  slot: byAsset[category].slot,
                  pick: (val) => {
                    fit(val)
                    select(undefined)
                  },
                })
              }
            >
              Сверить мерки с таблицей марки
            </button>
          )}
          <p className="idea-note">
            Остаток для заказа через Wolt. Перед поездкой уточни наличие в зале.
            {current && ' Проверено в ' + new Date(current.checked).toLocaleTimeString('ru-RU') + '.'}
            {current?.partial && ' Загружена часть каталога.'}
          </p>
          {current === null ? (
            <p role="alert">Витрина недоступна. Открой магазин в Wolt или повтори позже.</p>
          ) : !current ? (
            <p>Проверяем витрину…</p>
          ) : !matches.length ? (
            <p>
              Нет совпадений в открытых разделах магазина.{' '}
              <button className="text-link" onClick={reset}>
                Все категории
              </button>
            </p>
          ) : (
            <div className="products">
              {matches.map((i) => (
                <a key={i.id} target="_blank" rel="noreferrer" href={i.link}>
                  {i.image && (
                    <img
                      src={i.image}
                      alt=""
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={(e) => (e.currentTarget.hidden = true)}
                    />
                  )}
                  <span>
                    {i.name}
                    <small>
                      {i.quantity
                        ? 'По данным Wolt · осталось ' + i.quantity
                        : 'В каталоге · наличие уточни'}
                    </small>
                  </span>
                  <strong>
                    {i.price.toFixed(2)} ₼ <ArrowUpRight size={14} />
                  </strong>
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
