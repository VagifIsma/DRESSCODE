import { t } from './Language'
import { useEffect, useState, useRef } from 'react'
import { api, native } from '../storage/api'
import { useApp } from './controller'
import { getError } from './common'
import { Camera } from 'lucide-react'
type Entry = {
  id: string
  alias: string
  kind: string
  created: number
  tags: Record<string, string>
  mine: boolean
  bio?: string
}
const day = 86400000
const name = (alias: string) => 'Stylist ' + alias.slice(0, 8).toUpperCase()
async function resize(file: File) {
  if (!['image/jpeg', 'image/webp', 'image/png'].includes(file.type) || file.size > 8 * 1024 ** 2)
    throw Error('Choose a JPEG, PNG or WebP up to 8 MB.')
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(1, 960 / Math.max(image.width, image.height))
    canvas.width = Math.max(1, Math.round(image.width * ratio))
    canvas.height = Math.max(1, Math.round(image.height * ratio))
    canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.82, 0.65, 0.45]) {
      const src = canvas.toDataURL('image/jpeg', quality)
      if (src.length <= 320000) return src
    }
    throw Error('Try a smaller image.')
  } finally {
    image.close()
  }
}
function Composer({ owner, direct, done }: { owner: string; direct?: string; done: () => void }) {
  const [src, preview] = useState(''),
    [consent, agree] = useState(false),
    [kind, select] = useState(direct ? 'direct' : 'look'),
    [busy, set] = useState(false),
    [error, warn] = useState('')
  const [tags, change] = useState<Record<string, string>>({})
  async function choose(file: File) {
    set(true)
    agree(false)
    warn('')
    preview('')
    try {
      preview(await resize(file))
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function send() {
    if (!consent || !src || busy) return
    set(true)
    warn('')
    try {
      await api('moments', 'POST', { ...tags, kind, photo: src, consent, alias: direct }, owner)
      done()
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  return (
    <div className="dc-compose">
      {!direct && (
        <div className="dc-tabs">
          {['look', 'story'].map((k) => (
            <button
              key={k}
              aria-pressed={kind === k}
              onClick={() => {
                select(k)
                agree(false)
              }}
            >
              {k === 'story' ? 'Story · 24h' : 'Outfit photo'}
            </button>
          ))}
        </div>
      )}
      <label className="field">
        {t('Choose a photo')}
        <input
          type="file"
          disabled={busy}
          accept="image/jpeg,image/webp,image/png"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void choose(f)
          }}
        />
      </label>
      {src && (
        <>
          <img src={src} alt="Photo preview" />
          {!direct && (
            <div className="dc-tag-grid">
              {['style', 'brand', 'country', 'city'].map((k) => (
                <label key={k} className="field">
                  {k}
                  <input
                    maxLength={45}
                    placeholder="Optional"
                    value={tags[k] || ''}
                    onChange={(e) => {
                      agree(false)
                      change({ ...tags, [k]: e.target.value })
                    }}
                  />
                </label>
              ))}
            </div>
          )}
          <label>
            <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} />{' '}
            {direct
              ? 'Send this photo to ' + name(direct) + '. They can save a copy.'
              : 'I have permission to share this photo and tags with my profile audience. Open profiles are visible to all members.'}
          </label>
          <button className="primary" disabled={!consent || busy} onClick={() => void send()}>
            {busy
              ? 'Uploading…'
              : direct
                ? t('Send photo')
                : kind === 'story'
                  ? 'Share for 24 hours'
                  : 'Publish photo'}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
function Picture({
  owner,
  item,
  direct,
  refresh,
}: {
  owner: string
  item: Entry
  direct?: string
  refresh: () => void
}) {
  const el = useRef<HTMLElement>(null)
  const [src, set] = useState(''),
    [large, zoom] = useState(false),
    [error, warn] = useState('')
  useEffect(() => {
    let live = true
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return
      observer.disconnect()
      api<{ photo: string }>(
        'moments/' + item.id + (direct ? '?direct=' + direct : ''),
        'GET',
        undefined,
        owner,
      )
        .then((r) => {
          if (live) set(r.photo)
        })
        .catch(() => {
          if (live) warn('Photo unavailable')
        })
    })
    observer.observe(el.current!)
    return () => {
      live = false
      observer.disconnect()
    }
  }, [owner, item.id, direct])
  return (
    <article ref={el} className={large ? 'dc-shot expanded' : 'dc-shot'}>
      <button disabled={!src} aria-expanded={large} onClick={() => zoom(!large)}>
        {src ? (
          <img src={src} alt={Object.values(item.tags).filter(Boolean).join(' · ') || 'Shared photo'} />
        ) : (
          error || '…'
        )}
      </button>
      <small>
        {item.mine ? 'You' : name(item.alias)} · {new Date(item.created).toLocaleDateString()}
      </small>
      {large && (
        <>
          <span>{Object.values(item.tags).filter(Boolean).join(' · ')}</span>
          {!direct && <Stylist owner={owner} alias={item.alias} />}
          {item.mine && (
            <button
              className="text-link"
              onClick={() => {
                if (window.confirm('Remove this photo?'))
                  void api('moments/' + item.id, 'DELETE', undefined, owner)
                    .then(refresh)
                    .catch((e) => warn(getError(e)))
              }}
            >
              {t('Remove photo')}
            </button>
          )}
          {error && <span>{error}</span>}
        </>
      )}
    </article>
  )
}
export function Stylist({ owner, alias }: { owner: string; alias: string }) {
  const { open } = useApp()
  return (
    <button
      className="text-link"
      onClick={() =>
        open({ kind: 'custom', title: name(alias), body: <Profile owner={owner} alias={alias} /> })
      }
    >
      {name(alias)}
    </button>
  )
}
function Profile({ owner, alias }: { owner: string; alias: string }) {
  const [data, set] = useState<{ bio: string; followers: number; looks: number }>(),
    [error, warn] = useState('')
  useEffect(() => {
    api<NonNullable<typeof data>>('stylist/' + alias, 'GET', undefined, owner)
      .then(set)
      .catch((e) => warn(getError(e)))
  }, [owner, alias])
  return data ? (
    <>
      <p>{data.bio}</p>
      <strong>
        {data.followers} followers · {data.looks} illustrated looks
      </strong>
      <p>{alias}</p>
      <Moments owner={owner} author={alias} />
    </>
  ) : (
    <p>{error || 'Loading profile…'}</p>
  )
}
export function Moments({
  owner,
  direct,
  author,
  term = '',
  version = 0,
}: {
  owner: string
  direct?: string
  author?: string
  term?: string
  version?: number
}) {
  const [rows, show] = useState<Entry[]>([]),
    [error, warn] = useState(''),
    [tick, reload] = useState(0)
  const { open, close } = useApp()
  const refresh = () => reload((n) => n + 1)
  useEffect(() => {
    let live = true
    const params = new URLSearchParams({
      q: term,
      ...(direct ? { direct } : {}),
      ...(author ? { author } : {}),
    })
    api<Entry[]>('moments?' + params, 'GET', undefined, owner)
      .then((result) => {
        if (live) {
          show(result)
          warn('')
        }
      })
      .catch((e) => {
        if (live) {
          show([])
          warn(getError(e))
        }
      })
    return () => {
      live = false
    }
  }, [owner, direct, author, term, tick, version])
  useEffect(() => {
    const expiry = Math.min(...rows.filter((r) => r.kind === 'story').map((r) => r.created + day))
    if (!isFinite(expiry)) return
    const timer = setTimeout(
      () => show((list) => list.filter((r) => r.kind !== 'story' || r.created + day > Date.now())),
      Math.max(1, expiry - Date.now()),
    )
    return () => clearTimeout(timer)
  }, [rows])
  return (
    <>
      {!author && (
        <button
          className="dc-preview-link"
          onClick={() =>
            open({
              kind: 'custom',
              title: direct ? t('Send photo') : 'Share a photo',
              body: (
                <Composer
                  owner={owner}
                  direct={direct}
                  done={() => {
                    close()
                    refresh()
                  }}
                />
              ),
            })
          }
        >
          <Camera size={18} />
          {direct ? t('Send photo') : t('Add outfit photo or story')}
        </button>
      )}
      {['story', 'look', 'direct'].map((kind) => {
        const group = rows.filter((x) => x.kind === kind)
        return group.length ? (
          <section key={kind}>
            <h3>
              {kind === 'story' ? t('Stories · 24h') : direct ? t('Shared photos') : t('Outfit photos')}
            </h3>
            <div className={'dc-roll ' + kind}>
              {group.map((item) => (
                <Picture key={item.id} item={item} owner={owner} direct={direct} refresh={refresh} />
              ))}
            </div>
          </section>
        ) : null
      })}
      {error && <p role="alert">{error}</p>}
    </>
  )
}
export function PushToggle({ owner }: { owner: string }) {
  const [status, set] = useState<{ publicKey: string; active: boolean }>(),
    [error, warn] = useState('')
  useEffect(() => {
    if (!native && 'PushManager' in window && 'serviceWorker' in navigator)
      api<NonNullable<typeof status>>('push', 'GET', undefined, owner)
        .then(set)
        .catch(() => {})
  }, [owner])
  if (!status?.publicKey) return null
  async function toggle() {
    if (!status) return
    try {
      if (!status.active && (await Notification.requestPermission()) !== 'granted')
        throw Error('Allow notifications in your browser settings.')
      const reg = await navigator.serviceWorker.getRegistration()
      if (!reg?.active) throw Error('Reload the app and try again.')
      const last = await reg.pushManager.getSubscription()
      const subscription = status.active
        ? null
        : (last ??
          (await reg.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: status.publicKey,
          })))
      await api('push', 'POST', { subscription }, owner)
      if (!subscription) await last?.unsubscribe()
      set({ ...status, active: !status.active })
      warn('')
    } catch (e) {
      warn(getError(e))
    }
  }
  return (
    <>
      <button onClick={() => void toggle()}>
        {status.active ? 'Disable' : 'Enable'} message notifications on this browser
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
