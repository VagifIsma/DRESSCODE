import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import {
  Camera,
  Check,
  ChevronRight,
  Crop as CropIcon,
  ImagePlus,
  ImageOff,
  Plus,
  RotateCw,
  Trash2,
  X,
} from 'lucide-react'
import { type Garment, colors, itemCount, slots, track, uid } from '../domain/model'
import { matchWanted } from '../domain/requests'
import { resetSelection } from '../domain/decisions'
import { initial, type Crop } from '../vision/types'
import { suggestedName } from '../domain/catalog'
import { chooseType, templateFor } from '../vision/suggestions'
import { decode, Vision } from '../vision/process'
import { useApp } from './controller'
import { ErrorText, getError, IconButton, ItemImage, SheetFrame, Switch } from './common'
import { GarmentForm } from './Closet'

import { type Draft, preserve, restoreDraft } from '../vision/drafts'
import { loadDrafts, writeDrafts } from '../storage/local'

const MAX = 12
import { nativePhoto } from '../vision/native'
function draftFromFile(file: Blob): Draft {
  return { file, id: uid(), crop: initial, selected: false, progress: 'В очереди' }
}
function PhotoOptions({
  row,
  choose,
  number,
}: {
  row: Draft
  choose: (key: string) => void
  number: number
}) {
  if (!row.options || row.options.length < 2) return null
  return (
    <div className="photo-options chips" role="group" aria-label={'Уточнить вещь на фото ' + number}>
      {row.options.map((key) => {
        const template = templateFor(key)
        if (!template) return null
        const name = suggestedName(template)
        return (
          <button type="button" key={key} onClick={() => choose(key)}>
            {name}
          </button>
        )
      })}
    </div>
  )
}
function DraftEditor({
  row,
  save,
  close,
  recrop,
  canCopy,
  number,
}: {
  number: number
  canCopy: boolean
  row: Draft
  save: (item: Garment) => void
  close: () => void
  recrop: (crop: Crop, copy: boolean) => void
}) {
  const [item, set] = useState(row.draft!)
  const [bounds, show] = useState(false),
    [crop, adjust] = useState(row.crop)
  const [src, setSource] = useState('')
  useEffect(() => {
    if (!bounds) return
    const url = URL.createObjectURL(row.file)
    setSource(url)
    return () => URL.revokeObjectURL(url)
  }, [bounds, row.file])
  if (bounds)
    return (
      <SheetFrame title="Кадрирование" onExit={() => show(false)} back>
        <div className="drawer-body">
          <p className="intro">
            Оставь в светлой рамке одну вещь. Если вещей несколько, каждую можно выделить отдельно.
          </p>
          <div className="crop-frame">
            <img src={src} alt="Исходный снимок" />
            <div
              className="crop-box"
              style={{
                left: crop.x + '%',
                top: crop.y + '%',
                width: crop.width + '%',
                height: crop.height + '%',
              }}
            />
          </div>
          {(['x', 'y', 'width', 'height'] as const).map((field, index) => (
            <label key={field} className="crop-slider">
              {['Слева', 'Сверху', 'Ширина', 'Высота'][index]}
              <input
                type="range"
                min={index < 2 ? 0 : 10}
                max={index < 2 ? 90 : 100 - (field === 'width' ? crop.x : crop.y)}
                value={crop[field]}
                onChange={(e) => {
                  const next = { ...crop, [field]: Number(e.target.value) }
                  adjust({
                    ...next,
                    width: Math.min(next.width, 100 - next.x),
                    height: Math.min(next.height, 100 - next.y),
                  })
                }}
              />
            </label>
          ))}
          <button className="text-link" onClick={() => adjust(initial)}>
            Сбросить рамку
          </button>
        </div>
        <div className="drawer-footer">
          {canCopy && (
            <button className="outline" onClick={() => recrop(crop, true)}>
              Как новую
            </button>
          )}
          <button className="primary" onClick={() => recrop(crop, false)}>
            Применить
          </button>
        </div>
      </SheetFrame>
    )
  return (
    <SheetFrame title="Проверь вещь" onExit={close} back>
      <div className="drawer-body">
        <div className="photo-actions">
          <button className="text-link" onClick={() => show(true)}>
            <CropIcon size={17} />
            Кадрировать
          </button>
          {row.cutout && (
            <button
              className="text-link"
              onClick={() => set({ ...item, photo: item.photo === row.cutout ? row.raw : row.cutout })}
            >
              {item.photo === row.cutout ? 'Вернуть фон' : 'Убрать фон'}
            </button>
          )}
        </div>
        {row.warning && !row.checked && <p className="intro">{row.warning}</p>}
        {!row.checked && (
          <PhotoOptions row={row} choose={(key) => set(chooseType(item, key))} number={number} />
        )}
        <GarmentForm item={item} setItem={set} />
      </div>
      <div className="drawer-footer">
        <button
          className="primary"
          disabled={!item.name.trim()}
          onClick={() => save({ ...item, name: item.name.trim() })}
        >
          Подтвердить вещь <Check size={19} />
        </button>
      </div>
    </SheetFrame>
  )
}

