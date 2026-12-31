import { t } from './Language'
import { PushToggle, Stylist } from './Moments'
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Camera,
  Shirt,
  Sparkles,
  PanelsTopLeft,
  Heart,
  Bookmark,
  Bell,
  MessageCircle,
  Plus,
} from 'lucide-react'
import { useApp } from './controller'
import { api } from '../storage/api'
import type { Circle } from '../domain/circle'
import { useNetwork, Duo, NetworkPanel } from './Network'
import { Preferences } from './Circle'
import { getError } from './common'
import '../styles/community.css'

const titles = {
  create: 'Create',
  messages: 'Messages',
  alerts: 'Notifications',
  friends: 'Connections',
  privacy: 'Community settings',
}
type Panel = keyof typeof titles
function PanelBody({ panel }: { panel: Panel }) {
  const { go, open, session } = useApp()
  const owner = session.cache?.key || 'guest'
  if (panel === 'create')
    return (
      <div className="action-list">
        {[
          { icon: Camera, text: 'Add from photo', run: () => open({ kind: 'photo' }) },
          { icon: Shirt, text: 'Add item to wardrobe', run: () => open({ kind: 'pick' }) },
          { icon: PanelsTopLeft, text: 'Build an outfit', run: () => open({ kind: 'compose' }) },
          { icon: Sparkles, text: 'Suggest an outfit', run: () => open({ kind: 'context' }) },
          { icon: Heart, text: 'Share a favorite', run: () => go('ideas', 'share') },
          { icon: Bookmark, text: 'Organize collections', run: () => go('ideas', 'collections') },
        ].map(({ icon: Icon, text, run }) => (
          <button key={text} onClick={run}>
            <Icon size={20} />
            {text}
            <ArrowRight size={17} />
          </button>
        ))}
      </div>
    )
  if (owner === 'guest')
    return (
      <div className="personal-empty">
        <p>
          {import.meta.env.VITE_STATIC_PREVIEW === '1'
            ? 'The guest preview keeps your wardrobe on this device. Social features require a connected server.'
            : 'Sign in to connect with other members.'}
        </p>
        {import.meta.env.VITE_STATIC_PREVIEW !== '1' && (
          <button className="primary" onClick={() => open({ kind: 'account' })}>
            Sign in or create account
          </button>
        )}
      </div>
    )
  return <MemberPanel owner={owner} panel={panel} key={owner} />
}
function MemberPanel({ owner, panel }: { owner: string; panel: Panel }) {
  const net = useNetwork(owner, () => {})
  const [peer, pick] = useState('')
  const [circle, set] = useState<Circle>()
  const [error, warn] = useState('')
  const { open } = useApp()
  useEffect(() => {
    if (panel !== 'alerts') return
    let active = true
    const poll = () =>
      api<Circle>('circle', 'GET', undefined, owner)
        .then((d) => {
          if (active) set(d)
        })
        .catch((e) => {
          if (active) warn(getError(e))
        })
    void poll()
    const timer = setInterval(() => {
      if (!document.hidden) void poll()
    }, 12000)
    return () => {
      clearInterval(timer)
      active = false
    }
  }, [panel, owner])
  if (panel === 'privacy') return <Preferences owner={owner} refresh={net.reload} expanded />
  if (panel === 'friends') return <NetworkPanel owner={owner} state={net} expanded />
  if (error || net.error) return <p role="alert">{error || net.error}</p>
  if (!net.data) return <p>Loading connections…</p>
  const friends = net.data.contacts.filter((c) => c.mutual)
  const requests = net.data.contacts.filter((c) => c.incoming)
  const contacts = () => openPanel(open, 'friends')
  if (panel === 'messages') {
    const active = friends.find((c) => c.alias === peer) ?? friends[0]
    return active ? (
      <>
        <label className="field">
          Conversation
          <select value={active.alias} onChange={(e) => pick(e.target.value)}>
            {friends.map((c) => (
              <option key={c.alias} value={c.alias}>
                Stylist {c.alias.slice(0, 8).toUpperCase()}
              </option>
            ))}
          </select>
        </label>
        <Duo owner={owner} alias={active.alias} key={active.alias} send={net.send} />
      </>
    ) : (
      <>
        <p>Follow each other to start a private conversation and share outfit pieces.</p>
        <button className="outline" onClick={contacts}>
          Find friends
        </button>
      </>
    )
  }
  return (
    <div className="action-list">
      {requests.map((c) => (
        <button key={c.alias} onClick={contacts}>
          Follow request · Stylist {c.alias.slice(0, 8).toUpperCase()}
          <ArrowRight />
        </button>
      ))}
      <PushToggle owner={owner} />
      {circle?.inbox.map((i, k) => (
        <p key={i.post + k}>
          Stylist {i.alias.slice(0, 8).toUpperCase()} · {i.message}
        </p>
      ))}
      {circle && !requests.length && !circle.inbox.length && (
        <p>{circle.alerts ? 'No recent activity.' : 'Comments and reaction alerts are off.'}</p>
      )}
      <button onClick={() => openPanel(open, 'privacy')}>
        Notification preferences <ArrowRight />
      </button>
    </div>
  )
}
export function openPanel(open: ReturnType<typeof useApp>['open'], panel: Panel) {
  open({ kind: 'custom', title: t(titles[panel]), body: <PanelBody panel={panel} /> })
}
export function QuickActions() {
  const { open } = useApp()
  return (
    <div className="quick-actions">
      {(
        [
          { key: 'create', icon: Plus },
          { key: 'alerts', icon: Bell },
          { key: 'messages', icon: MessageCircle },
        ] as const
      ).map(({ key, icon: Icon }) => (
        <button
          type="button"
          key={key}
          aria-label={t(titles[key])}
          title={t(titles[key])}
          onClick={() => openPanel(open, key)}
        >
          <Icon size={20} />
        </button>
      ))}
    </div>
  )
}
export function SocialStats({ owner }: { owner: string }) {
  const { open, go } = useApp()
  const { data } = useNetwork(owner, () => {})
  if (!data) return null
  return (
    <>
      <Stylist owner={owner} alias={data.alias} />
      <div className="personal-counts">
        <button onClick={() => go('ideas', 'posts')}>
          <strong>{data.posts}</strong>
          {t('Posts')}
        </button>
        <button onClick={() => openPanel(open, 'friends')}>
          <strong>{data.followers}</strong>
          {t('Followers')}
        </button>
        <button onClick={() => openPanel(open, 'friends')}>
          <strong>{data.following}</strong>
          {t('Following')}
        </button>
      </div>
      <div className="dc-tabs">
        <button onClick={() => go('ideas', 'posts')}>{t('My posts')}</button>
        <button onClick={() => go('ideas', 'bookmarks')}>{t('Bookmarks')}</button>
        <button onClick={() => go('ideas', 'collections')}>{t('Collections')}</button>
      </div>
    </>
  )
}
