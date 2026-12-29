import { useState, useEffect, useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowUpRight, RotateCcw, ArrowRight, Cloud, Sun, CloudRain, Search } from 'lucide-react'
import { byAsset, library } from '../src/domain/catalog'
import { fresh, occasions, type Occasion, type Garment, type Weather } from '../src/domain/model'
import { recommend } from '../src/domain/stylist'
import { catalogMatches } from '../src/vision/vector'
import { sampleStock } from '../src/domain/market'
import { MerchantStats } from '../src/components/MerchantStats'
import type { StoreView } from '../src/domain/merchant'
import '../src/styles/fonts.css'
import '@fontsource/prata/latin-400.css'
import './style.css'
const source = 'https://github.com/VagifIsma/DRESSCODE'
const tabs = ['Outfit planner', 'Visual search', 'Store dashboard']
function photo(item: Garment) {
  return './wardrobe/' + item.asset + '.webp'
}
function Planner({ inspect }: { inspect: (item: Garment) => void }) {
  const [occasion, plan] = useState<Occasion>('office'),
    [temp, heat] = useState(17),
    [sky, weather] = useState<Weather['sky']>('cloud'),
    [n, next] = useState(0)
  const result = useMemo(() => {
    const v = fresh()
    v.items = library
    v.day = {
      ...v.day,
      occasion,
      walking: occasion === 'walk',
      weather: { temp, later: temp - 4, manual: true, sky, wind: 9, confirmed: true },
    }
    return recommend(v)
  }, [occasion, temp, sky])
  const look = result.looks[n % result.looks.length]
  return (
    <div className="scene">
      <section className="controls">
        <div className="kicker">01 / Personal styling</div>
        <h1>
          Dress for <br />
          your day.
        </h1>
        <label>
          Occasion
          <select
            value={occasion}
            onChange={(e) => {
              plan(e.target.value as Occasion)
              next(0)
            }}
          >
            {Object.entries(occasions).map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Temperature <b>{temp} °C</b>
          <input
            type="range"
            min="4"
            max="32"
            value={temp}
            onChange={(e) => {
              heat(+e.target.value)
              next(0)
            }}
          />
        </label>
        <div className="sky">
          {(
            [
              ['sun', 'Clear', Sun],
              ['cloud', 'Cloudy', Cloud],
              ['rain', 'Rain', CloudRain],
            ] as const
          ).map(([key, name, Icon]) => (
            <button
              key={key}
              aria-pressed={sky === key}
              onClick={() => {
                weather(key)
                next(0)
              }}
            >
              <Icon size={17} />
              {name}
            </button>
          ))}
        </div>
        <button className="cta" disabled={result.looks.length < 2} onClick={() => next(n + 1)}>
          Another look <ArrowRight size={19} />
        </button>
      </section>
      <section className="board" aria-live="polite">
        <div className="band">
          <span>{occasions[occasion]}</span>
          <span>
            {temp}° → {temp - 4}°
          </span>
        </div>
        {look ? (
          <>
            <div className="pieces" key={look.pieces.map((i) => i.id).join('-')}>
              {look.pieces.map((i) => (
                <button className="piece" key={i.id} onClick={() => inspect(i)}>
                  <img src={photo(i)} alt="" />
                  <span>{i.name}</span>
                </button>
              ))}
            </div>
            <div className="hint">
              <Search size={16} /> Select a piece to find similar styles
            </div>
          </>
        ) : (
          <p>{result.gap || 'Try milder weather or another occasion.'}</p>
        )}
      </section>
    </div>
  )
}
function Matches({ item, choose }: { item: Garment; choose: (item: Garment) => void }) {
  const [list, set] = useState<Awaited<ReturnType<typeof catalogMatches>>>([])
  useEffect(() => {
    let active = true
    void catalogMatches(item).then((r) => {
      if (active) set(r)
    })
    return () => {
      active = false
    }
  }, [item])
  return (
    <div className="scene">
      <section className="controls">
        <div className="kicker">02 / Visual search</div>
        <h1>
          Find a <br />
          similar piece.
        </h1>
        <label>
          Reference
          <select value={item.id} onChange={(e) => choose(byAsset[e.target.value])}>
            {library.map((i) => (
              <option value={i.id} key={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <img className="ref" src={photo(item)} alt={item.name} />
        <p>
          CLIP compares the reference with 31 other illustrations. Higher cosine scores indicate a closer
          visual match.
        </p>
      </section>
      <section className="board">
        <div className="band">
          <span>Closest matches</span>
          <span>CLIP / Orama</span>
        </div>
        <div className="match-grid" key={item.id}>
          {list.map(({ item: i, score }) => (
            <button key={i.id} className="piece" onClick={() => choose(i)}>
              <img src={photo(i)} alt="" />
              <span>
                {i.name} · {score.toFixed(2)}
              </span>
            </button>
          ))}
        </div>
        <div className="hint">Select a match to use it as the next reference</div>
      </section>
    </div>
  )
}
function Store() {
  const [now] = useState(Date.now)
  const [view, update] = useState<StoreView>(() => ({
    campaign: {
      partner: 'Example Store',
      id: 'spring',
      host: 'example.org',
      enabled: true,
      budget: 200,
      fee: 4,
      start: new Date(now - 100000).toISOString(),
      end: new Date(now + 86400000).toISOString(),
      branches: ['first', 'second'],
    },
    rows: sampleStock(now).map((r, n) => ({ ...r, quantity: (n % 7) + 1 })),
    report: {
      orders: 12,
      returns: 2,
      turnover: 940,
      charge: 48,
      remaining: 152,
      incremental: 'Not measured',
    },
    stamp: now,
  }))
  const [pos, select] = useState(0),
    row = view.rows[pos]
  return (
    <div className="scene">
      <section className="controls">
        <div className="kicker">03 / Merchant tools</div>
        <h1>
          Manage <br />a collection.
        </h1>
        <label>
          Inventory
          <select value={pos} onChange={(e) => select(+e.target.value)}>
            {view.rows.map((r, i) => (
              <option key={i} value={i}>
                {r.title} / {r.size} · {r.branch}
              </option>
            ))}
          </select>
        </label>
        <label>
          Available units <b>{row.quantity}</b>
          <input
            type="range"
            min="0"
            max="40"
            value={row.quantity}
            onChange={(e) =>
              update({
                ...view,
                rows: view.rows.map((r, i) => (i === pos ? { ...r, quantity: +e.target.value } : r)),
              })
            }
          />
        </label>
        <button
          className="cta"
          onClick={() =>
            update({ ...view, campaign: { ...view.campaign, enabled: !view.campaign.enabled } })
          }
        >
          {view.campaign.enabled ? 'Pause' : 'Resume'} campaign <ArrowRight size={18} />
        </button>
        <p>
          Sample inventory and sales. Set units to zero to remove a listing. Changes last until you leave
          this tab.
        </p>
      </section>
      <section className="board merchant">
        <MerchantStats now={now} view={view} />
      </section>
    </div>
  )
}
function App() {
  const [tab, set] = useState(0),
    [item, choose] = useState(byAsset.oxford),
    [key, reset] = useState(0)
  return (
    <main>
      <header>
        <div className="brand">
          Dress Code<span>Studio</span>
        </div>
        <a href={source}>
          GitHub <ArrowUpRight size={17} />
        </a>
      </header>
      <nav>
        {tabs.map((name, n) => (
          <button key={name} aria-pressed={tab === n} onClick={() => set(n)}>
            {name}
          </button>
        ))}
        <button
          className="reset"
          aria-label="Reset demo"
          title="Reset demo"
          onClick={() => {
            set(0)
            choose(byAsset.oxford)
            reset(key + 1)
          }}
        >
          <RotateCcw size={17} />
        </button>
      </nav>
      <div key={key}>
        {tab === 0 ? (
          <Planner
            inspect={(i) => {
              choose(i)
              set(1)
            }}
          />
        ) : tab === 1 ? (
          <Matches item={item} choose={choose} />
        ) : (
          <Store />
        )}
      </div>
      <footer>
        <span>Interactive preview · Sample data only · No account required</span>
        <a href="./licenses.txt">Credits</a>
      </footer>
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
