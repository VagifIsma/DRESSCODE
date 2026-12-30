import { useRef, useState } from 'react'
import { Heart, X, Undo2, ArrowUpRight, CloudSun, SlidersHorizontal } from 'lucide-react'
import { useApp } from './controller'
import { Collage } from './common'
import { collection } from '../domain/taste'
import { discoveries, titleOf } from '../domain/stylist'

import { resetSelection } from '../domain/decisions'

export function Discover() {
  const { v, open, patch, edition, nearby } = useApp()
  const { profile: p, day } = v
  const votes = p.taste || []
  const [saved, view] = useState(false)
  const liked = votes
    .filter((x) => x.like)
    .map((x) => collection.find((o) => o.key === x.key)!)
    .filter(Boolean)
    .reverse()
  const [look, browse] = useState(0)
  const index = Math.min(look, Math.max(0, liked.length - 1))
  const pool = discoveries(v, edition)
  const outfit = saved ? liked[index] : pool[0]
  const start = useRef<{ x: number; y: number } | null>(null)
  const [dx, move] = useState(0)
  function save(taste: typeof votes) {
    patch((s) => ({
      ...s,
      profile: { ...s.profile, taste: taste.slice(-180) },
      day: s.day.selectionOrigin ? s.day : resetSelection(s.day),
    }))
  }
  function vote(like: boolean) {
    if (!outfit) return
    if (saved) {
      browse((index + (like ? 1 : liked.length - 1)) % liked.length)
      return
    }
    save([...votes, { like, at: Date.now(), key: outfit.key }])
  }
  const title = !outfit ? (saved ? 'No favorites yet' : 'You’ve seen all the ideas') : outfit.title
  const controls = (
    <div className="rate">
      {saved ? (
        <>
          <button className="outline" onClick={() => vote(false)} disabled={liked.length < 2}>
            Back
          </button>
          <button className="text-link" onClick={() => save(votes.filter((x) => x.key !== outfit.key))}>
            Remove
          </button>
          <button className="outline" onClick={() => vote(true)} disabled={liked.length < 2}>
            Next
          </button>
        </>
      ) : (
        <>
          <button className="outline" onClick={() => vote(false)}>
            <X size={21} />
            Pass
          </button>
          <button
            className="undo-rate"
            aria-label="Undo rating"
            disabled={!votes.length}
            onClick={() => save(votes.slice(0, -1))}
          >
            <Undo2 size={20} />
          </button>
          <button className="primary" onClick={() => vote(true)}>
            <Heart size={19} />
            Like
          </button>
        </>
      )}
    </div>
  )
  return (
    <section className="discover page" aria-label="Choose an outfit">
      <div className="idea-top">
        <button className="text-link" onClick={() => open({ kind: 'context' })}>
          <CloudSun size={20} />
          <span className="sr-only">Weather and plans · </span>
          {day.custom
            ? titleOf(day) +
              (day.weather.confirmed || !day.weather.manual ? ' · ' + day.weather.temp + '°' : '')
            : 'Plans and weather'}
        </button>
        <button
          className="text-link"
          aria-pressed={saved}
          onClick={() => {
            view(!saved)
            browse(0)
          }}
        >
          <span className="sr-only">Liked ideas · </span>
          <Heart size={17} fill={saved ? 'currentColor' : 'none'} />
          {saved ? 'Back to ideas' : 'Likes · ' + liked.length}
        </button>
      </div>
      <div className="idea-grid">
        <div
          className="idea-art"
          tabIndex={0}
          role="group"
          aria-label="Use the left and right arrow keys to browse"
          onKeyDown={(e) => {
            if (!e.repeat && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
              e.preventDefault()
              vote(e.key === 'ArrowRight')
            }
          }}
          onPointerDown={(e) => {
            if (e.isPrimary && e.button === 0) {
              start.current = { x: e.clientX, y: e.clientY }
              e.currentTarget.setPointerCapture(e.pointerId)
            }
          }}
          onPointerMove={(e) => {
            if (start.current && e.isPrimary) move(e.clientX - start.current.x)
          }}
          onPointerUp={(e) => {
            if (!start.current || !e.isPrimary) return
            const d = e.clientX - start.current.x
            if (Math.abs(d) > 65 && Math.abs(d) > Math.abs(e.clientY - start.current.y) * 1.35)
              vote(d > 0)
            start.current = null
            move(0)
          }}
          onPointerCancel={() => {
            start.current = null
            move(0)
          }}
        >
          {outfit ? (
            <div
              key={outfit.key}
              className="swipe-frame"
              style={{ transform: 'translateX(' + dx * 0.55 + 'px) rotate(' + dx / 35 + 'deg)' }}
            >
              <Collage items={outfit.pieces} />
            </div>
          ) : (
            <Heart size={56} strokeWidth={1} />
          )}
          {Math.abs(dx) > 45 && !saved && (
            <strong className="swipe-hint">{dx > 0 ? 'Like' : 'Pass'}</strong>
          )}
        </div>
        <div className="idea-copy">
          <div className="eyebrow">
            <span className="red-rule" />
            {saved
              ? 'Favorite ideas' + (liked.length ? ' · ' + (index + 1) + ' / ' + liked.length : '')
              : 'Outfit idea · ' + String(votes.length + 1).padStart(2, '0')}
          </div>
          <div className="idea-heading">
            <h1 aria-live="polite">{title}</h1>
          </div>
          {outfit ? (
            <>
              <p className="idea-pieces">{outfit.pieces.map((x) => x.name).join(' · ')}</p>
              {controls}
              <p className="idea-note">
                {saved
                  ? 'Choose an item below to find something similar in Baku.'
                  : !votes.length
                    ? 'Swipe right to like or left to skip.'
                    : pool[0]?.affinity > 0
                      ? 'This outfit features details you’ve liked before.'
                      : 'Your ratings also shape outfits from your wardrobe.'}
              </p>
            </>
          ) : (
            <>
              <p>
                {saved
                  ? 'Tap the heart on outfits you like.'
                  : 'Change your plans or preferences to see more ideas.'}
              </p>
              {saved ? (
                <button className="primary" onClick={() => view(false)}>
                  See ideas
                </button>
              ) : (
                <button className="outline" onClick={() => open({ kind: 'context' })}>
                  Edit plans
                </button>
              )}
            </>
          )}
          <div className="idea-actions">
            <button className="text-link" onClick={() => open({ kind: 'context', story: true })}>
              Adjust plans <ArrowUpRight size={16} />
            </button>
            <button
              className="text-link"
              aria-label="My style"
              onClick={() => open({ kind: 'preferences' })}
            >
              <SlidersHorizontal size={19} />
            </button>
          </div>
        </div>
      </div>
      <details className="dc-find">
        <summary>Find similar items in Baku</summary>
        <div className="actions">
          {outfit?.pieces.map((i) => (
            <button
              className="text-link"
              key={i.id}
              aria-label={'Search Baku · ' + i.name}
              onClick={() => nearby(i.asset)}
            >
              {i.name}
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      </details>
      {!!votes.length && (
        <button
          className="text-link"
          onClick={() =>
            open({
              kind: 'confirm',
              title: 'Start over?',
              text: 'This will clear your ratings for all outfit ideas. Your saved wardrobe outfits will stay in favorites.',
              button: 'Reset ratings',
              danger: true,
              action: () => {
                save([])
                view(false)
              },
            })
          }
        >
          Reset ratings · {votes.length}
        </button>
      )}
    </section>
  )
}
