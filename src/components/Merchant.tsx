import { useEffect, useState } from 'react'
import { api } from '../storage/api'
import { stockKey, visible, type Stock } from '../domain/market'
import type { StoreView, ImportPreview } from '../domain/merchant'
import { MerchantStats } from './MerchantStats'
import { getError } from './common'
type CampaignList = { id: string; partner: string }[]
export default function Merchant({ owner }: { owner: string }) {
  const [expanded, expand] = useState(false)
  const [list, setList] = useState<CampaignList>([]),
    [id, select] = useState('')
  useEffect(() => {
    let live = true
    void api<CampaignList>('merchant', 'GET', undefined, owner)
      .then((rows) => {
        if (live && rows.length) {
          setList(rows)
          select(rows[0].id)
        }
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [owner])
  if (!id) return null
  return (
    <details className="more-fields dc-merchant" onToggle={(e) => expand(e.currentTarget.open)}>
      <summary>Merchant dashboard</summary>
      <label className="field">
        Campaign
        <select value={id} onChange={(e) => select(e.target.value)}>
          {list.map((r) => (
            <option key={r.id} value={r.id}>
              {r.partner} / {r.id}
            </option>
          ))}
        </select>
      </label>
      {expanded && <Dashboard key={id} owner={owner} id={id} />}
    </details>
  )
}
function Dashboard({ id, owner }: { id: string; owner: string }) {
  const [view, display] = useState<StoreView>(),
    [revision, refresh] = useState(0),
    [busy, wait] = useState(false)
  const [message, say] = useState(''),
    [query, filter] = useState(''),
    [page, jump] = useState(0)
  const [stock, edit] = useState<Stock>(),
    [mode, choose] = useState('delta'),
    [csv, read] = useState(''),
    [preview, review] = useState<ImportPreview>()
  const [now, clock] = useState(Date.now)
  useEffect(() => {
    let live = true
    const timer = setInterval(() => clock(Date.now()), 30000)
    void api<StoreView>('merchant?id=' + encodeURIComponent(id), 'GET', undefined, owner)
      .then((data) => {
        if (live) {
          display(data)
          clock(Date.now())
        }
      })
      .catch((e) => {
        if (live) say(getError(e))
      })
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [id, owner, revision])
  function reload() {
    edit(undefined)
    review(undefined)
    display(undefined)
    jump(0)
    refresh((x) => x + 1)
  }
  async function save(kind: string, details: object) {
    wait(true)
    say('')
    try {
      const result = await api<ImportPreview>(
        'merchant',
        'POST',
        { kind, ...details, id, stamp: view!.stamp },
        owner,
      )
      if (kind === 'preview') review(result)
      else {
        say('Campaign updated.')
        read('')
        reload()
      }
    } catch (e) {
      say(getError(e))
    } finally {
      wait(false)
    }
  }
  const rows =
    view?.rows.filter((r) =>
      [r.title, r.variant, r.branch, r.city, r.size]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    ) ?? []
  return (
    <div className="dc-panel">
      {message && <p role="status">{message}</p>}
      <button
        className="text-link"
        disabled={busy}
        onClick={() => {
          say('')
          reload()
        }}
      >
        Refresh campaign
      </button>
      {view && (
        <fieldset disabled={busy}>
          <MerchantStats view={view} now={now} />
          <button
            className="outline"
            onClick={() => {
              if (
                confirm(
                  view.campaign.enabled ? 'Pause these offers?' : 'Enable eligible offers for shoppers?',
                )
              )
                void save('toggle', { enabled: !view.campaign.enabled })
            }}
          >
            {view.campaign.enabled ? 'Pause campaign' : 'Resume campaign'}
          </button>
          <h3>Inventory · {rows.length}</h3>
          <label className="field">
            Filter by item, branch, size or city
            <input
              value={query}
              onChange={(e) => {
                filter(e.target.value)
                jump(0)
              }}
            />
          </label>
          {rows.slice(page * 8, page * 8 + 8).map((r) => (
            <button key={stockKey(r)} className="dc-stock" onClick={() => edit(r)}>
              <strong>
                {r.title} · {r.size}
              </strong>{' '}
              {r.price} {r.currency}
              <small>
                {r.branch} · {r.variant} · {r.quantity} units ·{' '}
                {visible(r, now) ? 'Fresh' : r.quantity ? 'Stale' : 'Sold out'}
              </small>
            </button>
          ))}
          {page > 0 && (
            <button className="outline" onClick={() => jump(page - 1)}>
              Previous
            </button>
          )}
          {(page + 1) * 8 < rows.length && (
            <button className="outline" onClick={() => jump(page + 1)}>
              Next
            </button>
          )}
          {stock && (
            <form
              key={stockKey(stock)}
              onSubmit={(e) => {
                e.preventDefault()
                const data = new FormData(e.currentTarget)
                void save('edit', {
                  key: stockKey(stock),
                  price: Number(data.get('price')),
                  quantity: Number(data.get('quantity')),
                })
              }}
            >
              <h3>
                {stock.variant} · {stock.branch}
              </h3>
              <label className="field">
                Price in {stock.currency}
                <input
                  name="price"
                  required
                  defaultValue={stock.price}
                  min="0.01"
                  max="100000"
                  step="0.01"
                  type="number"
                />
              </label>
              <label className="field">
                Units available
                <input
                  name="quantity"
                  required
                  defaultValue={stock.quantity}
                  min="0"
                  max="50000"
                  type="number"
                />
              </label>
              <p>Confirm a new stock check valid for one hour. Live offers will update immediately.</p>
              <button className="primary">Confirm inventory</button>{' '}
              <button type="button" className="outline" onClick={() => edit(undefined)}>
                Cancel edit
              </button>
            </form>
          )}
          <details>
            <summary>Import inventory CSV</summary>
            <label className="field">
              Import mode
              <select
                value={mode}
                onChange={(e) => {
                  choose(e.target.value)
                  review(undefined)
                }}
              >
                <option value="delta">Update listed rows</option>
                <option value="full">Replace all rows</option>
              </select>
            </label>
            <input
              aria-label="Inventory CSV"
              type="file"
              accept=".csv"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                review(undefined)
                read('')
                say('')
                if (!file) return
                if (file.size > 3000000) {
                  say('Choose a file under 3 MB.')
                  return
                }
                wait(true)
                try {
                  read(await file.text())
                } catch {
                  say('Unable to read file.')
                } finally {
                  wait(false)
                }
              }}
            />
            <button
              className="outline"
              disabled={!csv}
              onClick={() => void save('preview', { csv, mode })}
            >
              Validate inventory
            </button>
            {preview && (
              <>
                <p>
                  {preview.added} new · {preview.changed} changed · {preview.removed} removed ·{' '}
                  {preview.total} total
                </p>
                <button
                  className="primary"
                  onClick={() => {
                    if (confirm('Publish this inventory update?')) void save('import', { csv, mode })
                  }}
                >
                  Publish inventory
                </button>
              </>
            )}
          </details>
        </fieldset>
      )}
    </div>
  )
}
