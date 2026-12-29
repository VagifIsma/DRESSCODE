import { matchWanted } from '../domain/requests'
import { useState } from 'react'
import {
  ArrowRight,
  Camera,
  Plus,
  Check,
  Search,
  X,
  Pin,
  PinOff,
  WashingMachine,
  Clock,
  MapPin,
  ArrowLeft,
} from 'lucide-react'
import { library, suggestedName, fromTemplate, demo } from '../domain/catalog'
import { type Garment, colors, itemCount, slots, track, type Slot } from '../domain/model'
import { bookmark, resetSelection, changeAvailability } from '../domain/decisions'
import { swaps, blockedBy, withoutPiece, validateSelection } from '../domain/stylist'
import { Chips, ItemImage, Mini, SheetFrame, IconButton, Row } from './common'
import { type Sheet, useApp } from './controller'

export function Pick({ initial = [], saveAs }: { initial?: string[]; saveAs?: string }) {
  const { v, patch, open, notify, go, session } = useApp()
  const [chosen, setChosen] = useState(initial)
  const [before] = useState(v.items.length)
  const liked =
    saveAs && chosen.length === initial.length && chosen.every((id) => initial.includes(id))
      ? saveAs
      : undefined
  const [filter, setFilter] = useState<'all' | Slot>('all')
  const [q, setQuery] = useState('')
  const list = library.filter(
    (i) =>
      (filter === 'all' || i.slot === filter) &&
      [i.name, colors[i.color][0], slots[i.slot]]
        .join(' ')
        .toLocaleLowerCase()
        .includes(q.trim().toLocaleLowerCase()),
  )
  const toggle = (id: string) =>
    setChosen((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))
  const selected = library.filter((i) => chosen.includes(i.id))
  const all = [...v.items.filter((i) => i.status === 'ready'), ...selected]
  const has = (slot: Slot) => all.some((i) => i.slot === slot)
  const needsBase = !(has('one') || (has('top') && has('bottom')))
  const need = needsBase
    ? has('top')
      ? 'Добавь низ'
      : has('bottom')
        ? 'Добавь верх'
        : 'Выбери верх и низ или платье'
    : has('shoes')
      ? ''
      : 'Добавь обувь'
  async function add() {
    const newItems = selected.map(fromTemplate)
    if (!newItems.length) {
      go(need ? 'closet' : 'today')
      return
    }
    if (
      !patch((s) => {
        const next = track(
          {
            ...s,
            items: [...newItems, ...s.items],
            day: matchWanted(resetSelection(s.day), [...newItems, ...s.items]),
          },
          need ? 'item_confirmed' : 'base_ready',
          { count: newItems.length },
        )
        return liked
          ? bookmark(
              { ...next, day: { ...next.day, selected: newItems.map((i) => i.id) } },
              newItems,
              liked,
            )
          : next
      }) ||
      !(await session.flush())
    )
      return
    if (need) {
      go('closet')
      notify('В шкафу ещё ' + itemCount(newItems.length))
      return
    }
    go('today')
    if (liked) notify('Вещи в шкафу, образ в избранном', () => go('looks', 'saved'), 'Открыть')
  }
  return (
    <SheetFrame wide title={v.items.length ? 'Добавить вещи' : 'Что есть в шкафу?'}>
      <div className="drawer-body pick-body">
        <p className="intro">
          {liked
            ? 'Если эти вещи есть в твоём шкафу, добавим их и сохраним комплект в избранном.'
            : 'Выбери похожие на свои вещи. Название, цвет и посадку можно изменить в гардеробе.'}
        </p>
        <div className="pick-tools">
          <button className="outline" onClick={() => open({ kind: 'photo', returnToPicker: true })}>
            <Camera />
            По фото
          </button>
          <button className="outline" onClick={() => open({ kind: 'manual', returnToPicker: true })}>
            <Plus />
            Вручную
          </button>
          <label className="search">
            <Search size={18} />
            <input
              placeholder="Найти вещь"
              aria-label="Найти вещь"
              value={q}
              onChange={(e) => setQuery(e.target.value)}
            />
            {q && (
              <button type="button" aria-label="Очистить поиск" onClick={() => setQuery('')}>
                <X size={18} />
              </button>
            )}
          </label>
        </div>
        <Chips options={{ all: 'Все', ...slots }} value={filter} change={setFilter} label="Категория" />
        <div className="mini-grid pick-grid">
          {list.map((i) => (
            <Mini
              item={i}
              selected={chosen.includes(i.id)}
              key={i.id}
              action={() => toggle(i.id)}
              caption={v.items.some((x) => x.asset === i.asset) ? 'Уже есть в шкафу' : undefined}
            />
          ))}
        </div>
        {!list.length && (
          <div className="empty-list">
            Ничего не нашли.{' '}
            <button
              className="text-link"
              onClick={() => {
                setQuery('')
                setFilter('all')
              }}
            >
              Сбросить фильтры
            </button>
          </div>
        )}
      </div>
      <div className="drawer-footer pick-footer">
        <div aria-live="polite">
          <b>
            {chosen.length
              ? itemCount(chosen.length)
              : v.items.length > before
                ? 'Добавлено · ' + (v.items.length - before)
                : 'Выбери вещи'}
          </b>
          <small>{need || 'Можно собрать образ'}</small>
        </div>
        <button
          className="primary"
          onClick={add}
          disabled={session.saving || (!chosen.length && before === v.items.length)}
        >
          {liked ? 'Сохранить образ' : need ? 'В гардероб' : 'Собрать образ'}
          <ArrowRight size={21} />
        </button>
      </div>
    </SheetFrame>
  )
}

