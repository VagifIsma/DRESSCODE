import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Pencil,
  Check,
  Ruler,
  ChevronLeft,
  ChevronRight,
  Info,
  ShoppingBag,
} from 'lucide-react'
import { z } from 'zod'
import { api } from '../storage/api'
import { byAsset, fromTemplate, library } from '../domain/catalog'
import { slots, track, type Garment, type Slot } from '../domain/model'
import { resetSelection } from '../domain/decisions'
import {
  bestOffer,
  eligible,
  stockKey,
  stockSchema,
  tryItem,
  validUntil,
  type Stock,
} from '../domain/market'
import { Collage, Chips, ErrorText, IconButton, ItemImage, Mini, SheetFrame, Switch } from './common'
import { useApp } from './controller'

async function liveFeed() {
  const result = await api<{ rows: unknown }>('stock')
  return z.array(stockSchema).max(20000).parse(result.rows)
}
export function Shop({ candidate, anchor: sourceId }: { candidate?: Garment; anchor?: string }) {
  const { v, go, open, patch, notify } = useApp()
  const [anchor, setAnchor] = useState(sourceId)
  const fixed = v.items.find((g) => g.id === anchor)
  const [category, setCategory] = useState<'all' | Slot>('all')
  const [requested, request] = useState(false)
  const [presented, lock] = useState<Stock>()
  const seen = useRef(false),
    sponsor = useRef<HTMLDivElement>(null)
  const [reported, flag] = useState(false)
  const [view, changeView] = useState<'test' | 'local'>('test')
  const [selected, pick] = useState<Garment | undefined>(candidate)
  const [filter, setFilter] = useState<'all' | Slot>('all')
  const [budget, setBudget] = useState(''),
    [size, setSize] = useState(''),
    [district, districtOf] = useState(''),
    [city, cityOf] = useState(v.day.weather.place?.city ?? '')
  const [stock, receive] = useState<Stock[]>([]),
    [sync, status] = useState<'idle' | 'loading' | 'loaded' | 'error'>('idle')
  const [at, time] = useState(Date.now)
  const [index, select] = useState(0),
    [error, warn] = useState('')
  useEffect(() => {
    if (view !== 'local' || !v.profile.offers) return
    let stop = false
    async function init() {
      status('loading')
      try {
        const feed = await liveFeed()
        if (!stop) {
          receive(feed)
          time(Date.now())
          status('loaded')
        }
      } catch {
        if (!stop) {
          receive([])
          status('error')
        }
      }
    }
    void init()
    return () => {
      stop = true
    }
  }, [view, v.profile.offers])
  useEffect(() => {
    if (view !== 'local') return
    const t = setInterval(() => time(Date.now()), 20000)
    return () => clearInterval(t)
  }, [view])
  const rows = stock
  const filters = useMemo(
    () => ({
      budget: budget ? Math.max(0, Number(budget)) : Infinity,
      size,
      city,
      district,
      category,
      anchor,
    }),
    [budget, size, district, city, category, anchor],
  )
  const showing = requested || !!presented
  const candidates = useMemo(
    () =>
      presented
        ? rows.filter(
            (r) =>
              r.campaign === presented.campaign &&
              r.asset === presented.asset &&
              r.store === presented.store &&
              r.title === presented.title,
          )
        : rows,
    [rows, presented],
  )
  const suggestion = useMemo(
    () =>
      view === 'local' && showing && sync === 'loaded'
        ? bestOffer(v, candidates, filters, at)
        : undefined,
    [view, v, showing, sync, candidates, filters, at],
  )
  const test = useMemo(
    () => (selected ? tryItem(v, selected, anchor) : undefined),
    [v, selected, anchor],
  )
  const result = view === 'test' ? test : suggestion
  const looks = result?.looks ?? []
  const offer = suggestion?.offer
  useEffect(() => {
    if (!offer) return
    const tick = () => time(Date.now())
    const timer = setTimeout(tick, Math.max(40, validUntil(offer) - Date.now() + 10))
    document.addEventListener('visibilitychange', tick)
    if (!presented) lock(offer)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [offer, presented])
  useEffect(() => {
    if (
      !offer ||
      !sponsor.current ||
      seen.current ||
      !v.profile.analytics ||
      !('IntersectionObserver' in window)
    )
      return
    const observer = new IntersectionObserver((entries) => {
      if (!seen.current && entries.some((e) => e.isIntersecting)) {
        seen.current = true
        patch((s) => track(s, 'offer_seen'))
        observer.disconnect()
      }
    })
    observer.observe(sponsor.current)
    return () => observer.disconnect()
  }, [offer, patch, v.profile.analytics])
  const garment = view === 'test' ? selected : offer ? byAsset[offer.asset] : undefined
  const position = Math.min(index, Math.max(0, looks.length - 1))
  const outfit = looks[position]
  const cities = [...new Set(rows.map((r) => r.city))]
  const districts = [...new Set(rows.filter((r) => !city || r.city === city).map((r) => r.district))]
  const setView = (mode: 'test' | 'local') => {
    select(0)
    changeView(mode)
    warn('')
    if (mode === 'local') patch((s) => track(s, 'shop_opened'))
  }
  async function checkStock(r: Stock) {
    try {
      const latest = await liveFeed()
      receive(latest)
      time(Date.now())
      const match = latest.find(
        (x) =>
          stockKey(x) === stockKey(r) && r.campaign === x.campaign && eligible(x, filters, Date.now()),
      )
      if (!match || r.link !== match.link || r.price !== match.price || r.size !== match.size) {
        warn('Данные изменились. Проверь обновлённое предложение.')
        return
      }
      const a = document.createElement('a')
      a.href = match.link
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.click()
    } catch {
      warn('Не получилось подтвердить наличие. Попробуй позже.')
    }
  }
  function hide(r: Stock) {
    patch((s) =>
      track(
        {
          ...s,
          profile: {
            ...s.profile,
            hiddenOffers: [...new Set([...s.profile.hiddenOffers, r.campaign])].slice(-500),
          },
        },
        'offer_hidden',
      ),
    )
  }
  const check = (i: Garment) => {
    pick(i)
    select(0)
    warn('')
  }
  function keep(item: Garment) {
    if (!patch((s) => ({ ...s, items: [fromTemplate(item), ...s.items], day: resetSelection(s.day) })))
      return
    go('closet')
    notify('Вещь появилась в гардеробе')
  }
  return (
    <SheetFrame title="Чем дополнить?">
      <div className="drawer-body">
        {fixed && (
          <div className="product-row anchor-look">
            <span className="thumb">
              <ItemImage item={fixed} />
            </span>
            <span className="grow">
              {fixed.name}
              <small>Подбираем к этой вещи</small>
            </span>
            <button className="text-link" onClick={() => setAnchor(undefined)}>
              Открепить
            </button>
          </div>
        )}
        <Chips
          label="Проверка покупки"
          options={{ test: 'Проверить вещь', local: 'Магазины рядом' }}
          value={view}
          change={setView}
        />
        {view === 'test' && !selected && (
          <>
            <p className="intro mt">
              Сфотографируй вещь в примерочной или выбери похожую ниже. Покажем сочетания с тем, что уже
              есть дома.
            </p>
            <div className="compare-actions">
              <button className="outline" onClick={() => open({ kind: 'photo', onCheck: check })}>
                <Camera size={18} /> Проверить по фото
              </button>
              <button className="text-link" onClick={() => open({ kind: 'manual', onCheck: check })}>
                Ввести вручную
              </button>
            </div>
            <Chips
              options={{ all: 'Все', ...slots }}
              value={filter}
              change={setFilter}
              label="Категория покупки"
            />
            <div className="mini-grid mt">
              {library
                .filter((i) => filter === 'all' || filter === i.slot)
                .map((i) => (
                  <Mini
                    key={i.id}
                    item={i}
                    action={() => {
                      pick(i)
                      select(0)
                    }}
                  />
                ))}
            </div>
          </>
        )}
        {view === 'test' && selected && (
          <div className="compare-actions mt">
            <button className="text-link" onClick={() => pick(undefined)}>
              <ArrowLeft size={16} /> Другая вещь
            </button>
            <button
              className="text-link"
              onClick={() => open({ kind: 'manual', item: selected, onCheck: check })}
            >
              <Pencil size={16} /> Уточнить
            </button>
          </div>
        )}
        {view === 'local' && (
          <>
            <Switch
              title="Показывать предложения"
              on={v.profile.offers}
              change={(offers) => patch((s) => ({ ...s, profile: { ...s.profile, offers } }))}
            />
            {v.profile.offers && (
              <>
                {sync === 'loading' && <p className="intro mt">Проверяем наличие в магазинах…</p>}
                {sync !== 'loading' && !stock.length && (
                  <div className="shop-note">
                    <ShoppingBag size={26} />
                    <h3>{sync === 'error' ? 'Каталог недоступен' : 'Нет подтверждённых остатков'}</h3>
                    <p>
                      Здесь появятся партнёрские предложения. На карте можно посмотреть отдельные витрины
                      Баку.
                    </p>
                    <button className="text-link" onClick={() => go('map')}>
                      Магазины на карте
                    </button>
                  </div>
                )}
                {!!rows.length && (
                  <>
                    <div className="field">
                      Что ищешь?
                      <Chips
                        label="Категория предложения"
                        options={{ all: 'Всё', ...slots }}
                        value={category}
                        change={(next) => {
                          if ((category === 'shoes') !== (next === 'shoes')) setSize('')
                          setCategory(next)
                          select(0)
                        }}
                      />
                    </div>
                    <div className="pair mt">
                      <label className="field">
                        Город
                        <select
                          value={city}
                          onChange={(e) => {
                            cityOf(e.target.value)
                            districtOf('')
                            select(0)
                          }}
                        >
                          <option value="">Все города</option>
                          {!cities.includes(city) && city && <option>{city}</option>}
                          {cities.map((c) => (
                            <option key={c}>{c}</option>
                          ))}
                        </select>
                      </label>
                      <label className="field">
                        Район
                        <select
                          value={district}
                          onChange={(e) => {
                            districtOf(e.target.value)
                            select(0)
                          }}
                        >
                          <option value="">Все районы</option>
                          {districts.map((d) => (
                            <option key={d}>{d}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <div className="pair">
                      <label className="field">
                        Бюджет, AZN
                        <input
                          type="number"
                          min="0"
                          max="100000"
                          placeholder="Любой"
                          value={budget}
                          onChange={(e) => {
                            setBudget(e.target.value)
                            select(0)
                          }}
                        />
                      </label>
                      <label className="field">
                        Размер
                        <input
                          value={size}
                          maxLength={16}
                          placeholder="Любой"
                          onChange={(e) => {
                            setSize(e.target.value)
                            select(0)
                          }}
                        />
                      </label>
                    </div>
                    {(category === 'shoes' ? v.profile.shoeSize : v.profile.size) && (
                      <button
                        className="text-link"
                        onClick={() =>
                          setSize(category === 'shoes' ? v.profile.shoeSize : v.profile.size)
                        }
                      >
                        Мой размер · {category === 'shoes' ? v.profile.shoeSize : v.profile.size}
                      </button>
                    )}
                    {!showing && v.items.length > 0 && (
                      <button
                        className="primary full mt"
                        onClick={() => {
                          request(true)
                          time(Date.now())
                        }}
                      >
                        Найти в магазинах <ShoppingBag size={18} />
                      </button>
                    )}
                    {showing && !suggestion && sync !== 'loading' && v.items.length > 0 && (
                      <p className="intro mt">
                        {presented
                          ? 'Товар скрыт или не подходит по условиям. Новых предложений в этом просмотре не будет.'
                          : 'Подходящих предложений нет. Покажем только вещи, с которыми можно собрать новый комплект в твоём гардеробе.'}
                      </p>
                    )}
                  </>
                )}
              </>
            )}
          </>
        )}
        {!v.items.length && (
          <div className="shop-note">
            <Info size={20} />{' '}
            <p>Сначала добавь свои вещи. Для сравнения покупки нужен хотя бы один предмет в шкафу.</p>
            <button className="text-link" onClick={() => go('closet')}>
              В гардероб
            </button>
          </div>
        )}
        {garment && (
          <>
            {view === 'local' && offer && (
              <div className="sponsor" ref={sponsor}>
                Реклама · {offer.store}
              </div>
            )}
            <div className="product-row">
              <span className="thumb">
                <ItemImage item={garment} />
              </span>
              <div className="grow">
                <b>{view === 'local' ? offer?.title : garment.name}</b>
                <small>
                  {offer
                    ? offer.price +
                      ' ' +
                      offer.currency +
                      ' · ' +
                      offer.size +
                      ' · изображение для примера'
                    : 'Возможное дополнение'}
                </small>
              </div>
            </div>
            {!['extra', 'shoes'].includes(garment.slot) && (
              <button
                className="text-link"
                onClick={() =>
                  open({
                    kind: 'chart',
                    body: v.profile,
                    slot: garment.slot,
                    pick: (size) => {
                      if (view === 'local') {
                        setSize(size)
                        select(0)
                      } else pick({ ...garment, size })
                    },
                  })
                }
              >
                <Ruler size={18} />{' '}
                {garment.size ? 'Для примерки · ' + garment.size : 'Сверить с таблицей марки'}
              </button>
            )}
            {view === 'test' && !test?.analogue && <small>Вещь пока не сохранена в шкафу.</small>}
            {view === 'test' && test?.analogue && (
              <div className="shop-note">
                <b>Похожая вещь уже есть</b>
                <p>{test.analogue.name}. Проверь её перед покупкой.</p>
              </div>
            )}
            {outfit ? (
              <>
                <div className="look-hero">
                  <Collage items={outfit.pieces} small />
                </div>
                <div className="shop-pager">
                  {looks.length > 1 && (
                    <IconButton
                      label="Предыдущее сочетание"
                      onClick={() => select((position + looks.length - 1) % looks.length)}
                    >
                      <ChevronLeft />
                    </IconButton>
                  )}
                  <b>
                    Сочетание {position + 1} из {looks.length}
                  </b>
                  {looks.length > 1 && (
                    <IconButton
                      label="Следующее сочетание"
                      onClick={() => select((position + 1) % looks.length)}
                    >
                      <ChevronRight />
                    </IconButton>
                  )}
                </div>
                <p className="muted">
                  {outfit.pieces
                    .filter((i) => i.id !== 'new-' + garment.id)
                    .map((i) => i.name)
                    .join(' · ')}
                </p>
              </>
            ) : (
              v.items.length > 0 && (
                <p className="intro mt">{test?.reason || 'Для текущих планов эта вещь не подходит.'}</p>
              )
            )}
            {view === 'test' && v.items.length > 0 && (
              <button
                className="text-link"
                onClick={() => open({ kind: 'context', onSave: (day) => patch((s) => ({ ...s, day })) })}
              >
                Изменить планы и погоду
              </button>
            )}
            {view === 'local' && offer && (
              <>
                <p className="mt">
                  {offer.city} · {offer.district} · {offer.address}
                </p>
                <small>
                  Размер {offer.size} по данным магазина, обновлено{' '}
                  {Math.max(0, Math.floor((at - Date.parse(offer.observed)) / 60000))} мин назад. Бронь
                  не оформлена.
                </small>
                {
                  <button className="primary full mt" onClick={() => void checkStock(offer)}>
                    Уточнить у магазина <ArrowUpRight size={18} />
                  </button>
                }
                <div className="trend-actions">
                  <button className="text-link" onClick={() => hide(offer)}>
                    Скрыть предложение
                  </button>
                  {!reported && (
                    <button
                      className="text-link"
                      onClick={() => {
                        flag(true)
                        patch((s) => track(s, 'stock_mismatch'))
                        hide(offer)
                      }}
                    >
                      Вещи нет в магазине
                    </button>
                  )}
                </div>
              </>
            )}
          </>
        )}
        {reported && view === 'local' && (
          <small>Предложение скрыто. Сообщение магазину не отправляется.</small>
        )}
        <ErrorText message={error} />
      </div>
      {view === 'test' && selected && (
        <div className="drawer-footer">
          <button className="primary" onClick={() => keep(selected)}>
            У меня есть такая вещь <Check size={18} />
          </button>
        </div>
      )}
    </SheetFrame>
  )
}
