import { connected, watchConnection } from '../storage/connection'
import { useSyncExternalStore, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Cloud,
  CloudRain,
  CloudSnow,
  Heart,
  Pin,
  Shirt,
  Sun,
  X,
  type LucideIcon,
} from 'lucide-react'
import { colors, keys, slots, type Garment, type Weather } from '../domain/model'
import { TintedItem } from './TintedItem'
import { illustration, byAsset, photos } from '../domain/catalog'
import { useApp, type Sheet } from './controller'

export function IconButton({
  label,
  children,
  onClick,
  className = '',
  pressed,
  disabled,
}: {
  label: string
  children: ReactNode
  onClick: () => void
  className?: string
  pressed?: boolean
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      title={label}
      className={'icon-btn ' + className}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
export function InlineIcon({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline">
      <Icon size={19} />
      {children}
    </span>
  )
}
export function Row({
  icon: Icon,
  title,
  subtitle,
  action,
  children,
}: {
  icon?: LucideIcon
  title: string
  subtitle?: string
  action?: () => void
  children?: ReactNode
}) {
  const content = (
    <>
      {Icon && <Icon size={22} />}
      <span className="grow">
        {title}
        {subtitle && <small>{subtitle}</small>}
      </span>
      {children ?? <ChevronRight size={18} />}
    </>
  )
  return action ? (
    <button type="button" className="row" onClick={action}>
      {content}
    </button>
  ) : (
    <div className="row">{content}</div>
  )
}
export function Switch({
  title,
  subtitle,
  on,
  change,
}: {
  title: string
  subtitle?: string
  on: boolean
  change: (t: boolean) => void
}) {
  return (
    <button type="button" className="row" role="switch" aria-checked={on} onClick={() => change(!on)}>
      <span className="grow">
        {title}
        {subtitle && <small>{subtitle}</small>}
      </span>
      <span className="switch" />
    </button>
  )
}
export function Chips<T extends string>({
  options,
  value,
  change,
  label,
}: {
  options: Partial<Record<T, string>>
  value: T | undefined
  change: (t: T) => void
  label: string
}) {
  return (
    <div className="chips" role="group" aria-label={label}>
      {keys(options).map((k) => (
        <button type="button" key={k} aria-pressed={value === k} onClick={() => change(k)}>
          {options[k]}
        </button>
      ))}
    </div>
  )
}
export function WeatherIcon({ weather, size = 24 }: { weather: Weather; size?: number }) {
  const Icon = { cloud: Cloud, sun: Sun, rain: CloudRain, snow: CloudSnow }[weather.sky]
  return <Icon size={size} />
}
export function ItemImage({ item, priority = false }: { item: Garment; priority?: boolean }) {
  const src = photos(item)
  const [broken, setBroken] = useState('')
  const asset = illustration(item)
  if (!item.photo && broken !== src && byAsset[asset].color !== item.color)
    return (
      <TintedItem asset={asset} color={item.color} priority={priority} onError={() => setBroken(src)} />
    )
  return src && broken !== src ? (
    <img
      src={src}
      draggable="false"
      loading={priority ? 'eager' : 'lazy'}
      onError={() => setBroken(src)}
      alt=""
    />
  ) : (
    <div className="fabric" style={{ background: colors[item.color][1] }}>
      <Shirt size={36} />
      <span>{item.name || slots[item.slot]}</span>
    </div>
  )
}
export function Mini({
  item,
  selected,
  action,
  caption,
  children,
}: {
  item: Garment
  selected?: boolean
  action: () => void
  caption?: string
  children?: ReactNode
}) {
  return (
    <button
      type="button"
      className="mini"
      onClick={action}
      aria-label={item.name}
      aria-pressed={selected}
    >
      <span className="mini-frame">
        <ItemImage item={item} />
        {selected !== undefined ? (
          <span className="checkmark">{selected && <Check size={15} />}</span>
        ) : item.favorite ? (
          <Heart className="mini-heart" size={16} fill="currentColor" />
        ) : null}
        {children}
      </span>
      <span className="mini-title">{item.name}</span>
      {caption && <small>{caption}</small>}
    </button>
  )
}
export function Collage({
  items,
  pins = [],
  pick,
  small = false,
}: {
  items: Garment[]
  pins?: string[]
  pick?: (i: Garment) => void
  small?: boolean
}) {
  const has = (slot: string) => items.some((i) => i.slot === slot)
  const classes = [
    'collage',
    has('one') ? 'whole' : '',
    has('outer') || has('layer') ? 'layered' : '',
    has('outer') && has('layer') ? 'double' : '',
    has('extra') ? 'accessorized' : '',
    small ? 'compact' : '',
  ].join(' ')
  return (
    <div
      className={classes}
      role="group"
      aria-label={'Состав образа. ' + items.map((i) => i.name).join(', ')}
    >
      {items.map((i) => {
        const pos = 'cutout ' + i.slot + (pins.includes(i.id) ? ' pinned' : '')
        return pick ? (
          <button
            type="button"
            className={pos}
            onClick={() => pick(i)}
            key={i.id}
            title={i.name}
            aria-label={i.name + ' — заменить или закрепить'}
          >
            <ItemImage item={i} priority />
            {pins.includes(i.id) && (
              <span className="pin-dot">
                <Pin size={16} />
              </span>
            )}
            <span className="hover-label">{i.name}</span>
          </button>
        ) : (
          <div className={pos} key={i.id}>
            <ItemImage item={i} />
          </div>
        )
      })}
    </div>
  )
}
export function SheetFrame({
  title,
  children,
  wide = false,
  back = false,
  onExit,
}: {
  title: string
  children: ReactNode
  wide?: boolean
  back?: boolean
  onExit?: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null),
    label = useId()
  const { close, session } = useApp()
  const exit = onExit ?? close
  const startOnBackdrop = useRef(false)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    document.body.classList.add('sheet-open')
    return () => {
      dialog.close()
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('sheet-open')
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={label}
      className={wide ? 'drawer wide' : 'drawer'}
      onCancel={(e) => {
        e.preventDefault()
        exit()
      }}
      onPointerDown={(e) => {
        startOnBackdrop.current = e.target === ref.current
      }}
      onClick={(e) => {
        if (startOnBackdrop.current && e.target === ref.current) exit()
      }}
    >
      <div className="drawer-inner">
        <header className="drawer-head">
          {back && (
            <IconButton label="Назад" onClick={exit}>
              <ArrowLeft />
            </IconButton>
          )}
          <h2 id={label}>{title}</h2>
          <IconButton label="Закрыть" onClick={exit}>
            <X size={25} />
          </IconButton>
        </header>
        {session.problem && (
          <p className="error storage-error" role="alert">
            {session.problem}
          </p>
        )}
        {session.limit && (
          <button className="limit-error" onClick={() => session.setLimit('')}>
            <ErrorText message={session.limit} />
            <X size={20} />
          </button>
        )}
        {children}
      </div>
    </dialog>
  )
}
export function Confirm({ sheet }: { sheet: Extract<Sheet, { kind: 'confirm' }> }) {
  const { close } = useApp()
  const [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function submit() {
    setBusy(true)
    try {
      await sheet.action()
      close()
    } catch (e) {
      setError(getError(e))
      setBusy(false)
    }
  }
  return (
    <SheetFrame title={sheet.title}>
      <div className="drawer-body">
        <p>{sheet.text}</p>
        <ErrorText message={error} />
        <div className="actions mt">
          <button
            className={sheet.danger ? 'primary danger' : 'primary'}
            disabled={busy}
            onClick={submit}
          >
            {busy ? 'Подожди…' : sheet.button}
          </button>
          <button className="outline" onClick={close}>
            Отмена
          </button>
        </div>
      </div>
    </SheetFrame>
  )
}
export function ErrorText({ message }: { message?: string }) {
  return message ? (
    <p className="error" role="alert">
      {message}
    </p>
  ) : null
}
export function getError(e: unknown) {
  return e instanceof Error ? e.message : 'Что-то пошло не так. Попробуй ещё раз.'
}
export function Empty({ title, copy, children }: { title: string; copy: string; children: ReactNode }) {
  return (
    <div className="empty">
      <h2>{title}</h2>
      <p>{copy}</p>
      {children}
    </div>
  )
}
export function useNetwork() {
  return useSyncExternalStore(watchConnection, connected)
}
