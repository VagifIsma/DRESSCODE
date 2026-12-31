import { t } from './Language'
import { Moments, Stylist } from './Moments'
import { NetworkPanel, useNetwork, Collect } from './Network'
import { Preferences, Discussion } from './Circle'
import { recreate } from '../domain/circle'
import { nearest, tag } from '../domain/fashion'
import { directory } from './Markets'
import { useEffect, useState, useRef } from 'react'
import { Bookmark, RefreshCw, Star, UserPlus, Check, Trash2, ArrowRight } from 'lucide-react'
import { api } from '../storage/api'
import { named } from '../domain/catalog'
import {
  feeds,
  previewLook,
  renderLook,
  sharedLook,
  type Action,
  type Feed,
  type Page,
} from '../domain/community'
import { Chips, Collage, Empty, getError } from './common'
import { useApp, type SocialSection } from './controller'
import '../styles/community.css'

const empty = {
  inspiration: 'Choose a collection, or save a look from Latest.',
  personal: 'No members with a public profile have shared an outfit yet.',
  week: 'Share a look to enter this week’s challenge.',
  latest: 'No shared outfits yet. Be the first to share a favorite.',
  following: 'Follow a member in Latest to see their outfits here.',
  saved: 'Bookmark a shared outfit to keep it here.',
  mine: 'Share a favorite to see it here. You can remove it at any time.',
}
export default function Community({ owner, section }: { owner: string; section: SocialSection }) {
  if (import.meta.env.VITE_STATIC_PREVIEW === '1')
    return (
      <p className="dc-panel">
        Community sharing needs a shared Dress Code server. Your wardrobe stays in this browser.
      </p>
    )
  return <Gallery owner={owner} section={section} />
}
function Gallery({ owner, section }: { owner: string; section: SocialSection }) {
  const { v, open } = useApp()
  const start: Record<SocialSection, Feed> = {
    community: 'latest',
    following: 'following',
    posts: 'mine',
    bookmarks: 'saved',
    collections: 'inspiration',
    share: 'latest',
  }
  const [search, find] = useState('')
  const [season, climate] = useState(''),
    [occasion, event] = useState(''),
    [style, fit] = useState('')
  const [term, apply] = useState('')
  const [query, set] = useState<{ feed: Feed; page: number }>({ feed: start[section], page: 0 })
  const marker = useRef<HTMLButtonElement>(null)
  const [loading, loadingMore] = useState(false)
  const [data, show] = useState<Page>()
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const [notice, say] = useState('')
  const [draft, choose] = useState<string | undefined>(
    section === 'share' ? (v.saved[0]?.id ?? '') : undefined,
  )
  const [area, region] = useState<string>()
  const [share, consent] = useState(false)
  const place = v.day.weather.place
  useEffect(() => {
    let live = true
    if (draft && place)
      directory()
        .then((rows) => {
          const p = nearest(rows, place.latitude, place.longitude)
          if (live) region(p ? tag(p) : undefined)
        })
        .catch(() => {})
    return () => {
      live = false
    }
  }, [draft, place])
  const favorite = v.saved.find((l) => l.id === draft)
  const items = favorite ? named(favorite.items, v.items) : []
  const preview = previewLook(items)
  const ready =
    favorite &&
    items.length === favorite.items.length &&
    items.every((i) => i.status !== 'archive') &&
    sharedLook.safeParse(preview).success
  const { feed, page } = query
  const [label, folder] = useState('')
  const net = useNetwork(owner, () => visit(feed))
  const guest = owner === 'guest'
  useEffect(() => {
    if (guest) return
    let active = true
    loadingMore(true)
    api<Page>(
      'community?feed=' +
        feed +
        '&page=' +
        page +
        '&label=' +
        encodeURIComponent(label) +
        '&q=' +
        encodeURIComponent(term),
      'GET',
      undefined,
      owner,
    )
      .then((result) => {
        if (!active) return
        show((old) =>
          page && old && feed === 'personal'
            ? {
                more: result.more && result.posts.length > 0,
                posts: [
                  ...old.posts,
                  ...result.posts.filter((p) => !old.posts.some((x) => x.id === p.id)),
                ],
              }
            : result,
        )
        loadingMore(false)
      })
      .catch((e) => {
        if (active) {
          warn(getError(e))
          loadingMore(false)
        }
      })
    return () => {
      active = false
    }
  }, [query, feed, page, guest, owner, label, term])
  useEffect(() => {
    if (!marker.current || loading || error || !data?.more || feed !== 'personal') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((x) => x.isIntersecting)) {
          observer.disconnect()
          set({ feed, page: page + 1 })
        }
      },
      { rootMargin: '240px' },
    )
    observer.observe(marker.current)
    return () => observer.disconnect()
  }, [feed, page, loading, error, data])
  function visit(next: Feed, offset = 0) {
    warn('')
    say('')
    show(undefined)
    set({ feed: next, page: offset })
  }
  async function act(action: Action) {
    if (busy) return
    wait(true)
    warn('')
    say('')
    try {
      await api('community', 'POST', action, owner)
      if (action.kind === 'publish') {
        choose(undefined)
        visit('mine')
        say('Shared with your selected audience.')
      } else {
        visit(feed)
        if (action.kind === 'remove') say('Post removed. Your personal favorite is unchanged.')
      }
    } catch (e) {
      warn(getError(e))
    } finally {
      wait(false)
    }
  }
  if (guest)
    return (
      <Empty
        title="Style community"
        copy="Sign in to browse member looks, rate outfits and follow creators. Your wardrobe stays private."
      >
        <button className="primary" onClick={() => open({ kind: 'account' })}>
          Sign in or create account <ArrowRight size={18} />
        </button>
      </Empty>
    )
  const shown = data?.posts
    .filter((post) => {
      const garments = renderLook(post.pieces)
      const average = (key: 'warmth' | 'formal') =>
        garments.reduce((a, b) => a + b[key], 0) / garments.length
      const w = average('warmth'),
        f = average('formal')
      if (
        (season === 'summer' && w > 1.5) ||
        (season === 'winter' && w < 2) ||
        (season === 'mid' && (w < 1 || w > 2.5))
      )
        return false
      if (
        (occasion === 'work' && f < 2) ||
        (occasion === 'casual' && f >= 2) ||
        (occasion === 'formal' && f < 3)
      )
        return false
      return !style || garments.some((g) => g.fit === style)
    })
    .map((post) => ({
      post,
      match: feed === 'personal' ? recreate(v.items, post.pieces, v.day.date).score : 0,
    }))
    .sort((a, b) => b.match - a.match)
  const refresh = () => {
    visit(feed)
    net.reload()
  }
  return (
    <div className="dc-community">
      {section !== 'following' && (
        <form
          className="member-search"
          onSubmit={(e) => {
            e.preventDefault()
            apply(search.trim())
            visit('latest')
          }}
        >
          <input
            type="search"
            aria-label="Find a creator"
            placeholder="Style, brand, country, city or member"
            value={search}
            maxLength={48}
            onChange={(e) => find(e.target.value)}
          />
          <button className="outline">{t('Search')}</button>
          {term && (
            <button
              type="button"
              className="text-link"
              onClick={() => {
                apply('')
                find('')
                visit('latest')
              }}
            >
              {t('Clear')}
            </button>
          )}
        </form>
      )}
      {section === 'community' && <Moments owner={owner} term={term} />}
      {section === 'community' && (
        <details className="dc-find">
          <summary>Filter looks {season || occasion || style ? '· Active' : ''}</summary>
          <p>Estimates based on the pieces on this page.</p>
          <label className="field">
            Season
            <select value={season} onChange={(e) => climate(e.target.value)}>
              <option value="">All seasons</option>
              <option value="summer">Summer</option>
              <option value="mid">Spring &amp; autumn</option>
              <option value="winter">Winter</option>
            </select>
          </label>
          <label className="field">
            Occasion
            <select value={occasion} onChange={(e) => event(e.target.value)}>
              <option value="">All occasions</option>
              <option value="casual">Casual</option>
              <option value="work">Work</option>
              <option value="formal">Formal</option>
            </select>
          </label>
          <label className="field">
            Fit
            <select value={style} onChange={(e) => fit(e.target.value)}>
              <option value="">All fits</option>
              <option value="loose">Relaxed</option>
              <option value="regular">Regular</option>
              <option value="slim">Slim</option>
            </select>
          </label>
          <button
            className="text-link"
            onClick={() => {
              climate('')
              event('')
              fit('')
            }}
          >
            Reset filters
          </button>
        </details>
      )}
      <Preferences owner={owner} refresh={refresh} />
      <NetworkPanel state={net} owner={owner} />
      {feed === 'inspiration' && (
        <div className="dc-fields">
          {net.data?.collections.map((n) => (
            <button
              key={n}
              className="outline"
              aria-pressed={n === label}
              onClick={() => {
                folder(n)
                visit('inspiration')
              }}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      {feed === 'personal' && (
        <p>
          Discover members with similar styles. Looks are ranked on your device by matches with your
          ready pieces.
        </p>
      )}
      {feed === 'week' && (
        <p>
          Look of the week · All looks shared since Monday UTC compete by number of voters, then average
          rating.
        </p>
      )}
      <div className="dc-toolbar">
        {section !== 'following' && (
          <Chips
            options={{
              latest: feeds.latest,
              personal: 'Similar styles',
              week: feeds.week,
              saved: feeds.saved,
              mine: feeds.mine,
              inspiration: feeds.inspiration,
            }}
            label="Community feed"
            value={feed}
            change={(next) => visit(next)}
          />
        )}
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            consent(false)
            region(undefined)
            choose(draft === undefined ? (v.saved[0]?.id ?? '') : undefined)
          }}
        >
          {draft === undefined ? 'Share a favorite' : 'Cancel sharing'}
        </button>
        <button className="text-link" disabled={busy} onClick={() => visit(feed)}>
          <RefreshCw size={16} /> {t('Refresh')}
        </button>
      </div>
      {draft !== undefined && (
        <div className="dc-publish">
          {favorite && ready && (
            <div className="look-art">
              <Collage items={renderLook(preview)} small />
            </div>
          )}
          <div>
            <div className="dc-eyebrow">Private preview</div>
            {!v.saved.length ? (
              <p>Save an outfit with the heart in Today, then return here to share it.</p>
            ) : (
              <>
                <label className="field">
                  Choose a favorite
                  <select value={draft} onChange={(e) => choose(e.target.value)}>
                    {v.saved.map((l, i) => (
                      <option key={l.id} value={l.id}>
                        {i + 1}. {l.title}
                      </option>
                    ))}
                  </select>
                </label>
                {ready ? (
                  <>
                    <p>
                      Members see these illustrations and colors under a generated alias. Your photos,
                      login, outfit title and measurements stay private.
                    </p>
                    <p>
                      Shared copies stay here until you remove the post or delete your account. Your post
                      audience follows the privacy setting under Friends.
                    </p>
                    {area && !net.data?.private && (
                      <label>
                        <input
                          type="checkbox"
                          checked={share}
                          onChange={(e) => consent(e.target.checked)}
                        />{' '}
                        Include this look in the regional color sample for {area}. This saves the region
                        with the post until removal.
                      </label>
                    )}
                    <button
                      className="primary mt"
                      disabled={busy}
                      onClick={() =>
                        void act({
                          kind: 'publish',
                          pieces: preview,
                          region: share && !net.data?.private ? area : undefined,
                        })
                      }
                    >
                      Publish to community
                    </button>
                  </>
                ) : (
                  <p>Choose a complete outfit with shoes and no missing or archived items.</p>
                )}
              </>
            )}
          </div>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status" className="muted">
        {notice || (!data && !error ? 'Loading outfits…' : '')}
      </p>
      {data && data.posts.length > 0 && !shown?.length && (
        <p>No matches on this page. Adjust your filters or try the next page.</p>
      )}
      {data && !data.posts.length && (
        <p className="intro">{term ? 'No visible outfits match this search.' : empty[feed]}</p>
      )}
      <div className="dc-feed" aria-busy={busy}>
        {shown?.map(({ post, match }) => {
          const { id, mine, rating, saved, following } = post
          return (
            <article className="dc-post" key={id}>
              <div className="dc-byline">
                {mine ? <strong>Your look</strong> : <Stylist owner={owner} alias={post.alias} />}
                {!mine && (
                  <button
                    disabled={busy}
                    className="text-link"
                    aria-pressed={following}
                    onClick={() => void act({ kind: 'follow', id, on: !following })}
                  >
                    {following ? <Check size={16} /> : <UserPlus size={16} />}
                    {following ? 'Following' : 'Follow'}
                  </button>
                )}
              </div>
              {post.verified && <small>✓ Verified stylist</small>}
              {post.bio && <p>{post.bio}</p>}
              {feed === 'personal' && <small>{match}% wardrobe match</small>}
              <div className="look-art">
                <Collage items={renderLook(post.pieces)} small />
                <button
                  className="dc-preview-link"
                  onClick={() => open({ kind: 'fitting', pieces: renderLook(post.pieces) })}
                >
                  Try this look <ArrowRight size={16} />
                </button>
              </div>
              <div className="dc-byline">
                <span>
                  {post.votes
                    ? post.average.toFixed(1) +
                      ' / 5 · ' +
                      post.votes +
                      (post.votes === 1 ? ' rating' : ' ratings')
                    : 'No ratings yet'}
                </span>
                {mine ? (
                  <button
                    className="text-link"
                    disabled={busy}
                    onClick={() =>
                      open({
                        kind: 'confirm',
                        title: 'Remove this post?',
                        text: 'This also removes its ratings and bookmarks. Your private outfit stays in Favorites.',
                        button: 'Remove post',
                        danger: true,
                        action: () => act({ kind: 'remove', id }),
                      })
                    }
                  >
                    <Trash2 size={16} /> Remove
                  </button>
                ) : (
                  <button
                    className="text-link"
                    disabled={busy}
                    aria-pressed={saved}
                    onClick={() => void act({ kind: 'bookmark', id, on: !saved })}
                  >
                    <Bookmark size={17} fill={saved ? 'currentColor' : 'none'} />
                    {saved ? 'Bookmarked' : 'Bookmark'}
                  </button>
                )}
              </div>
              {!mine && (
                <div className="dc-stars" role="group" aria-label="Rate this outfit">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      aria-pressed={rating === n}
                      aria-label={'Rate ' + n + ' out of 5'}
                      disabled={busy}
                      onClick={() => void act({ kind: 'rate', id, rating: n })}
                    >
                      <Star size={21} fill={rating >= n ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                  {rating > 0 ? (
                    <button
                      className="text-link"
                      disabled={busy}
                      onClick={() => void act({ kind: 'rate', id, rating: 0 })}
                    >
                      Clear rating
                    </button>
                  ) : (
                    <small>Rate this look</small>
                  )}
                </div>
              )}
              <Collect post={post} send={net.send} />
              <Discussion post={post} owner={owner} refresh={refresh} />
            </article>
          )
        })}
      </div>
      <div className="dc-toolbar">
        {page > 0 && feed !== 'personal' && (
          <button className="outline" onClick={() => visit(feed, page - 1)}>
            Previous page
          </button>
        )}
        {data?.more && (
          <button
            className="outline"
            ref={marker}
            disabled={loading}
            onClick={() => set({ feed, page: page + 1 })}
          >
            Next page
          </button>
        )}
      </div>
    </div>
  )
}