import { suggestParent, normalizeGroups, groupedItem } from '../vision/drafts'
export default function Photos({
  returnToPicker,
  onCheck,
  restored,
}: {
  returnToPicker?: boolean
  onCheck?: (item: Garment) => void
  restored?: Blob[]
}) {
  const limit = onCheck ? 1 : MAX
  const { v, session, patch, open, go, notify, close } = useApp()
  const owner = session.cache!.key
  const atOpen = useRef(v.items)
  const [restoring, loading] = useState(!onCheck && !restored),
    [keep, remember] = useState(false),
    [recovered, recoveredCount] = useState(0)
  const [ai, enable] = useState(true),
    [error, warn] = useState(''),
    [rows, set] = useState<Draft[]>(() => restored?.map(draftFromFile) ?? [])
  const [editing, edit] = useState<string>()
  const file = useRef<HTMLInputElement>(null),
    camera = useRef<HTMLInputElement>(null)
  const instance = useRef<Vision | undefined>(undefined)
  const active = useRef<string | undefined>(undefined)
  const taken = rows.filter((r) => !r.parent && r.selected && r.draft?.name)
  const running = rows.some((r) => !!r.progress)
  const current = rows.find((r) => r.id === editing)
  useEffect(() => {
    if (onCheck || restored) return
    let live = true
    loadDrafts(owner)
      .then((entries) => {
        if (!live) return
        const pending = entries.filter((e) => !atOpen.current.some((i) => i.id === e.draft.id))
        if (pending.length) {
          remember(true)
          set(normalizeGroups(pending.map(restoreDraft)))
          recoveredCount(pending.length)
        }
      })
      .catch(() => {
        if (live) warn('Не удалось восстановить черновики. Можно загрузить новые снимки.')
      })
      .finally(() => {
        if (live) loading(false)
      })
    return () => {
      live = false
    }
    // The queue must only be restored when the sheet opens.
  }, [onCheck, owner, restored])
  useEffect(() => {
    if (restoring || onCheck || restored) return
    void writeDrafts(owner, keep ? preserve(rows) : []).catch(() =>
      warn('Черновики не сохранились на устройстве. Подтверди вещи до выхода.'),
    )
  }, [restoring, keep, owner, onCheck, rows, restored])
  const change = (id: string, patch: Partial<Draft>) =>
    set((all) =>
      all.map((r) =>
        r.id === id
          ? {
              ...r,
              ...patch,
              ...(patch.progress === undefined && patch.raw
                ? { parent: suggestParent(all, { ...r, ...patch }) }
                : {}),
            }
          : r,
      ),
    )
  useEffect(
    () => () => {
      instance.current?.stop()
      instance.current = undefined
      active.current = undefined
    },
    [],
  )
  useEffect(() => {
    if (active.current) return
    const row = rows.find((r) => r.progress)
    if (!row) return
    const id = row.id
    active.current = id
    const model = (instance.current ??= new Vision())
    void decode(row.file)
      .then((c) => model.analyze(c, row.crop, ai, (progress) => change(id, { progress })))
      .then((result) => {
        if (model !== instance.current) return
        const duplicate =
          v.items.some((i) => i.photo === result.item.photo || i.views?.includes(result.item.photo!)) ||
          rows.some((r) => r.id !== id && r.draft?.photo === result.item.photo)
        change(id, {
          progress: undefined,
          raw: result.raw,
          options: result.options,
          ambiguous: result.ambiguous && !duplicate && result.candidates.length < 2,
          candidates: result.candidates,
          cutout: result.masked ? result.item.photo : undefined,
          warning: duplicate ? 'Похожий снимок уже есть. Проверь перед добавлением.' : result.warning,
          draft: result.item,
          selected: !!result.item.name && !duplicate && !result.warning,
          duplicate,
        })
      })
      .catch((e) => {
        if (model === instance.current) change(id, { progress: undefined, failure: getError(e) })
      })
      .finally(() => {
        if (model === instance.current) {
          active.current = undefined
          set((all) => all.slice())
        }
      })
  }, [rows, ai, v.items])
  function queue(files: Blob[]) {
    if (!files.length || restoring) return
    const add = files.slice(0, limit - rows.length)
    warn(
      add.length < files.length
        ? onCheck
          ? 'Для сравнения взяли первый снимок.'
          : 'За раз можно выбрать до 12 фотографий.'
        : '',
    )
    set((all) => [...all, ...add.map(draftFromFile)])
  }
  function retry(row: Draft, crop = row.crop, copy = false) {
    const next = { file: row.file, id: uid(), selected: false, progress: 'В очереди', crop }
    if (copy && rows.length >= limit) {
      warn('В очереди уже 12 кадров.')
      return
    }
    if (copy) set((all) => [...all, next])
    else set((all) => normalizeGroups(all.map((i) => (i.id === row.id ? next : i))))
    edit(undefined)
  }
  function split(row: Draft) {
    if (!row.candidates || row.candidates.length < 2) return
    const crops = row.candidates
    if (rows.length - 1 + crops.length > limit) {
      warn('Освободи место в очереди. Можно обработать до 12 вещей за раз.')
      return
    }
    const parts = crops.map((crop) => ({
      file: row.file,
      id: uid(),
      selected: false,
      progress: 'В очереди',
      crop,
    }))
    set((all) => normalizeGroups(all.flatMap((i) => (i.id === row.id ? parts : [i]))))
    warn('')
  }
  async function choose(take = false) {
    if (!Capacitor.isNativePlatform()) {
      ;(take ? camera : file).current?.click()
      return
    }
    try {
      queue(await nativePhoto(take, owner, !!onCheck))
    } catch (e) {
      if (!/cancel/i.test(getError(e)))
        warn('Не получилось открыть камеру или галерею. Проверь разрешения и выбери файл вручную.')
    }
  }
  async function commit() {
    const items = taken.map((r) => groupedItem(r, rows))
    const committed = rows.filter(
      (x) => taken.includes(x) || (!!x.parent && items.some((i) => i.id === x.parent)),
    )
    if (onCheck && items.length) {
      close()
      onCheck(items[0])
      return
    }
    if (
      !patch((s) =>
        track(
          track(
            {
              ...s,
              items: [...items, ...s.items],
              day: matchWanted(resetSelection(s.day), [...items, ...s.items]),
            },
            'photo_reviewed',
            {
              count: rows.length,
            },
          ),
          'item_confirmed',
          { count: items.length },
        ),
      ) ||
      !(await session.flush())
    ) {
      if (session.problem) warn('Не удалось сохранить вещи. Проверь свободное место.')
      return
    }
    if (committed.length === rows.length) {
      if (keep) void writeDrafts(owner, []).catch(() => {})
      if (returnToPicker) close()
      else {
        go('closet')
        notify('В шкафу ещё ' + itemCount(items.length))
      }
    } else {
      set((all) => all.filter((r) => !committed.includes(r)))
      warn('')
    }
  }
  const exit = () => {
    if (rows.length && !onCheck && (!keep || rows.some((r) => !r.draft)))
      open({
        kind: 'confirm',
        title: 'Закрыть очередь?',
        text: keep
          ? 'Обработанные кадры будут доступны при следующем открытии очереди. Незавершённые снимки исчезнут.'
          : 'Снимки из очереди и неподтверждённые правки исчезнут. Вещи в гардеробе останутся.',
        button: 'Закрыть очередь',
        danger: true,
        action: close,
      })
    else close()
  }
  return (
    <>
      <SheetFrame title={onCheck ? 'Проверить по фото' : 'Добавить по фото'} onExit={exit}>
        <div
          className="drawer-body"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            queue(Array.from(e.dataTransfer.files))
          }}
        >
          <p className="intro">
            {onCheck
              ? 'Сними одну вещь целиком, без ценника и людей в кадре. Сравнение не добавляет её в гардероб.'
              : 'Сними по одной вещи на ровном фоне или выбери сразу несколько фотографий. До 12 кадров за раз.'}
          </p>
          {!restoring && (
            <>
              <input
                type="file"
                hidden
                ref={file}
                aria-label="Фотографии вещей"
                accept="image/png,image/webp,image/jpeg"
                multiple={!onCheck}
                onChange={(e) => {
                  queue(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
              <input
                type="file"
                hidden
                ref={camera}
                aria-label="Снимок с камеры"
                accept="image/*"
                capture="environment"
                onChange={(e) => {
                  queue(Array.from(e.target.files ?? []))
                  e.target.value = ''
                }}
              />
            </>
          )}
          {restoring && <p role="status">Ищем черновики…</p>}
          {!rows.length && !restoring && (
            <>
              <button className="upload-zone" onClick={() => void choose()}>
                <ImagePlus size={35} />
                <b>Выбрать фотографии</b>
                <small>JPEG, PNG, WebP · до 18 МБ</small>
              </button>
              <button className="outline full" onClick={() => void choose(true)}>
                <Camera size={19} />
                Сделать снимок
              </button>
              <Switch
                title="Убрать фон и определить вещь"
                subtitle={
                  Capacitor.isNativePlatform()
                    ? 'Модели работают на устройстве.'
                    : 'При первом запуске загрузятся модели и модули обработки, около 110 МБ.'
                }
                on={ai}
                change={enable}
              />
              <p className="privacy-note">
                Распознавание идёт на устройстве. Проверь название, цвет и категорию. Защиту от дождя и
                состав ткани укажи самостоятельно.
                {!onCheck &&
                  ' Снимай одну вещь подряд с разных сторон. Мы предложим объединить похожие фото, а ты сможешь разделить их.'}
              </p>
              {!onCheck && (
                <button className="text-link" onClick={() => open({ kind: 'manual', returnToPicker })}>
                  Добавить без снимка
                </button>
              )}
            </>
          )}
          {rows.length > 0 && (
            <>
              {restored && (
                <p className="intro">
                  Вернули снимки после перезапуска приложения. Проверь их перед подтверждением.
                </p>
              )}
              {recovered > 0 && (
                <p className="intro">
                  Черновики восстановлены. Доступны обработанные снимки, без исходных файлов.
                </p>
              )}
              {!onCheck && (
                <div className="actions queue-tools">
                  <button
                    className="outline"
                    disabled={rows.length >= MAX}
                    onClick={() => void choose()}
                  >
                    <Plus size={18} />
                    Ещё фото
                  </button>
                  <button
                    className="outline"
                    disabled={rows.length >= MAX}
                    onClick={() => void choose(true)}
                  >
                    <Camera size={18} />
                    Снять
                  </button>
                </div>
              )}
              <p className="muted mt" aria-live="polite">
                {running
                  ? 'Обрабатываем на устройстве…'
                  : 'Проверь результат. Нажми на вещь, чтобы уточнить детали.'}
              </p>
              {!running && rows.filter((x) => x.draft).length > 1 && (
                <div className="angle-tools">
                  <button
                    className="outline"
                    onClick={() =>
                      set((all) => {
                        const main = all.find((x) => x.draft)
                        return all.map((x) =>
                          x.draft ? { ...x, parent: x === main ? undefined : main!.draft!.id } : x,
                        )
                      })
                    }
                  >
                    Одна вещь · разные ракурсы
                  </button>
                  {rows.some((x) => x.parent) && (
                    <>
                      <p>
                        Ракурсы сохранятся вместе. Проверь, что это одна вещь. Первый кадр станет
                        обложкой.
                      </p>
                      <button
                        className="text-link"
                        onClick={() => set((all) => all.map((x) => ({ ...x, parent: undefined })))}
                      >
                        Разделить все
                      </button>
                    </>
                  )}
                </div>
              )}
              {rows.map((row, n) => (
                <div className="queue-entry" key={row.id}>
                  <div className="queue-row">
                    {row.parent && row.draft ? (
                      <>
                        <span className="thumb">
                          <ItemImage item={row.draft} />
                        </span>
                        <span className="grow">
                          Ракурс вещи №{rows.findIndex((x) => x.draft?.id === row.parent) + 1}
                          <small>Фото {n + 1}</small>
                        </span>
                        <button
                          className="text-link"
                          onClick={() => change(row.id, { parent: undefined })}
                        >
                          Отдельная вещь
                        </button>
                      </>
                    ) : row.draft ? (
                      <>
                        <button
                          className="photo-select"
                          aria-pressed={row.selected}
                          aria-label={'Выбрать снимок ' + (n + 1)}
                          onClick={() =>
                            row.draft?.name ? change(row.id, { selected: !row.selected }) : edit(row.id)
                          }
                        >
                          <span>{row.selected && <Check size={16} />}</span>
                        </button>
                        <button className="draft-link" onClick={() => edit(row.id)}>
                          <span className="thumb">
                            <ItemImage item={row.draft} />
                          </span>
                          <span className="grow">
                            {row.draft.name || 'Указать название'}{' '}
                            {rows.some((x) => x.parent === row.draft?.id) && (
                              <small>
                                Обложка №{n + 1} ·{' '}
                                {1 + rows.filter((x) => x.parent === row.draft?.id).length} фото
                              </small>
                            )}
                            <small>
                              {colors[row.draft.color][0]} · {slots[row.draft.slot]}
                            </small>
                            {row.warning && !row.checked && (
                              <small className="attention">{row.warning}</small>
                            )}
                          </span>
                          <ChevronRight size={17} />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="thumb">
                          {row.progress ? <span className="spin" /> : <ImageOff size={22} />}
                        </span>
                        <span className="grow">
                          Фото {n + 1}
                          <small>{row.progress || row.failure}</small>
                        </span>
                        {row.failure && (
                          <IconButton label="Повторить" onClick={() => retry(row)}>
                            <RotateCw size={18} />
                          </IconButton>
                        )}
                      </>
                    )}
                    <IconButton
                      label={'Удалить снимок ' + (n + 1)}
                      onClick={() => set((all) => normalizeGroups(all.filter((i) => i.id !== row.id)))}
                    >
                      {row.progress ? <X size={18} /> : <Trash2 size={17} />}
                    </IconButton>
                  </div>
                  {row.draft &&
                    !running &&
                    !row.parent &&
                    n > 0 &&
                    !rows.some((x) => x.parent === row.draft!.id) && (
                      <select
                        className="angle-select"
                        aria-label={'Ракурс для фото ' + (n + 1)}
                        value=""
                        onChange={(e) => change(row.id, { parent: e.target.value || undefined })}
                      >
                        <option value="">Фото {n + 1} · отдельная вещь</option>
                        {rows.slice(0, n).map(
                          (x, k) =>
                            x.draft &&
                            !x.parent && (
                              <option key={x.id} value={x.draft.id}>
                                Ракурс №{k + 1} · {x.draft.name || 'Без названия'}
                              </option>
                            ),
                        )}
                      </select>
                    )}
                  {!row.parent && row.ambiguous && !row.checked && row.draft && (
                    <PhotoOptions
                      row={row}
                      number={n + 1}
                      choose={(key) =>
                        change(row.id, {
                          draft: chooseType(row.draft!, key),
                          checked: true,
                          selected: true,
                        })
                      }
                    />
                  )}
                  {!row.parent && !onCheck && row.candidates && row.candidates.length > 1 && (
                    <button className="text-link" onClick={() => split(row)}>
                      <CropIcon size={17} /> Разделить на {itemCount(row.candidates.length)}
                    </button>
                  )}
                </div>
              ))}
              {!running && rows.some((r) => !r.parent && r.draft && !r.draft.name) && (
                <p className="muted mt">Для снимков без названия сначала заполни карточку.</p>
              )}
            </>
          )}
          {!onCheck && !restoring && !restored && (
            <Switch
              title="Запоминать черновики"
              subtitle="Готовые снимки останутся только на этом устройстве. Через 24 часа удалим их при следующем открытии. Отключи, чтобы удалить сохранённые черновики сейчас."
              on={keep}
              change={remember}
            />
          )}
          <ErrorText message={error} />
          {Capacitor.isNativePlatform() && !restoring && rows.length < limit && (
            <button className="text-link" onClick={() => file.current?.click()}>
              Выбрать файл
            </button>
          )}
        </div>
        {rows.length > 0 && (
          <div className="drawer-footer stack">
            <button
              className="primary"
              disabled={running || !taken.length || session.saving}
              onClick={commit}
            >
              {onCheck
                ? 'Сравнить с гардеробом'
                : taken.length
                  ? 'В гардероб · ' + itemCount(taken.length)
                  : 'Выбери вещи'}{' '}
              <Check size={20} />
            </button>
          </div>
        )}
      </SheetFrame>
      {current?.draft && (
        <DraftEditor
          canCopy={rows.length < limit}
          row={current}
          number={rows.indexOf(current) + 1}
          close={() => edit(undefined)}
          recrop={(crop, copy) => retry(current, crop, copy)}
          save={(draft) => {
            change(current.id, { draft, selected: true, checked: true })
            edit(undefined)
          }}
        />
      )}
    </>
  )
}
