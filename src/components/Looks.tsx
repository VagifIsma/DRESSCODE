import { useState, useRef, lazy, Suspense } from 'react'
import {
  ArrowRight,
  ImageDown,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react'
import { displayDate, itemCount, plusDay, type Look, type Wear } from '../domain/model'
import { named } from '../domain/catalog'
import { recordWear, resetSelection, bookmark } from '../domain/decisions'
import {
  blockedBy,
  identity,
  recommend,
  signature,
  validateSelection,
  validParts,
} from '../domain/stylist'
import { Chips, Collage, Empty, IconButton, Mini, SheetFrame, ItemImage } from './common'
import { useApp } from './controller'

const wearLabels = {
  planned: 'В планах',
  worn: 'Надето',
  changed: 'С изменениями',
  skipped: 'Не надето',
}
function Calendar({ date, setDate }: { date: string; setDate: (s: string) => void }) {
  const { v, open } = useApp()
  const dates = Array.from({ length: 7 }, (_, i) => plusDay(date, i - 6))
  return (
    <div className="calendar">
      <IconButton label="Предыдущая неделя" onClick={() => setDate(plusDay(date, -7))}>
        <ChevronLeft />
      </IconButton>
      {dates.map((d) => {
        const w = v.diary.find((row) => row.date === d)
        return (
          <button
            key={d}
            className={(d === v.day.date ? 'current ' : '') + (w ? w.status : '')}
            aria-label={displayDate(d) + (w ? ', ' + wearLabels[w.status] : '')}
            onClick={() => (w ? open({ kind: 'look', look: w }) : setDate(d))}
          >
            <span>{new Date(d + 'T12:00:00').toLocaleDateString('ru', { weekday: 'short' })}</span>
            <b>{Number(d.slice(-2))}</b>
            <i />
          </button>
        )
      })}
      <IconButton
        label="Следующая неделя"
        disabled={date >= v.day.date}
        onClick={() => {
          const end = plusDay(date, 7)
          setDate(end > v.day.date ? v.day.date : end)
        }}
      >
        <ChevronRight />
      </IconButton>
    </div>
  )
}
export function Looks({ initial }: { initial?: 'saved' | 'diary' }) {
  const { v, open, go } = useApp()
  const [filter, set] = useState<'saved' | 'diary'>(initial ?? (v.diary.length ? 'diary' : 'saved'))
  const [date, setDate] = useState(v.day.date)
  const diary = filter === 'diary'
  const all: (Look | Wear)[] = diary
    ? v.diary
        .filter((w) => w.date <= date && w.date >= plusDay(date, -6))
        .sort((a, b) => b.date.localeCompare(a.date))
    : v.saved
  const days = v.diary.filter((w) => w.status === 'worn' || w.status === 'changed')
  return (
    <section className="page subpage">
      <div className="section-title">
        <div>
          <div className="eyebrow">Личная коллекция</div>
          <h1>Образы</h1>
        </div>
        <div className="title-actions">
          <button className="outline" onClick={() => open({ kind: 'shop' })}>
            <ShoppingBag size={19} /> Чем дополнить?
          </button>
          {v.items.length ? (
            <button className="primary" onClick={() => open({ kind: 'compose' })}>
              <Plus size={18} /> Собрать образ
            </button>
          ) : (
            <button className="primary" onClick={() => go('today')}>
              К образу дня <ArrowRight size={21} />
            </button>
          )}
        </div>
      </div>
      <div className="look-tabs">
        <Chips
          options={{ saved: 'Избранное · ' + v.saved.length, diary: 'Дневник' }}
          value={filter}
          change={set}
          label="Коллекция"
        />
        {diary && <span className="muted">Дней с отметкой о носке — {days.length}</span>}
      </div>
      {diary && (
        <div className="calendar-block">
          <div className="calendar-caption">
            <CalendarDays size={20} /> {displayDate(plusDay(date, -6), 'short')} —{' '}
            {displayDate(date, 'short')}
            {date !== v.day.date && (
              <button className="text-link" onClick={() => setDate(v.day.date)}>
                К сегодня
              </button>
            )}
          </div>
          <Calendar date={date} setDate={setDate} />
        </div>
      )}
      {!all.length ? (
        <Empty
          title={diary ? 'Запиши первый выход' : 'Сохрани любимое сочетание'}
          copy={
            diary
              ? 'Выбери образ на сегодня и нажми «Надену». После выхода можно отметить, что удалось надеть.'
              : 'Нажми на сердце рядом со своим образом, чтобы вернуться к нему в любой момент.'
          }
        >
          <button className="text-link" onClick={() => go('today')}>
            Подобрать образ <ArrowRight size={18} />
          </button>
        </Empty>
      ) : (
        <div className="looks-grid">
          {all.map((l) => {
            const ids = 'status' in l ? (l.actual ?? l.items) : l.items
            const items = named(ids, v.items)
            return (
              <article className="look-card" key={l.id}>
                <button className="look-open" onClick={() => open({ kind: 'look', look: l })}>
                  <div className="look-art">
                    {items.length ? <Collage items={items} small /> : <span>Вещи удалены</span>}
                  </div>
                  <div className="look-caption">
                    <h2>{l.title}</h2>
                    <ArrowRight size={20} />
                  </div>
                  <span className="muted">
                    {displayDate(l.date)} ·{' '}
                    {items.length !== ids.length ? 'Неполный образ' : itemCount(items.length)}
                    {'status' in l ? ' · ' + wearLabels[l.status] : ''}
                  </span>
                </button>
                {'status' in l && (
                  <button className="text-link" onClick={() => open({ kind: 'worn', id: l.id })}>
                    {l.status === 'planned' ? 'Удалось надеть?' : 'Изменить отметку'}
                  </button>
                )}
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
const PrintLook = lazy(() => import('./PrintLook'))
export function LookDetails({ look }: { look: Look | Wear }) {
  const { v, patch, go, open, close, notify, edition } = useApp()
  const artwork = useRef<HTMLDivElement>(null)
  const entry = v.diary.find((d) => d.id === look.id)
  const ids = entry?.actual ?? look.items
  const pieces = named(ids, v.items)
  const ok = validateSelection(v, ids)
  const saved = v.saved.some((s) => signature(s.items) === identity(pieces))
  const missing = ids.length - pieces.length
  const repeat = () => {
    if (ok) {
      patch((s) => ({
        ...s,
        day: { ...resetSelection(s.day), selectionOrigin: 'saved', selected: ids },
      }))
      go('today')
      return
    }
    const keep = pieces.filter((i) => !blockedBy(i, v.day, v.profile)).map((i) => i.id)
    const pins = [...new Set([...v.day.pinned, ...keep])]
    const day = { ...resetSelection(v.day), pinned: pins }
    const answer = recommend({ ...v, day }, edition)
    if (!answer.looks.length) {
      open({
        kind: 'confirm',
        title: 'Не все вещи доступны',
        text: answer.gap ?? 'Добавь подходящую замену.',
        button: 'К гардеробу',
        action: () => go('closet'),
      })
      return
    }
    patch((s) => ({
      ...s,
      day: {
        ...resetSelection(s.day),
        selectionOrigin: 'saved',
        selected: answer.looks[0].pieces.map((i) => i.id),
      },
    }))
    go('today')
    notify('Образ обновлён с учётом сегодняшних планов')
  }
  const remove = () =>
    open({
      kind: 'confirm',
      title: entry ? 'Удалить запись?' : 'Убрать из избранного?',
      text: 'Вещи останутся в гардеробе.',
      button: 'Удалить',
      danger: true,
      action: () => {
        patch((s) =>
          entry
            ? { ...s, diary: s.diary.filter((d) => d.id !== entry.id) }
            : { ...s, saved: s.saved.filter((d) => d.id !== look.id) },
        )
        go('looks')
      },
    })
  return (
    <SheetFrame title={look.title}>
      <div className="drawer-body">
        <p className="intro">
          {displayDate(look.date)}
          {entry ? ' · ' + wearLabels[entry.status] : ''}
        </p>
        {pieces.length > 0 && (
          <div className="look-hero" ref={artwork}>
            <Collage items={pieces} small />
          </div>
        )}
        {missing > 0 && <p className="error">Некоторых вещей уже нет в гардеробе.</p>}
        {pieces.map((i) => (
          <button
            key={i.id}
            className="product-row"
            onClick={() => open({ kind: 'wardrobeItem', id: i.id })}
          >
            <span className="thumb">
              <ItemImage item={i} />
            </span>
            <span className="grow">
              {i.name}
              <small>{blockedBy(i, v.day, v.profile)}</small>
            </span>
            <ChevronRight size={20} />
          </button>
        ))}
        {entry && (
          <button className="row" onClick={() => open({ kind: 'worn', id: entry.id })}>
            <CalendarDays size={18} />
            <span className="grow">Отметить носку</span>
            <ChevronRight size={20} />
          </button>
        )}
        {entry && !missing && (
          <button
            className="row"
            onClick={() => {
              patch((s) => bookmark(s, pieces, look.title))
              notify(saved ? 'Убрали из избранного' : 'В избранном')
              close()
            }}
          >
            <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
            <span className="grow">{saved ? 'Убрать из избранного' : 'В избранное'}</span>
          </button>
        )}
        {!!pieces.length && !missing && (
          <button
            className="row"
            onClick={() => {
              if (artwork.current)
                open({
                  kind: 'custom',
                  title: 'Карточка образа',
                  body: (
                    <Suspense fallback={<div className="drawer-body">Подготовка…</div>}>
                      <PrintLook target={artwork.current} items={pieces} title={look.title} />
                    </Suspense>
                  ),
                })
            }}
          >
            <ImageDown size={19} />
            <span className="grow">Сохранить картинкой</span>
            <ChevronRight size={18} />
          </button>
        )}
        {pieces.length > 0 && (
          <button className="row" onClick={() => open({ kind: 'compose', initial: ids })}>
            <Plus size={19} />
            <span className="grow">Собрать похожий</span>
            <ChevronRight size={18} />
          </button>
        )}
        <button className="text-link mt" onClick={remove}>
          <Trash2 size={18} />
          Удалить
        </button>
      </div>
      <div className="drawer-footer">
        <button className="primary" onClick={repeat}>
          {ok ? 'Выбрать на сегодня' : 'Найти замену на сегодня'}
          <ArrowRight />
        </button>
      </div>
    </SheetFrame>
  )
}
export function Worn({ id }: { id: string }) {
  const { v, patch, notify, go } = useApp()
  const w = v.diary.find((x) => x.id === id)
  const [status, choose] = useState<Wear['status']>(w?.status ?? 'planned')
  const [actual, setActual] = useState(w?.actual ?? w?.items ?? [])
  const [feeling, setFeeling] = useState(w?.feedback)
  const [area, setArea] = useState<NonNullable<Wear['feedbackArea']>>(w?.feedbackArea ?? 'whole')
  const thermal =
    (feeling === 'cold' || feeling === 'hot') && (status === 'worn' || status === 'changed')
  if (!w) return null
  const changing = status === 'changed'
  const rows = named(changing ? actual : w.items, v.items)
  const unchanged = signature(actual) === signature(w.items)
  const valid = !changing || (!unchanged && validParts(rows, { ...v.day, outside: 'short' }))
  function selectItem(id: string) {
    if (actual.includes(id)) {
      setActual(actual.filter((i) => i !== id))
      return
    }
    const slot = v.items.find((i) => i.id === id)!.slot
    const left = rows.filter(
      (i) =>
        i.slot !== slot &&
        !(slot === 'one' && ['top', 'bottom'].includes(i.slot)) &&
        !(i.slot === 'one' && ['top', 'bottom'].includes(slot)),
    )
    setActual([...left.map((i) => i.id), id])
  }
  function submit() {
    patch((s) => {
      const next = recordWear(s, id, status, changing ? rows.map((i) => i.id) : undefined)
      return {
        ...next,
        diary: next.diary.map((item) =>
          item.id === id
            ? {
                ...item,
                feedback: status === 'planned' ? undefined : feeling,
                feedbackArea: thermal ? area : undefined,
              }
            : item,
        ),
      }
    })
    go('looks')
    notify('Дневник обновлён')
  }
  return (
    <SheetFrame title="Удалось надеть?">
      <div className="drawer-body">
        <p className="intro">
          {displayDate(w.date)} · {w.title}
        </p>
        {rows.length > 0 && (
          <div className="look-hero">
            <Collage items={rows} small />
          </div>
        )}
        <Chips
          label="Что надели"
          options={{ worn: 'Да, носил', changed: 'Изменил', skipped: 'Нет', planned: 'В планах' }}
          value={status}
          change={(s) => {
            choose(s)
            setFeeling(undefined)
            setArea('whole')
          }}
        />
        {changing && (
          <>
            <h3>Что было на тебе?</h3>
            <p className="intro">
              Выбери свой итоговый комплект. Новая вещь заменит предыдущую из той же категории.
            </p>
            <div className="mini-grid">
              {v.items.map((i) => (
                <Mini
                  key={i.id}
                  item={i}
                  selected={actual.includes(i.id)}
                  action={() => selectItem(i.id)}
                />
              ))}
            </div>
            {!v.items.length && (
              <button className="outline" onClick={() => go('closet')}>
                <Plus /> Добавить вещи
              </button>
            )}
          </>
        )}
        {status !== 'planned' && (
          <>
            <h3>{status === 'skipped' ? 'Что помешало?' : 'Как ощущения?'}</h3>
            <Chips
              label="Ощущения"
              options={
                {
                  ...(status !== 'skipped' ? { good: 'Комфортно' } : {}),
                  cold: 'Холодно',
                  hot: 'Жарко',
                  formal: 'Нарядно',
                  style: 'Не мой стиль',
                } as Record<NonNullable<Wear['feedback']>, string>
              }
              value={feeling}
              change={(x) => setFeeling(x === feeling ? undefined : x)}
            />
            {thermal && (
              <>
                <h3>Что стоит изменить?</h3>
                <Chips
                  label="Что стоит изменить"
                  options={{ whole: 'Весь образ', feet: 'Обувь', upper: 'Верх и слои' }}
                  value={area}
                  change={setArea}
                />
                <p className="muted mt">Учтём в похожий день. Отметку можно изменить в дневнике.</p>
              </>
            )}
          </>
        )}
      </div>
      <div className="drawer-footer stack">
        {!valid && (
          <small>{unchanged ? 'Выбери хотя бы одну другую вещь.' : 'Добавь основу и обувь.'}</small>
        )}
        <button className="primary" disabled={!valid} onClick={submit}>
          Сохранить <Check />
        </button>
      </div>
    </SheetFrame>
  )
}
