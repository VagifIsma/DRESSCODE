import { useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Upload, FileDown, Check } from 'lucide-react'
import type { Garment } from '../../src/domain/model'

declare const STUDIO_IMAGES: Record<string, string>
export function Plate({ pieces, hero = false }: { pieces: Garment[]; hero?: boolean }) {
  const count = pieces.length
  return (
    <div className={hero ? 'plate cover' : 'plate size-' + count} aria-hidden="true">
      {pieces.map((g) => (
        <img key={g.id} className={'asset ' + g.slot} src={STUDIO_IMAGES[g.id]} alt="" />
      ))}
    </div>
  )
}
export function download(name: string, value: unknown, csv = false) {
  const data = csv ? String(value) : JSON.stringify(value, null, 2) + '\n'
  const url = URL.createObjectURL(
    new Blob([data], { type: csv ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function Save({
  name,
  value,
  children,
  csv = false,
}: {
  name: string
  value: unknown
  children: ReactNode
  csv?: boolean
}) {
  return (
    <button className="light" onClick={() => download(name, value, csv)}>
      <FileDown />
      {children}
    </button>
  )
}
export function chooseJson<T = unknown>(text: string): T {
  try {
    return JSON.parse(text.trim().replace(/^\ufeff/, ''))
  } catch {
    throw Error('Couldn’t read the JSON file. Check that it uses UTF-8 encoding.')
  }
}

export function fileError(e: unknown) {
  const msg = e instanceof Error ? e.message : 'Check the files and try again.'
  const lines = msg.split('\n')
  return (
    lines.slice(0, 4).join('\n') +
    (lines.length > 4 ? '\nAdditional issues · ' + (lines.length - 4) : '')
  )
}

export function Files({
  label,
  accept,
  multiple = false,
  load,
  dark = false,
  help,
}: {
  label: string
  accept: string
  multiple?: boolean
  load: (all: File[]) => Promise<string | void>
  dark?: boolean
  help?: string
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [error, warn] = useState(''),
    [note, notify] = useState(''),
    [busy, set] = useState(false)
  async function read(files: File[]) {
    if (!files.length || busy) return
    set(true)
    warn('')
    notify('')
    try {
      if (
        files.length > 150 ||
        files.some((f) => f.size > 12 * 1024 * 1024) ||
        files.reduce((a, f) => a + f.size, 0) > 32 * 1024 * 1024
      )
        throw Error('Choose up to 150 files, with a limit of 12 MB per file and 32 MB total.')
      notify((await load(files)) || '')
    } catch (e) {
      warn(fileError(e))
    } finally {
      set(false)
    }
  }
  return (
    <div className="load">
      <input
        ref={ref}
        type="file"
        accept={accept}
        hidden
        aria-label={label}
        multiple={multiple}
        onChange={(e) => {
          const files = Array.from(e.currentTarget.files || [])
          e.currentTarget.value = ''
          void read(files)
        }}
      />
      <button className={dark ? 'solid' : 'light'} disabled={busy} onClick={() => ref.current?.click()}>
        <Upload />
        {busy ? 'Checking…' : label}
      </button>
      {help && <small>{help}</small>}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {note && (
        <p role="status" className="success">
          <Check />
          {note}
        </p>
      )}
    </div>
  )
}
export function Start({
  kicker,
  title,
  summary,
  action,
  demo,
  pieces,
}: {
  kicker: string
  title: ReactNode
  summary: string
  action: ReactNode
  demo: () => void
  pieces: Garment[]
}) {
  return (
    <div className="arrival">
      <div className="lead">
        <div className="eyebrow">{kicker}</div>
        <h1>{title}</h1>
        <p className="intro">{summary}</p>
        <div className="loader">{action}</div>
        <button className="text-link" onClick={demo}>
          Open sample <ArrowRight />
        </button>
      </div>
      <figure className="cover-art">
        <Plate pieces={pieces} hero />
        <figcaption>From the DRESSCODE catalog</figcaption>
      </figure>
    </div>
  )
}
export function Stat({ name, n, sub }: { name: string; n: ReactNode; sub?: ReactNode }) {
  return (
    <div className="stat">
      <dt>{name}</dt>
      <dd>
        {n}
        {sub && <small>{sub}</small>}
      </dd>
    </div>
  )
}
export function Note({ children }: { children: ReactNode }) {
  return <div className="note">{children}</div>
}
export function Demo({ show }: { show: boolean }) {
  if (!show) return null
  return <p className="example">Sample · Fictional data</p>
}
export function Reset({ label = 'Clear', onReset }: { label?: string; onReset: () => void }) {
  const [asked, ask] = useState(false)
  if (!asked)
    return (
      <button className="text-link" onClick={() => ask(true)}>
        {label}
      </button>
    )
  return (
    <div className="confirm">
      <span>Clear this section’s data in this window?</span>
      <button
        className="danger"
        onClick={() => {
          onReset()
          ask(false)
        }}
      >
        Clear
      </button>
      <button className="text-link" onClick={() => ask(false)}>
        Cancel
      </button>
    </div>
  )
}
