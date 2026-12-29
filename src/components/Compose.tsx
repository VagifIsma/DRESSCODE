import { useMemo, useState } from 'react'
import { ArrowRight, Check, Heart, Plus, RotateCcw, Search, Shirt } from 'lucide-react'
import { useApp } from './controller'
import { Chips, Collage, ErrorText, Mini, SheetFrame } from './common'
import { type Garment, type Slot, colors, itemCount, slots } from '../domain/model'
import { named } from '../domain/catalog'
import { bookmark, resetSelection } from '../domain/decisions'
import { assist, togglePiece } from '../domain/compose'
import { available, blockedBy, titleOf } from '../domain/stylist'

export default function Compose({ initial }: { initial?: string[] }) {
  const { v, patch, go, open, notify, session, edition } = useApp()
  const [ids, choose] = useState(initial ?? v.day.pinned)
  const [title, setTitle] = useState('')
  const [q, search] = useState(''),
    [category, filter] = useState<Slot | 'all'>('all')
  const [error, warn] = useState('')
  const all = v.items.filter((i) => available(i, v.day))
  const pieces = useMemo(
    () => named(ids, v.items).filter((i) => available(i, v.day)),
    [v.items, v.day, ids],
  )
  const state = useMemo(() => assist(v, pieces, edition), [v, pieces, edition])
  const visible = all.filter(
    (i) =>
      (category === 'all' || category === i.slot) &&
      [i.name, colors[i.color][0], i.brand].join(' ').toLowerCase().includes(q.trim().toLowerCase()),
  )
  const availableSlots = Object.fromEntries(
    Object.entries(slots).filter(([key]) => all.some((i) => i.slot === key)),
  )
  function select(item: Garment) {
    choose(togglePiece(pieces, item).map((g) => g.id))
    warn('')
  }
  async function save(favorite: boolean) {
    if (!state.complete) return
    if (favorite) {
      if (state.saved) {
        go('looks', 'saved')
        return
      }
      if (!patch((s) => bookmark(s, pieces, title.trim() || titleOf(v.day)))) return
    } else {
      if (!state.suited) return
      patch((s) => ({
        ...s,
        day: { ...resetSelection(s.day), selectionOrigin: 'manual', selected: pieces.map((i) => i.id) },
      }))
    }
    if (!(await session.flush())) {
      warn('Не получилось сохранить образ.')
      return
    }
    if (favorite) {
      go('looks', 'saved')
      notify('Образ в избранном')
    } else go('today')
  }
  return (
    <SheetFrame title="Собрать образ" wide>
      <div className="drawer-body composer">
        <div className="builder-preview">
          {pieces.length ? (
            <div className="builder-art">
              <Collage items={pieces} small />
            </div>
          ) : (
            <div className="builder-start">
              <Shirt size={42} />
              <p>Выбери первую вещь</p>
            </div>
          )}
          <div className="builder-tools">
            <div className="eyebrow">{itemCount(pieces.length)}</div>
            {state.next && (
              <button className="text-link" onClick={() => choose(state.next!.map((g) => g.id))}>
                <Plus size={16} /> Дополнить
              </button>
            )}
            {pieces.length > 0 && (
              <button className="text-link" onClick={() => choose([])}>
                <RotateCcw size={15} /> Сбросить
              </button>
            )}
          </div>
          {state.complete && (
            <label className="field">
              Название образа
              <input
                placeholder={titleOf(v.day)}
                value={title}
                maxLength={96}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
          )}
          {!state.complete && !state.issue && (
            <p className="muted">
              Для образа нужны верх, низ и обувь. Можно взять платье вместо верха и низа.
            </p>
          )}
          {state.issue && (
            <div className="builder-problem">
              <p>{state.issue}</p>
              <button
                className="text-link"
                onClick={() => open({ kind: 'context', onSave: (day) => patch((s) => ({ ...s, day })) })}
              >
                Изменить условия
              </button>
              {state.complete && <small>В избранное можно сохранить комплект на другой день.</small>}
            </div>
          )}
        </div>
        <div className="builder-shelf">
          <label className="search">
            <Search size={18} />
            <input
              placeholder="Мои вещи"
              aria-label="Найти в шкафу"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <Chips
            options={{ all: 'Все', ...availableSlots }}
            value={category}
            change={filter}
            label="Категории образа"
          />
          <div className="mini-grid">
            {visible.map((g) => (
              <Mini
                item={g}
                key={g.id}
                selected={ids.includes(g.id)}
                caption={blockedBy(g, v.day, v.profile) || slots[g.slot]}
                action={() => select(g)}
              />
            ))}
          </div>
          {!visible.length && <p className="muted mt">Здесь нет подходящих вещей.</p>}
          {!all.length && (
            <button className="outline mt" onClick={() => open({ kind: 'pick' })}>
              Добавить вещи
            </button>
          )}
        </div>
      </div>
      <div className="drawer-footer builder-buttons">
        <ErrorText message={error} />
        <button
          className="outline"
          disabled={!state.complete || session.saving}
          onClick={() => void save(true)}
        >
          {state.saved ? 'В избранном' : 'Сохранить'}
          {state.saved ? <Check size={19} /> : <Heart size={19} />}
        </button>
        <button
          className="primary"
          disabled={!state.suited || session.saving}
          onClick={() => void save(false)}
        >
          На сегодня <ArrowRight size={19} />
        </button>
      </div>
    </SheetFrame>
  )
}
