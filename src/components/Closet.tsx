import { useState } from 'react'
import {
  ArrowRight,
  Camera,
  ShoppingBag,
  Plus,
  Heart,
  Archive,
  Pin,
  PinOff,
  Search,
  WashingMachine,
  Pencil,
  Trash2,
  Check,
  Clock,
  Undo2,
  X,
  SlidersHorizontal,
} from 'lucide-react'
import { blank, byAsset, illustration, library, shapeNames } from '../domain/catalog'
import {
  type Garment,
  type Slot,
  type Color,
  colors,
  slots,
  statuses,
  fits,
  itemCount,
  keys,
  track,
} from '../domain/model'
import { available } from '../domain/stylist'
import { mergeAngles, forget, updateItem, resetSelection, changeAvailability } from '../domain/decisions'
import { Chips, Empty, IconButton, ItemImage, Mini, Row, SheetFrame, Switch } from './common'
import { useApp } from './controller'

export function Closet() {
  const { v, open, patch, notify } = useApp()
  const [cat, setCat] = useState<'all' | Slot>('all')
  const [q, search] = useState('')
  const [status, setStatus] = useState<'all' | 'fav' | 'ready' | 'wash' | 'archive' | 'skip'>('all')
  const [filters, show] = useState(false)
  const rows = v.items.filter(
    (i) =>
      (cat === 'all' || cat === i.slot) &&
      (status === 'all'
        ? i.status !== 'archive'
        : status === 'ready'
          ? available(i, v.day)
          : status === 'skip'
            ? i.skip === v.day.date
            : status === 'fav'
              ? i.favorite
              : i.status === status) &&
      [i.name, colors[i.color][0], i.brand, i.size, i.material, i.note]
        .join(' ')
        .toLocaleLowerCase()
        .includes(q.trim().toLocaleLowerCase()),
  )
  const add = () => open({ kind: 'pick' })
  const reset = () => {
    search('')
    setCat('all')
    setStatus('all')
  }
  const washing = v.items.filter((i) => i.status === 'wash')
  const restore = () => {
    patch((s) => ({
      ...s,
      items: s.items.map((i) =>
        i.status === 'wash' ? { ...i, status: 'ready', updated: Date.now() } : i,
      ),
    }))
    setStatus('all')
    notify(
      'Вещи снова доступны',
      () => patch((s) => ({ ...s, items: s.items.map((i) => washing.find((x) => x.id === i.id) ?? i) })),
      'Отменить',
    )
  }
  return (
    <section className="page subpage">
      <div className="section-title">
        <div>
          <div className="eyebrow">
            В шкафу · {itemCount(v.items.filter((i) => i.status !== 'archive').length)}
          </div>
          <h1>Гардероб</h1>
        </div>
        <div className="title-actions">
          <button className="outline" onClick={() => open({ kind: 'photo' })}>
            <Camera size={20} />
            По фото
          </button>
          <button className="primary" onClick={add}>
            <Plus size={20} />
            Добавить вещь
          </button>
        </div>
      </div>
      {v.items.length === 0 ? (
        <div className="closet-empty">
          <div className="empty-capsule" aria-hidden="true">
            {['denim', 'oxford', 'sneakers'].map((id) => (
              <ItemImage key={id} item={byAsset[id]} />
            ))}
          </div>
          <Empty
            title="Начни с любимых вещей"
            copy="Для первого образа хватит верха, низа и обуви. Или платья и пары туфель."
          >
            <button className="text-link" onClick={add}>
              Открыть каталог <ArrowRight size={19} />
            </button>
          </Empty>
        </div>
      ) : (
        <>
          <div className="closet-tools">
            <Chips
              options={{ all: 'Все', ...slots }}
              label="Категории вещей"
              value={cat}
              change={setCat}
            />
            <div className="filter-line">
              <label className="search">
                <Search size={18} />
                <input
                  aria-label="Поиск по гардеробу"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                  placeholder="Найти в шкафу"
                />
                {q && (
                  <button aria-label="Очистить поиск" onClick={() => search('')}>
                    <X size={16} />
                  </button>
                )}
              </label>
              <IconButton
                onClick={() => show(!filters)}
                pressed={filters || status !== 'all'}
                label="Фильтры"
              >
                <SlidersHorizontal size={20} />
              </IconButton>
            </div>
          </div>
          {(filters || status !== 'all' || washing.length > 0) && (
            <div className="availability">
              <Chips
                options={{
                  all: 'Все',
                  ready: 'Доступны',
                  fav: 'Любимые',
                  wash: 'В стирке · ' + washing.length,
                  skip: 'Отложены',
                  archive: 'Архив',
                }}
                value={status}
                change={setStatus}
                label="Доступность"
              />
              {status === 'wash' && washing.length > 0 && (
                <button className="text-link" onClick={restore}>
                  Вернуть все из стирки
                </button>
              )}
            </div>
          )}
          {rows.length ? (
            <div className="mini-grid closet-grid">
              {rows.map((i) => (
                <Mini
                  key={i.id}
                  item={i}
                  action={() => open({ kind: 'wardrobeItem', id: i.id })}
                  caption={
                    i.status !== 'ready'
                      ? statuses[i.status]
                      : i.skip === v.day.date
                        ? 'Не сегодня'
                        : i.brand || slots[i.slot]
                  }
                >
                  {v.day.pinned.includes(i.id) && <Pin className="mini-pin" size={17} />}
                </Mini>
              ))}
            </div>
          ) : (
            <Empty title="Здесь пока пусто" copy="Попробуй изменить условия поиска.">
              <button className="text-link" onClick={reset}>
                Сбросить фильтры
              </button>
            </Empty>
          )}
          <button className="row compare-entry" onClick={() => open({ kind: 'compose' })}>
            <Plus size={22} />
            <span className="grow">
              Собрать из своих вещей<small>Готовый комплект можно сохранить</small>
            </span>
            <ArrowRight size={20} />
          </button>
          <button className="row" onClick={() => open({ kind: 'shop' })}>
            <ShoppingBag size={22} />
            <span className="grow">
              Проверить покупку<small>С чем из моего шкафа её носить?</small>
            </span>
            <ArrowRight size={20} />
          </button>
        </>
      )}
    </section>
  )
}