export function Swap({ sheet }: { sheet: Extract<Sheet, { kind: 'swap' }> }) {
  const { v, patch, close, go, open, nearby, notify, edition } = useApp()
  const { pieces, example, onSelect } = sheet
  const [id, focus] = useState(sheet.focus)
  const item = pieces.find((i) => i.id === id)
  const source = example
    ? { ...demo(0).state, ...(v.day.custom ? { day: v.day, profile: v.profile } : {}) }
    : v
  const pin = !!item && v.day.pinned.includes(item.id)
  const options = item ? swaps(source, pieces, item) : []
  const alternative =
    item && !pin && !example && !options.length ? withoutPiece(source, pieces, item, edition) : undefined
  function select(result: Garment[], label: string) {
    const old = pieces.map((i) => i.id)
    const ids = result.map((i) => i.id)
    if (example) onSelect?.(result)
    else if (!validateSelection(v, ids)) {
      close()
      notify('Условия изменились. Проверь образ.')
      return
    } else patch((s) => track({ ...s, day: { ...s.day, selected: ids, rejected: [] } }, 'swap_done'))
    close()
    notify(
      label,
      example
        ? () => onSelect?.(pieces)
        : () =>
            patch((s) =>
              validateSelection(s, old)
                ? { ...s, day: { ...s.day, selected: old, rejected: v.day.rejected } }
                : s,
            ),
      'Отменить',
    )
  }
  function replace(next: Garment) {
    select(
      pieces.map((i) => (i.id === id ? next : i)),
      'Теперь в образе — ' + next.name.toLocaleLowerCase(),
    )
  }
  function togglePin() {
    if (!item) return
    patch((s) => ({
      ...s,
      day: {
        ...s.day,
        pinned: pin ? s.day.pinned.filter((x) => x !== id) : [...s.day.pinned, item.id],
        selected: pieces.map((i) => i.id),
      },
    }))
    close()
    notify(pin ? 'Вещь откреплена' : 'Оставим эту вещь в образе')
  }
  function remove(why: 'wash' | 'today') {
    if (!item) return
    const next: Garment = why === 'wash' ? { ...item, status: 'wash' } : { ...item, skip: v.day.date }
    const { apply, undo } = changeAvailability(item, next, v.day, pieces)
    patch(apply)
    close()
    notify(why === 'wash' ? 'Вещь в стирке' : 'Отложили до завтра', () => patch(undo), 'Отменить')
  }
  return (
    <SheetFrame title={item ? 'Заменить вещь' : 'Что заменить?'}>
      <div className="drawer-body">
        {example && (
          <p className="intro">Это пример. Попробуй заменить вещь, остальные останутся на месте.</p>
        )}
        {!item &&
          pieces.map((i) => (
            <button className="product-row" key={i.id} onClick={() => focus(i.id)}>
              <span className="thumb">
                <ItemImage item={i} />
              </span>
              <span className="grow">
                {i.name}
                <small>{slots[i.slot]}</small>
              </span>
              {v.day.pinned.includes(i.id) ? <Pin size={20} /> : <ArrowRight size={20} />}
            </button>
          ))}
        {item && (
          <>
            <div className="product-row selected-product">
              <IconButton label="К выбору вещи" onClick={() => focus(undefined)}>
                <ArrowLeft size={20} />
              </IconButton>
              <span className="thumb">
                <ItemImage item={item} />
              </span>
              <span className="grow">
                {item.name}
                <small>{slots[item.slot]}</small>
              </span>
              {!example && (
                <IconButton label={pin ? 'Открепить' : 'Закрепить'} onClick={togglePin}>
                  {pin ? <PinOff /> : <Pin />}
                </IconButton>
              )}
            </div>
            {options.length > 0 ? (
              <>
                <h3>Подходящие замены</h3>
                <div className="mini-grid">
                  {options.map((i) => (
                    <Mini key={i.id} item={i} action={() => replace(i)} />
                  ))}
                </div>
              </>
            ) : (
              <div className="empty-list">
                {pin
                  ? 'Вещь закреплена. Открепи её для замены.'
                  : 'Другой подходящей вещи в этой категории нет.'}
                {!pin && (
                  <>
                    <p>
                      {source.items
                        .filter((i) => i.id !== item.id && i.slot === item.slot)
                        .map((i) => [i, blockedBy(i, source.day, source.profile)] as const)
                        .filter(([, r]) => r)
                        .slice(0, 2)
                        .map(([i, r]) => i.name + ' — ' + r + '.')
                        .join(' ')}
                    </p>
                    <button className="text-link" onClick={() => open({ kind: 'pick' })}>
                      Добавить вещи
                    </button>
                  </>
                )}
              </div>
            )}
            {alternative && (
              <Row
                title={alternative.remove ? 'Убрать из образа' : 'Пересобрать без этой вещи'}
                subtitle={alternative.pieces.map((i) => i.name).join(' · ')}
                action={() => select(alternative.pieces, 'Образ обновлён')}
              />
            )}
            {!example && (
              <div className="row-list mt">
                <Row
                  icon={pin ? PinOff : Pin}
                  title={pin ? 'Открепить' : 'Закрепить в образе'}
                  action={togglePin}
                />
                <Row
                  icon={MapPin}
                  title="Найти похожее в Баку"
                  action={() =>
                    nearby(
                      item.asset ||
                        library.find(
                          (x) =>
                            x.name === item.name ||
                            item.name.toLowerCase().includes(suggestedName(x).toLowerCase()),
                        )?.id,
                    )
                  }
                />
                <Row icon={Clock} title="Не сегодня" action={() => remove('today')} />
                <Row icon={WashingMachine} title="В стирке" action={() => remove('wash')} />
              </div>
            )}
          </>
        )}
      </div>
      <div className="drawer-footer">
        <button className="outline" onClick={() => (example ? close() : go('today'))}>
          Оставить как есть <Check size={19} />
        </button>
      </div>
    </SheetFrame>
  )
}
