import { useRef, useEffect, useState, useMemo } from 'react'
import { useApp } from './controller'
import { colors, plusDay, occasions, type Occasion, condition, type Weather } from '../domain/model'
import { outlook, summary, type Pulse } from '../domain/pulse'
import { brief, tag, nearest, type Area, archive } from '../domain/fashion'
import { directory, countryName } from './Markets'
import { api } from '../storage/api'
import { insights, plan } from '../domain/studio'
import { Collage } from './common'
const title = (p: Area) => p.city + ' · ' + countryName(p.country)
function MapView({
  data,
  selected,
  overlay,
  choose,
}: {
  data: Area[]
  selected: Area[]
  overlay: Map<string, Pulse>
  choose: (p: Area) => void
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current!.getContext('2d')!
    const x = (lng: number) => (lng + 180) * 4,
      y = (lat: number) => (90 - lat) * 4
    ctx.fillStyle = '#142c30'
    ctx.fillRect(0, 0, 1440, 720)
    ctx.fillStyle = '#e7dac509'
    for (let n = 0; n < 1440; n += 60) ctx.fillRect(n, 0, 1, 720)
    for (let n = 0; n < 720; n += 60) ctx.fillRect(0, n, 1440, 1)
    ctx.fillStyle = '#eee6ca77'
    for (const p of data) ctx.fillRect(x(p.lng), y(p.lat), 2, 2)
    const seen = new Set<string>()
    for (const p of data) {
      const k = tag(p),
        color = overlay.get(k)?.periods[0]?.color
      if (!color || seen.has(k)) continue
      seen.add(k)
      ctx.fillStyle = colors[color][1]
      ctx.strokeStyle = 'white'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.arc(x(p.lng), y(p.lat), 9, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    ctx.font = 'bold 23px sans-serif'
    for (const p of selected) {
      ctx.fillStyle = '#ffbc87'
      ctx.beginPath()
      ctx.arc(x(p.lng), y(p.lat), 7, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillText(p.city, Math.min(1430 - ctx.measureText(p.city).width, x(p.lng) + 11), y(p.lat) - 12)
    }
  }, [data, selected, overlay])
  return (
    <canvas
      ref={ref}
      width="1440"
      height="720"
      aria-label="World city map. Use city search for keyboard access."
      style={{ width: '100%', borderRadius: 16, cursor: 'crosshair' }}
      onClick={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        const p = nearest(
          data,
          90 - (180 * (e.clientY - box.top)) / box.height,
          (360 * (e.clientX - box.left)) / box.width - 180,
        )
        if (p) choose(p)
      }}
    />
  )
}
function PersonalPalette() {
  const { v } = useApp()
  const items = new Map(v.items.map((x) => [x.id, x.color]))
  const start = plusDay(v.day.date, -29)
  const looks = v.diary
    .filter((w) => w.date >= start && w.date <= v.day.date && ['changed', 'worn'].includes(w.status))
    .map((w) => new Set((w.actual ?? w.items).map((id) => items.get(id)).filter((c) => c !== undefined)))
    .filter((s) => s.size)
  const shades = [...new Set(looks.flatMap((s) => [...s]))]
    .map((c) => ({ c, hits: looks.filter((s) => s.has(c)).length }))
    .sort((a, b) => b.hits - a.hits)
  const votes = v.profile.pairReactions ?? []
  return (
    <section className="signals">
      <b>Your palette · 30 days</b>
      {looks.length ? (
        <>
          <small>Colors in {looks.length} logged outfits with items still in your wardrobe</small>
          {shades.slice(0, 3).map(({ c, hits }) => (
            <div key={c} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: '50%',
                  background: colors[c][1],
                  border: '1px solid var(--line)',
                }}
              />
              {colors[c][0]}
              <b style={{ marginLeft: 'auto' }}>
                {hits} / {looks.length}
              </b>
            </div>
          ))}
        </>
      ) : (
        <small>Log what you wear on Today to see which shades recur.</small>
      )}
      <small>
        {votes.length
          ? votes.length + ' pair ratings · ' + votes.filter((r) => r.like).length + ' liked'
          : 'Tap a match under Wear it with to teach your stylist.'}
      </small>
    </section>
  )
}
function Outlook({ sample }: { sample?: Pulse }) {
  const [demo, set] = useState(false)
  const real = sample?.signals ?? []
  const example = !real.length && demo
  const rows = example
    ? outlook(
        [55, 50, 45, 40].map((n, i) => ({
          sample: 20,
          mix: { black: n },
          pieces: { Blazer: 30 - i * 5 },
        })),
      )
    : real
  return (
    <section className="signals">
      <h3>Now &amp; next · 30 days</h3>
      {!real.length && (
        <>
          <p>
            No reliable projection here yet. Each of four 30-day periods needs 10 distinct contributors
            and a recurring color or piece with a stable pattern.
          </p>
          <button className="text-link" aria-expanded={demo} onClick={() => set(!demo)}>
            {demo ? 'Hide example' : 'Show a sample forecast'}
          </button>
        </>
      )}
      {rows.length > 0 && (
        <>
          <p>
            {example
              ? 'Illustration only · fictional figures'
              : 'Regional public looks · latest look per member in each period'}
          </p>
          <small>
            Members per period, oldest first ·{' '}
            {example
              ? '20 / 20 / 20 / 20'
              : sample?.periods
                  .map((p) => p.sample)
                  .reverse()
                  .join(' / ')}
          </small>
          {rows.slice(0, 6).map((r) => (
            <details key={r.kind + r.label}>
              <summary>
                {r.label} · {r.history[0]}% → ~{r.projected}%
              </summary>
              <small>{r.kind === 'color' ? 'Color' : 'Garment'} · Last four periods</small>
              <div className="bars">
                {r.history
                  .slice()
                  .reverse()
                  .map((x, i) => (
                    <span key={i}>
                      {x}%<i style={{ height: 4 + x * 0.4 }} />
                    </span>
                  ))}
              </div>
              <small>
                Previous prediction missed by {r.error} percentage points in a single historical check.
              </small>
            </details>
          ))}
          <p>
            Each share counts looks featuring the piece or color. The estimate extends a four-period
            trend, reduced for recent errors and capped at a 15-point change. This small sample cannot
            represent a whole city.
          </p>
        </>
      )}
    </section>
  )
}
export default function Atlas() {
  const { v, session, edition } = useApp()
  const owner = session.cache!.key
  const [cities, load] = useState<Area[]>([]),
    [places, compare] = useState<Area[]>([])
  const [pulse, update] = useState<Pulse[]>([]),
    [q, search] = useState(''),
    [msg, say] = useState('')
  const [event, occasion] = useState<Occasion>('everyday'),
    [temp, heat] = useState(v.day.weather.temp),
    [sky, setSky] = useState(v.day.weather.sky)
  const [venue, setVenue] = useState('street')
  const index = useMemo(() => new Map(pulse.map((p) => [p.region, p])), [pulse])
  useEffect(() => {
    let live = true
    directory()
      .then((rows) => {
        if (!live) return
        load(rows)
        const saved = v.day.weather.place
        const first = saved && nearest(rows, saved.latitude, saved.longitude)
        compare(
          [first ?? rows.find((r) => r.city === 'Baku')!, rows.find((r) => r.city === 'Tokyo')!].filter(
            (x, i, a) => x && a.indexOf(x) === i,
          ),
        )
      })
      .catch(() => say('Reconnect to open the city directory.'))
    if (owner !== 'guest')
      api<Pulse[]>('pulse', 'GET', undefined, owner)
        .then((r) => {
          if (live) update(r)
        })
        .catch(() => say('Community statistics unavailable.'))
    return () => {
      live = false
    }
  }, [owner, v.day.weather.place])
  const pick = (p: Area) => {
    compare((old) => [p, ...old.filter((x) => x !== p)].slice(0, 3))
    search('')
  }
  const d = new Date(v.day.date + 'T12:00:00Z')
  const monday = plusDay(v.day.date, -((d.getUTCDay() + 6) % 7))
  const { wears, palette } = insights({
    ...v,
    diary: v.diary.filter((w) => w.date >= monday && w.date <= v.day.date),
    items: v.items.map((g) => ({ ...g, favorite: false })),
  })

  const trip = useMemo(
    () =>
      plan(
        {
          ...v,
          diary: v.diary.filter((w) => w.date < v.day.date),
          profile: { ...v.profile, covered: v.profile.covered || venue === 'covered' },
        },
        v.day.date,
        [event],
        { temp, later: temp, sky, manual: true, wind: 0 },
        true,
        edition,
      ).days[0],
    [v, event, venue, temp, sky, edition],
  )
  const first = places[0]
  return (
    <>
      <section className="dc-panel">
        <div className="eyebrow">Weekly edition · {monday}</div>
        <h2>Your week in style</h2>
        <p>
          {wears} confirmed looks since Monday ·{' '}
          {palette.join(', ') || 'Log an outfit to discover your palette.'}
        </p>
        {first && (
          <p>
            {first.city} · {summary(index.get(tag(first))?.periods[0] ?? { sample: 0 })}.{' '}
            {brief(v, first, edition).tip}
          </p>
        )}
        <PersonalPalette />
        <h3>Compare fashion cities</h3>
        <p>
          City stories are archive references. Style tips are editorial suggestions. Only shared outfits
          contribute to the regional outlook.
        </p>
        {owner === 'guest' && (
          <p>Sign in to load community observations. You can explore examples below.</p>
        )}
        <p>
          Click near a city or search below. Pale dots show the city directory. Colored circles show the
          leading shade in eligible regional samples. Orange labels mark your selection.
        </p>
        <MapView data={cities} selected={places} overlay={index} choose={pick} />
        <div className="dc-fields">
          {archive.map((a) => (
            <button
              className="text-link"
              key={a.city}
              onClick={() => {
                const p = cities.find((x) => x.city === a.city && x.country === a.country)
                if (p) pick(p)
              }}
            >
              {a.city}
            </button>
          ))}
        </div>
        <label className="field">
          Add a comparison city
          <input value={q} onChange={(e) => search(e.target.value)} />
        </label>
        {q.length >= 2 &&
          cities
            .filter((p) => p.city.toLowerCase().startsWith(q.toLowerCase()))
            .slice(0, 8)
            .map((p) => (
              <button className="outline" key={p.lat + ':' + p.lng} onClick={() => pick(p)}>
                {title(p)}
              </button>
            ))}
        <p>
          Up to three cities. Each period covers 30 days, newest first. Regional counts include one
          opt-in public look per member. No regional data is inferred from your location.
        </p>
      </section>
      <div className="dc-week">
        {places.map((p) => {
          const report = brief(v, p, edition),
            sample = index.get(tag(p))
          return (
            <article className="dc-panel" key={tag(p) + p.city}>
              <h3>{title(p)}</h3>
              <p>{p.region}</p>
              {report.local && (
                <p>
                  {report.local.story}{' '}
                  <a href={report.local.url} target="_blank" rel="noreferrer">
                    {report.local.source} · {report.local.year}
                  </a>
                </p>
              )}
              {report.notes.map((n) => (
                <p key={n.id}>
                  {n.explanation} · {n.source}
                </p>
              ))}
              {!sample && <p>No qualifying recent community sample.</p>}
              {sample?.periods.map((r, i) => (
                <div key={i}>
                  <p>
                    {i === 0 ? 'Latest' : i + ' period(s) ago'} · {summary(r)}
                  </p>
                  {r.color && (
                    <div
                      style={{
                        height: 9,
                        borderRadius: 8,
                        border: '1px solid #777',
                        width: r.share + '%',
                        background: colors[r.color][1],
                      }}
                    />
                  )}
                </div>
              ))}
              <Outlook sample={sample} />
              {sample?.season ? (
                <p>
                  Q{sample.season.quarter} seasonal estimate · {colors[sample.season.color][0]} in about{' '}
                  {sample.season.share}% of looks, based on the same quarter in the last two years.
                </p>
              ) : (
                <p>Seasonal estimates need two prior years of comparable quarterly data.</p>
              )}
              <button className="text-link" onClick={() => compare(places.filter((x) => x !== p))}>
                Remove city
              </button>
            </article>
          )
        })}
      </div>
      <section className="dc-panel">
        <h3>Travel briefing · {first?.city ?? 'choose a city'}</h3>
        <p>
          Use the destination’s expected conditions and confirm the venue’s dress code. Local fashion
          examples are inspiration only.
        </p>
        {first && <p>{brief(v, first, edition).local?.idea}</p>}
        {first?.country === 'JP' && (
          <p>
            For a ryokan, pack clean socks and footwear you can slip off at the entrance.{' '}
            <a
              target="_blank"
              rel="noreferrer"
              href="https://www.japan.travel/en/guide/understanding-and-mastering-japanese-manners-and-etiquette/"
            >
              Japan National Tourism Organization ↗
            </a>
          </p>
        )}
        {first?.country === 'IT' && first.city === 'Milan' && (
          <p>
            Visiting the Duomo? Pack a sleeved top with a high neckline and longer bottoms. Leave hats
            outside the cathedral.{' '}
            <a
              target="_blank"
              rel="noreferrer"
              href="https://www.duomomilano.it/wp-content/uploads/2025/08/Rules-of-Conduct-and-Access-regulations-for-the-Milan-Duomo-Monumental-Complex-July-2025.pdf"
            >
              Venue rules ↗
            </a>
          </p>
        )}
        <div className="dc-fields">
          <label className="field">
            Destination °C
            <input
              type="number"
              min="-60"
              max="60"
              value={temp}
              onChange={(e) => heat(Math.min(60, Math.max(-60, +e.target.value)))}
            />
          </label>
          <label className="field">
            Weather
            <select value={sky} onChange={(e) => setSky(e.target.value as Weather['sky'])}>
              {Object.entries(condition).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Travel occasion
            <select value={event} onChange={(e) => occasion(e.target.value as Occasion)}>
              {Object.entries(occasions).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Local venue
            <select value={venue} onChange={(e) => setVenue(e.target.value)}>
              <option value="street">Open dress code</option>
              <option value="covered">Shoulders and knees covered</option>
              <option value="shoes">Shoes removed indoors</option>
            </select>
          </label>
        </div>
        {venue === 'shoes' && (
          <p>Bring clean socks and easy-to-remove footwear. Check the host’s customs at the entrance.</p>
        )}
        {venue === 'covered' && (
          <p>
            Use items marked as suitable for modest outfits. Check local head covering rules before
            visiting.
          </p>
        )}
        <div className="dc-week">
          {!!trip.pieces.length && (
            <div className="look-art">
              <Collage items={trip.pieces} small />
            </div>
          )}
        </div>
        <p>{trip.reason}</p>
        <p role="status">{msg}</p>
      </section>
    </>
  )
}