export function Details({ id }: { id: string }) {
  const { v, patch, open, close, go, notify } = useApp()
  const [angle, showAngle] = useState(0)
  const [busy, loading] = useState(false)
  const [problem, warn] = useState('')
  const i = v.items.find((x) => x.id === id)
  if (!i) return null
  const shots = i.photo ? [i.photo, ...(i.views || [])] : []
  const mergeable = v.items.filter(
    (x) => x.id !== id && x.photo && shots.length + (x.views?.length || 0) < 12,
  )
  const replaceShots = (photos: string[]) => {
    edit({ photo: photos[0], views: photos.slice(1) })
    showAngle(0)
  }
  async function addShots(files: File[]) {
    if (!files.length) return
    if (files.length + shots.length > 12) {
      warn('У одной вещи может быть до 12 ракурсов.')
      return
    }
    loading(true)
    warn('')
    try {
      const { decode, toPhoto } = await import('../vision/process')
      const views: string[] = []
      for (const file of files) views.push(toPhoto(await decode(file)))
      patch((s) => ({
        ...s,
        items: s.items.map((x) =>
          x.id === id ? { ...x, views: [...(x.views ?? []), ...views], updated: Date.now() } : x,
        ),
      }))
      showAngle(shots.length)
    } catch {
      warn('Не получилось открыть фото. Попробуй другой файл.')
    } finally {
      loading(false)
    }
  }
  const pinned = v.day.pinned.includes(i.id),
    skipped = i.skip === v.day.date
  const edit = (diff: Partial<Garment>) => {
    patch((s) => updateItem(s, { ...i, ...diff, updated: Date.now() }))
  }
  const setAvailability = (diff: Partial<Garment>, message: string) => {
    const { apply, undo } = changeAvailability(i, diff, v.day)
    patch(apply)
    close()
    notify(message, () => patch(undo), 'Отменить')
  }
  const pin = () => {
    const conflicts = v.items.filter(
      (x) =>
        v.day.pinned.includes(x.id) &&
        x.id !== id &&
        (i.slot === x.slot ||
          (i.slot === 'one' && ['top', 'bottom'].includes(x.slot)) ||
          (x.slot === 'one' && ['top', 'bottom'].includes(i.slot))),
    )
    const run = () => {
      patch((s) => ({
        ...s,
        day: {
          ...resetSelection(s.day),
          pinned: pinned
            ? s.day.pinned.filter((p) => p !== id)
            : [...s.day.pinned.filter((p) => !conflicts.some((x) => x.id === p)), id],
        },
      }))
      go('today')
      notify(pinned ? 'Вещь откреплена' : 'Вещь закреплена на сегодня')
    }
    if (conflicts.length)
      open({
        kind: 'confirm',
        title: 'Сменить закрепление?',
        text:
          'Вместо «' +
          conflicts.map((x) => x.name).join(', ') +
          '» в образе останется «' +
          i.name +
          '».',
        button: 'Сменить',
        action: run,
      })
    else run()
  }
  return (
    <SheetFrame title={i.name}>
      <div className="drawer-body">
        <div className="preview-item">
          <ItemImage item={shots[angle] ? { ...i, photo: shots[angle] } : i} />
          <IconButton
            label={i.favorite ? 'Убрать из любимых' : 'В любимые'}
            pressed={i.favorite}
            onClick={() => edit({ favorite: !i.favorite })}
          >
            <Heart size={25} fill={i.favorite ? 'currentColor' : 'none'} />
          </IconButton>
        </div>
        {!!shots.length && (
          <div className="angle-tools">
            {shots.length > 1 && (
              <>
                <div className="angle-strip">
                  {shots.map((src, index) => (
                    <button
                      key={index}
                      aria-label={'Ракурс ' + (index + 1)}
                      aria-pressed={index === angle}
                      onClick={() => showAngle(index)}
                    >
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
                {angle !== 0 && (
                  <button
                    className="text-link"
                    onClick={() => replaceShots([shots[angle], ...shots.filter((_, n) => n !== angle)])}
                  >
                    На обложку
                  </button>
                )}
                <button
                  className="text-link"
                  onClick={() =>
                    open({
                      kind: 'confirm',
                      title: 'Удалить ракурс?',
                      text: 'Другие ракурсы останутся в карточке.',
                      button: 'Удалить фото',
                      danger: true,
                      action: () => replaceShots(shots.filter((_, n) => n !== angle)),
                    })
                  }
                >
                  Удалить ракурс
                </button>
              </>
            )}
            {shots.length < 12 && (
              <label className="outline angle-add">
                {busy ? 'Обрабатываем…' : '+ Добавить ракурс'}
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  disabled={busy}
                  onChange={(e) => {
                    void addShots(Array.from(e.target.files || []))
                    e.target.value = ''
                  }}
                />
              </label>
            )}
            {mergeable.length > 0 && (
              <details className="angle-merge">
                <summary>Объединить с другой карточкой</summary>
                <p>Выбери второй снимок этой же вещи. Его ракурсы перейдут сюда.</p>
                {mergeable.map((x) => (
                  <button
                    key={x.id}
                    className="row"
                    onClick={() =>
                      open({
                        kind: 'confirm',
                        title: 'Объединить ракурсы?',
                        text:
                          'Снимки из «' +
                          x.name +
                          '» перейдут в «' +
                          i.name +
                          '». Сохраним описание и статус текущей вещи. Вторая карточка исчезнет, ссылки в образах и дневнике обновятся.',
                        button: 'Объединить',
                        action: () => {
                          patch((s) => mergeAngles(s, id, x.id))
                          showAngle(0)
                        },
                      })
                    }
                  >
                    <span className="thumb">
                      <ItemImage item={x} />
                    </span>
                    {x.name}
                  </button>
                ))}
              </details>
            )}
            {problem && <p role="alert">{problem}</p>}
          </div>
        )}
        <p className="detail-tags">
          {[
            slots[i.slot],
            colors[i.color][0],
            i.brand,
            i.size,
            i.material,
            i.wind === 'yes' ? 'Защита от ветра' : '',
            i.rain === 'yes' ? 'Не промокает' : '',
            i.source === 'template' ? 'Похожая вещь' : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </p>
        {i.note && <p className="muted mt">{i.note}</p>}
        <div className="row-list">
          {available(i, v.day) && (
            <Row
              icon={Plus}
              title="Создать свой комплект"
              action={() => open({ kind: 'compose', initial: [id] })}
            />
          )}
          {available(i, v.day) && (
            <Row
              icon={ShoppingBag}
              title="Что к ней подойдёт?"
              action={() => open({ kind: 'shop', anchor: id })}
            />
          )}
          <Row icon={Pencil} title="Изменить" action={() => open({ kind: 'manual', item: i })} />
          {i.status === 'ready' && (
            <Row
              icon={Clock}
              title={skipped ? 'Вернуть на сегодня' : 'Не сегодня'}
              action={() =>
                setAvailability(
                  { skip: skipped ? undefined : v.day.date },
                  skipped ? 'Снова в шкафу' : 'Отложили до завтра',
                )
              }
            />
          )}
          <Row
            icon={WashingMachine}
            title={i.status === 'wash' ? 'Вернуть из стирки' : 'В стирку'}
            action={() =>
              setAvailability(
                { status: i.status === 'wash' ? 'ready' : 'wash', skip: undefined },
                i.status === 'wash' ? 'Снова в шкафу' : 'Вещь в стирке',
              )
            }
          />
          <Row
            icon={i.status === 'archive' ? Undo2 : Archive}
            title={i.status === 'archive' ? 'Вернуть из архива' : 'В архив'}
            action={() =>
              setAvailability(
                { status: i.status === 'archive' ? 'ready' : 'archive' },
                i.status === 'archive' ? 'Снова в шкафу' : 'Отправлено в архив',
              )
            }
          />
          <Row
            icon={Trash2}
            title="Удалить вещь"
            action={() =>
              open({
                kind: 'confirm',
                title: 'Удалить вещь?',
                text: 'Фото и данные вещи удалятся. В сохранённых образах отметим, что вещи не хватает.',
                button: 'Удалить',
                danger: true,
                action: () => {
                  patch((s) => forget(s, id))
                  go('closet')
                  notify('Вещь удалена')
                },
              })
            }
          />
        </div>
      </div>
      {available(i, v.day) && (
        <div className="drawer-footer">
          <button className="primary" onClick={pin}>
            {pinned ? 'Открепить' : 'Собрать образ с этой вещью'}
            {pinned ? <PinOff size={20} /> : <Pin size={20} />}
          </button>
        </div>
      )}
    </SheetFrame>
  )
}

export function ColorPicker({ value, change }: { value: Color[]; change: (c: Color) => void }) {
  return (
    <div className="swatches" role="group" aria-label="Цвет">
      {keys(colors).map((c) => (
        <button
          type="button"
          key={c}
          title={colors[c][0]}
          aria-label={colors[c][0]}
          aria-pressed={value.includes(c)}
          onClick={() => change(c)}
        >
          <span style={{ backgroundColor: colors[c][1] }} />
        </button>
      ))}
    </div>
  )
}

export function GarmentForm({ item, setItem }: { item: Garment; setItem: (i: Garment) => void }) {
  const change = (diff: Partial<Garment>) => setItem({ ...item, ...diff })
  return (
    <>
      <div className="preview-item small">
        <ItemImage item={item} />
      </div>
      {item.photo && (
        <small>Теплоту и стиль подсказали по типу вещи. Проверь их, а также посадку и удобство.</small>
      )}
      <label className="field">
        Название
        <input
          value={item.name}
          required
          maxLength={64}
          placeholder="Например, тёмная рубашка"
          onChange={(e) => change({ name: e.target.value })}
        />
      </label>
      <div className="field">
        Категория
        <Chips
          options={slots}
          value={item.slot}
          change={(slot) =>
            slot !== item.slot &&
            change({
              slot,
              asset: undefined,
              wind: 'unknown',
              rain: 'unknown',
              walk: slot !== 'shoes',
              active: false,
            })
          }
          label="Категория вещи"
        />
      </div>
      {!item.photo && (
        <label className="field">
          Силуэт на иллюстрации
          <select
            value={illustration(item)}
            onChange={(e) => {
              const asset = e.target.value
              const old = illustration(item)
              const custom =
                item.name.trim() && item.name !== shapeNames[old] && item.name !== byAsset[old].name
              change({
                asset,
                name: custom ? item.name : shapeNames[asset],
                ...(!item.name.trim()
                  ? { formal: byAsset[asset].formal, warmth: byAsset[asset].warmth }
                  : {}),
              })
            }}
          >
            {library
              .filter((g) => g.slot === item.slot)
              .map((g) => (
                <option key={g.id} value={g.id}>
                  {shapeNames[g.id] ?? g.name}
                </option>
              ))}
          </select>
          <small>Цвет на иллюстрации примерный. Настрой его ниже.</small>
        </label>
      )}
      <div className="field">
        Цвет · {colors[item.color][0]}
        <ColorPicker value={[item.color]} change={(color) => change({ color })} />
      </div>
      {(item.slot === 'shoes' || item.slot === 'outer') && (
        <div className="field">
          Защита от дождя
          <Chips
            options={{ yes: 'Не промокает', no: 'Промокает', unknown: 'Не знаю' }}
            value={item.rain}
            change={(rain) => change({ rain })}
            label="Защита от дождя"
          />
        </div>
      )}
      {item.slot === 'shoes' && (
        <Switch title="Удобно долго ходить" on={item.walk} change={(walk) => change({ walk })} />
      )}
      <div className="field">
        Теплота
        <Chips
          options={{ '0': 'Лето', '1': 'Лёгкая', '2': 'Тёплая', '3': 'Зима', '4': 'Мороз' }}
          value={String(item.warmth)}
          change={(n) => change({ warmth: +n })}
          label="Теплота"
        />
      </div>
      <div className="field">
        Стиль
        <Chips
          options={{
            '0': 'Спорт',
            '1': 'На каждый день',
            '2': 'Сдержанный',
            '3': 'Нарядный',
            '4': 'Торжественный',
          }}
          value={String(item.formal)}
          change={(n) => change({ formal: +n, active: +n === 0 || item.active })}
          label="Стиль вещи"
        />
      </div>
      <details className="more-fields">
        <summary>Посадка, размер и другие детали</summary>
        <div className="pair">
          <label className="field">
            Марка
            <input
              maxLength={48}
              value={item.brand}
              onChange={(e) => change({ brand: e.target.value })}
            />
          </label>
          <label className="field">
            Размер
            <input maxLength={24} value={item.size} onChange={(e) => change({ size: e.target.value })} />
          </label>
        </div>
        <label className="field">
          Материал
          <input
            maxLength={80}
            value={item.material ?? ''}
            placeholder="Например, шерсть с кашемиром"
            onChange={(e) => change({ material: e.target.value })}
          />
        </label>
        {item.slot === 'outer' && (
          <div className="field">
            Защита от ветра
            <Chips
              options={{ yes: 'Защищает', no: 'Продувается', unknown: 'Не знаю' }}
              value={item.wind ?? 'unknown'}
              change={(wind) => change({ wind })}
              label="Защита от ветра"
            />
          </div>
        )}
        <label className="field">
          Заметка
          <input
            maxLength={160}
            value={item.note ?? ''}
            placeholder="Как сидит, с чем носить"
            onChange={(e) => change({ note: e.target.value })}
          />
        </label>
        <div className="field">
          Посадка
          <Chips label="Посадка" value={item.fit} options={fits} change={(fit) => change({ fit })} />
        </div>
        <Switch title="Можно тренироваться" on={item.active} change={(active) => change({ active })} />
        <Switch
          title="Подходит для закрытых образов"
          on={item.covered}
          change={(covered) => change({ covered })}
        />
        <Switch
          title="Есть узор или принт"
          on={item.pattern}
          change={(pattern) => change({ pattern })}
        />
        <Switch title="Любимая вещь" on={item.favorite} change={(favorite) => change({ favorite })} />
      </details>
    </>
  )
}
export function Manual({
  existing,
  returnToPicker,
  onCheck,
}: {
  existing?: Garment
  returnToPicker?: boolean
  onCheck?: (item: Garment) => void
}) {
  const { v, patch, close, go, notify, session } = useApp()
  const [item, setItem] = useState(() => existing ?? blank())
  const [n, set] = useState(0)
  async function save(again = false) {
    const next = { ...item, name: item.name.trim(), updated: Date.now() }
    if (!next.name) return
    if (onCheck) {
      close()
      onCheck(next)
      return
    }
    if (
      !patch((s) => track(updateItem(s, next), 'item_confirmed', { count: 1 })) ||
      !(await session.flush())
    )
      return
    if (again) {
      set(n + 1)
      setItem(blank())
      document.getElementById('item-form')?.scrollTo(0, 0)
    } else if (existing || returnToPicker) close()
    else {
      go(v.items.length ? 'closet' : 'today')
      notify('Сохранено в гардеробе')
    }
  }
  return (
    <SheetFrame title={onCheck ? 'Проверить покупку' : existing ? 'Изменить вещь' : 'Новая вещь'}>
      <form
        id="item-form"
        className="drawer-body"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        {n > 0 && <p className="muted">Добавлено вещей — {n}</p>}
        <GarmentForm item={item} setItem={setItem} />
      </form>
      <div className="drawer-footer">
        {!existing && !onCheck && (
          <button
            className="outline"
            disabled={session.saving || !item.name.trim()}
            onClick={() => save(true)}
          >
            Ещё одну <Plus size={18} />
          </button>
        )}
        <button className="primary" disabled={session.saving || !item.name.trim()} form="item-form">
          {onCheck ? 'Сравнить с гардеробом' : 'Сохранить'} <Check size={20} />
        </button>
      </div>
    </SheetFrame>
  )
}
