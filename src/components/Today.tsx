import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Heart,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  CloudOff,
  CalendarCheck,
  ChevronRight,
} from 'lucide-react'
import { demo, named, library } from '../domain/catalog'
import {
  condition,
  displayDate,
  itemCount,
  staleWeather,
  track,
  type Garment,
  type Vault,
} from '../domain/model'
import { bookmark, plan, resetSelection } from '../domain/decisions'
import { identity, recommend, signature, titleOf } from '../domain/stylist'
import { useApp } from './controller'
import { Collage, Empty, IconButton, WeatherIcon } from './common'

function Pager({ index, count, shift }: { index: number; count: number; shift: (i: number) => void }) {
  if (count < 2) return null
  const n = (i: number) => String(i).padStart(2, '0')
  return (
    <div className="pager">
      <IconButton label="Предыдущий образ" onClick={() => shift((index + count - 1) % count)}>
        <ArrowLeft size={24} />
      </IconButton>
      <span className="digits" aria-label={'Образ ' + (index + 1) + ' из ' + count}>
        {n(index + 1)} <span className="bar" /> <span>{n(count)}</span>
      </span>
      <IconButton label="Следующий образ" onClick={() => shift((index + 1) % count)}>
        <ArrowRight size={24} />
      </IconButton>
    </div>
  )
}
export function Today() {
  const { v, patch, go, open, notify, startTime, edition } = useApp()
  const example = !v.items.length
  const [index, setIndex] = useState(0),
    [edited, setEdited] = useState<Garment[]>()
  const [lastState, remember] = useState(v.day)
  if (lastState !== v.day) {
    remember(v.day)
    setIndex(0)
    setEdited(undefined)
  }
  const curated = example && !v.day.custom
  const answer = useMemo(
    () => (curated ? null : recommend(example ? { ...v, items: library } : v, edition)),
    [curated, example, v, edition],
  )
  const position = curated ? index : Math.min(index, Math.max(0, (answer?.looks.length ?? 1) - 1))
  const sample = demo(position)
  const choice = answer?.looks[position]
  const items =
    example && edited ? edited : curated ? named(sample.ids, sample.state.items) : (choice?.pieces ?? [])
  const key = identity(items)
  const count = curated ? sample.count : (answer?.looks.length ?? 0)
  const day = curated ? sample.state.day : v.day
  const w = day.weather
  const saved = v.saved.some((l) => signature(l.items) === key)
  const planOfDay = v.diary.find((l) => l.date === day.date)
  const planned = planOfDay && planOfDay.status !== 'skipped' && signature(planOfDay.items) === key
  const pending = v.diary.filter((l) => l.date < day.date && l.status === 'planned').pop()
  const title = curated ? sample.title : titleOf(day)
  const why = edited
    ? 'Посмотри, как новая вещь сочетается с остальными. Выбери похожие вещи из своего шкафа.'
    : curated
      ? sample.reason
      : choice?.reason
  const stale = staleWeather(w)
  const unset = !curated && w.manual && (!day.custom || w.confirmed === false)
  const swipe = useRef<{ x: number; y: number } | undefined>(undefined)
  const [showList, setList] = useState(false)
  const [recorded, setRecorded] = useState(false)
  useEffect(() => {
    if (example || recorded || !v.profile.analytics) return
    setRecorded(true)
    patch((s) =>
      track(
        track(s, 'choice_started'),
        choice
          ? s.metrics.some((m) => m.name === 'first_outfit_seen')
            ? 'outfit_seen'
            : 'first_outfit_seen'
          : 'no_match',
        { count: answer?.count },
      ),
    )
  }, [example, recorded, v.profile.analytics, choice, answer?.count, patch])
  const shift = (pos: number) => {
    setIndex(pos)
    setEdited(undefined)
    setList(false)
  }
  const context = () => open({ kind: 'context' })
  const setup = (initial?: string[]) => {
    patch((s) => track(s, 'setup_started'))
    open({ kind: 'pick', initial, saveAs: initial ? title : undefined })
  }
  const swap = (i?: Garment) => {
    if (!example) patch((s) => track(s, 'swap_requested'))
    open({
      kind: 'swap',
      pieces: items,
      focus: i?.id,
      example,
      onSelect: example ? setEdited : undefined,
    })
  }
  const like = () => {
    if (example) {
      setup(items.map((i) => i.id))
      return
    }
    if (!patch((s) => bookmark(s, items))) return
    notify(saved ? 'Убрали из избранного' : 'Образ в избранном', () => go('looks', 'saved'), 'Открыть')
  }
  const choose = () => {
    if (example) {
      setup()
      return
    }
    if (planned) {
      open({ kind: 'worn', id: planOfDay.id })
      return
    }
    function save() {
      if (!patch((s) => plan(s, items, Math.round(performance.now() - startTime)))) return
      notify('План на сегодня сохранён', () => go('looks', 'diary'), 'Дневник')
    }
    if (planOfDay && planOfDay.status !== 'skipped') {
      open({
        kind: 'confirm',
        title: 'Сменить образ на сегодня?',
        text: 'Запись за сегодня в дневнике будет заменена новым комплектом.',
        button: 'Сменить образ',
        action: save,
      })
    } else save()
  }
  if (!items.length) {
    return (
      <section className="page gap-page">
        <div className="eyebrow">Сегодня · {displayDate(day.date)}</div>
        <Empty title="Соберём другой образ" copy={answer?.gap ?? 'Нужно добавить вещи в гардероб.'}>
          <div className="actions">
            {answer?.conflict && (
              <button
                className="primary"
                onClick={() => patch((s) => ({ ...s, day: { ...resetSelection(s.day), pinned: [] } }))}
              >
                Открепить вещи
              </button>
            )}
            {day.rejected.length > 0 && (
              <button
                className="outline"
                onClick={() => patch((s) => ({ ...s, day: resetSelection(s.day) }))}
              >
                Вернуть пропущенные
              </button>
            )}
            <button className="primary" onClick={() => setup()}>
              Добавить вещи <Plus />
            </button>
            <button className="outline" onClick={context}>
              Изменить условия
            </button>
            <button className="outline" onClick={() => go('ideas')}>
              Смотреть идеи образов
            </button>
            <button className="text-link" onClick={() => go('map')}>
              Магазины рядом
            </button>
            {v.profile.avoidFits?.length ||
            v.profile.avoidMaterials?.length ||
            v.profile.exclude.length ? (
              <button className="text-link" onClick={() => open({ kind: 'preferences' })}>
                Мой стиль
              </button>
            ) : null}
            <button className="text-link" onClick={() => go('closet')}>
              Проверить гардероб
            </button>
          </div>
        </Empty>
      </section>
    )
  }
  return (
    <section className="today page" aria-label="Выбор образа">
      {!example && pending && (
        <button className="pending" onClick={() => open({ kind: 'worn', id: pending.id })}>
          <CalendarCheck size={18} />
          {displayDate(pending.date)} · Удалось надеть образ?
          <ChevronRight size={18} />
        </button>
      )}
      <div className={showList ? 'spread with-items' : 'spread'}>
        <div className="editorial">
          <div className="editorial-top">
            <span className="eyebrow">
              <span className="red-rule" />
              {example ? 'Пример образа' : 'Из гардероба'}
            </span>
            <IconButton
              label={
                example
                  ? 'Выбрать вещи этого образа'
                  : saved
                    ? 'Убрать из избранного'
                    : 'Сохранить образ'
              }
              onClick={like}
              className="save-look"
              pressed={!example && saved}
            >
              <Heart size={26} fill={saved ? 'currentColor' : 'none'} />
            </IconButton>
          </div>
          <div
            className="artboard"
            key={key}
            onTouchStart={(e) => {
              const t = e.touches[0]
              swipe.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : undefined
            }}
            onTouchCancel={() => {
              swipe.current = undefined
            }}
            onTouchEnd={(e) => {
              const start = swipe.current
              swipe.current = undefined
              if (!start || count < 2) return
              const t = e.changedTouches[0],
                dx = t.clientX - start.x,
                dy = t.clientY - start.y
              if (Math.abs(dx) > Math.max(52, Math.abs(dy) * 1.8))
                shift((position + (dx < 0 ? 1 : -1) + count) % count)
            }}
          >
            <Collage items={items} pins={day.pinned} pick={swap} />
          </div>
          <div className={count > 1 ? 'edit-nav' : 'edit-nav solo'}>
            <Pager index={position} count={count} shift={shift} />
            <button className="item-toggle" onClick={() => setList(!showList)} aria-expanded={showList}>
              {itemCount(items.length)} <ChevronDown size={15} />
            </button>
          </div>
          {showList && (
            <div className="composition">
              {items.map((i) => (
                <button key={i.id} onClick={() => swap(i)}>
                  {i.name}
                  <RefreshCw size={15} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="story">
          <div className="weather-line">
            <button
              className="weather"
              onClick={() => open({ kind: 'context', weatherFirst: true })}
              title="Погода и планы на день"
            >
              {stale ? <CloudOff /> : <WeatherIcon weather={w} />}
              <span>{curated ? 'Баку' : unset ? 'Погода' : (w.place?.city ?? 'Вручную')}</span>
              {unset ? null : !stale ? (
                <>
                  <b>{w.temp}°</b>
                  <span className="dot" /> <span>{condition[w.sky]}</span>
                </>
              ) : (
                <span>Обновить погоду</span>
              )}
              <ChevronDown size={16} />
              <span className="sr-only">Погода и планы на день</span>
            </button>
            {!example && (
              <button
                className="text-link ask-for-day"
                onClick={() => open({ kind: 'context', story: true })}
              >
                Что надеть? <SlidersHorizontal size={18} />
              </button>
            )}
          </div>
          <div className="headline" aria-live="polite" aria-atomic="true">
            <h1
              className={
                title.length > 18
                  ? 'long-title'
                  : title === 'На каждый день' || title.includes('трениров')
                    ? 'medium-title'
                    : ''
              }
            >
              {title === 'В офис и на ужин' ? (
                <>
                  В офис <br />и на ужин
                </>
              ) : (
                title
              )}
            </h1>
            <span className="dash" />
            <p>
              {stale
                ? 'Прогноз устарел. Проверь погоду перед выходом.'
                : unset
                  ? (why ?? 'Подбор из твоего гардероба.')
                  : why}
            </p>
          </div>
          {!example && day.mode === 'bold' && (
            <div className="trend-feedback">
              <span>{choice?.trend?.title || 'Подходят привычные сочетания'}</span>
              <button
                className="text-link"
                onClick={() =>
                  patch((s) => ({
                    ...s,
                    day: {
                      ...resetSelection(s.day),
                      selected: s.day.beforeBold ?? [],
                      mode: 'classic',
                      beforeBold: undefined,
                    },
                  }))
                }
              >
                Как обычно
              </button>
            </div>
          )}
          <div className="calls">
            <button className="primary main-action" onClick={choose}>
              {example
                ? 'Выбрать свои вещи'
                : planned
                  ? planOfDay.status === 'planned'
                    ? 'Надену · отметить носку'
                    : 'В дневнике'
                  : 'Надену'}
              {planned ? <Check /> : <ArrowRight />}
            </button>
            <button className="outline" onClick={() => swap()}>
              Заменить вещь <RefreshCw size={19} />
            </button>
          </div>
          <div className="story-foot">
            {example ? (
              <button className="text-link" onClick={() => open({ kind: 'photo' })}>
                Добавить по фото
              </button>
            ) : (
              <>
                <button className="text-link" onClick={context}>
                  Планы и погода
                </button>
                <button className="text-link" onClick={() => go('map')}>
                  Магазины рядом
                </button>
                <button
                  className="text-link"
                  onClick={() =>
                    patch((s: Vault) => ({
                      ...s,
                      day: {
                        ...s.day,
                        selected: [],
                        selectionOrigin: undefined,
                        rejected: [...s.day.rejected, key].slice(-50),
                      },
                    }))
                  }
                >
                  Не мой стиль
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
