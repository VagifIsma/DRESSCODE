import { t } from './Language'
import { useState } from 'react'
import { Check, ChevronRight, CloudSun } from 'lucide-react'
import { type Garment, colors } from '../domain/model'
import { matchGroups, forecastText, weatherAdvice } from '../domain/matches'
import { blockedBy } from '../domain/stylist'
import { togglePiece } from '../domain/compose'
import { useApp } from './controller'
import { ItemImage } from './common'
import '../styles/matches.css'

function Example({ item }: { item: Garment }) {
  if (!['beanie', 'brim', 'beret'].includes(item.id)) return <ItemImage item={item} />
  return (
    <svg
      viewBox="0 0 120 100"
      aria-hidden="true"
      fill={colors[item.color][1]}
      stroke="#382c244d"
      strokeWidth="1.2"
    >
      {item.id === 'beanie' ? (
        <>
          <path d="M26 69Q23 13 60 12Q97 13 94 69Z" />
          {[34, 42, 51, 60, 69, 78, 86].map((x) => (
            <path key={x} d={'M' + x + ' 65 Q' + x + ' 22 60 13'} fill="none" />
          ))}
          <rect x="21" y="60" width="78" height="24" rx="6" />
        </>
      ) : item.id === 'brim' ? (
        <>
          <ellipse cx="60" cy="65" rx="56" ry="15" />
          <path d="M29 60L36 26Q40 19 60 26Q80 19 84 26L91 60Q60 72 29 60" />
          <path fill="#48332c" d="M31 49Q60 58 89 49L91 60Q60 72 29 60" />
        </>
      ) : (
        <>
          <rect x="57" y="21" width="5" height="13" rx="2" />
          <path d="M23 65C-8 37 58 14 90 34Q119 55 90 64L84 72H29Z" />
          <path d="M26 65Q58 59 90 64" stroke="#ffffff66" />
        </>
      )}
    </svg>
  )
}
export function WeatherLink() {
  const { v, patch, open } = useApp()
  return (
    <button
      className="match-weather"
      onClick={() =>
        open({ kind: 'context', weatherFirst: true, onSave: (day) => patch((s) => ({ ...s, day })) })
      }
    >
      <CloudSun size={21} />
      <span>
        <b>{forecastText(v.day)}</b>
        <small>{weatherAdvice(v.day)}</small>
      </span>
      <ChevronRight size={16} />
    </button>
  )
}
export function Matches({
  item,
  groups,
  selected,
  select,
}: {
  item: Garment
  groups: ReturnType<typeof matchGroups>
  selected: Garment[]
  select: (ids: string[]) => void
}) {
  const { v } = useApp()
  const [preview, show] = useState('')
  const reason = blockedBy(item, v.day, v.profile)
  return (
    <section className="matches">
      <h3>{t('Wear it with')}</h3>
      <WeatherLink />
      {reason && <p role="status">This item is {reason}. Change your plans or choose another piece.</p>}
      <p className="match-note">Your pieces come first. Style ideas are examples you can look for.</p>
      {groups.map((g) => (
        <section key={g.key}>
          <h4>{t(g.title)}</h4>
          <div className="match-strip">
            {g.entries.map(({ item: i, idea, reason: why }) => {
              const active = idea ? preview === i.id : selected.some((x) => x.id === i.id)
              return (
                <button
                  key={(idea ? 'idea' : 'own') + i.id}
                  aria-pressed={active}
                  onClick={() => {
                    if (idea) show(active ? '' : i.id)
                    else {
                      show('')
                      select(togglePiece(selected, i).map((x) => x.id))
                    }
                  }}
                >
                  <span className="match-img">
                    {idea ? <Example item={i} /> : <ItemImage item={i} />}{' '}
                    {active && <Check size={17} />}
                  </span>
                  <small>{t(idea ? 'Style idea' : 'Yours')}</small>
                  <strong>{i.name}</strong>
                  <span>{why}</span>
                </button>
              )
            })}
          </div>
          {g.entries
            .filter((x) => x.idea && preview === x.item.id)
            .map(({ item: i }) => (
              <div key={i.id} className="match-pair">
                <ItemImage item={item} />
                <Example item={i} />
                <small>
                  {colors[i.color][0]} · {i.name} · Example only
                </small>
              </div>
            ))}
        </section>
      ))}
      {!groups.length && (
        <p>No suitable matches for these settings. Check your plans or add more clothes.</p>
      )}
    </section>
  )
}
