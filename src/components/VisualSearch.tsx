import { useRef, useState, useEffect } from 'react'
import { library, byAsset } from '../domain/catalog'
import type { Garment } from '../domain/model'
import { useApp } from './controller'
import { Mini, ItemImage } from './common'
import { templateVector, vectorSearch, type Entry } from '../vision/vector'
import type { Vision } from '../vision/process'
export default function VisualSearch() {
  const { v, open } = useApp()
  const owned = v.items.filter((i) => i.status !== 'archive')
  const [source, choose] = useState(owned[0]?.id ?? ''),
    [catalog, scope] = useState(owned.length < 2)
  const [file, pick] = useState<File>(),
    [status, tell] = useState(''),
    [busy, setBusy] = useState(false)
  const [matches, show] = useState<Awaited<ReturnType<typeof vectorSearch>>>([])
  const [same, restrict] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const run = useRef(0),
    engine = useRef<Vision | undefined>(undefined)
  const cache = useRef(new Map<string, number[]>())
  const reference = owned.find((i) => i.id === source)
  function cancel() {
    run.current++
    engine.current?.stop()
    engine.current = undefined
    setBusy(false)
    tell('')
  }
  useEffect(() => {
    const entries = cache.current
    const invalidate = () => {
      run.current += 1
    }
    return () => {
      invalidate()
      engine.current?.stop()
      entries.clear()
    }
  }, [])
  function reset() {
    show([])
    tell('')
  }
  async function find() {
    const id = ++run.current
    setBusy(true)
    reset()
    const embed = async (blob: Blob) => {
      const { Vision } = await import('../vision/process')
      if (id !== run.current) throw Error()
      engine.current ??= new Vision()
      return Array.from(await engine.current.embed(blob))
    }
    async function vector(item: Garment) {
      if (!item.photo) return templateVector(item)
      const stored = cache.current.get(item.photo)
      if (stored) return stored
      const result = await embed(await (await fetch(item.photo)).blob())
      if (id === run.current) cache.current.set(item.photo, result)
      return result
    }
    try {
      tell('Reading the reference on this device…')
      const query = file ? await embed(file) : await vector(reference!)
      const items = (catalog ? library : owned).filter(
        (i) =>
          (file || catalog || i.id !== reference?.id) && (file || !same || i.slot === reference?.slot),
      )
      const entries: Entry[] = []
      for (const item of items) {
        if (id !== run.current) return
        tell('Indexing ' + (entries.length + 1) + ' of ' + items.length)
        entries.push({ item, vector: await vector(item) })
      }
      const found = await vectorSearch(entries, query)
      if (id !== run.current) return
      show(found)
      tell(
        found.length
          ? 'Closest matches by image similarity · ' + entries.length + ' items checked'
          : 'No matches. Try the catalog or another category.',
      )
    } catch {
      if (id === run.current)
        tell(
          'Could not compare these images. Check the photo and connect once to download the vision model.',
        )
    } finally {
      if (id === run.current) {
        engine.current?.stop()
        engine.current = undefined
        setBusy(false)
      }
    }
  }
  return (
    <section className="dc-panel dc-visual">
      <h2>Find similar pieces</h2>
      <p>
        Compare a photo or a saved item with your wardrobe or the 32 catalog illustrations. Photos and
        vectors stay on this device. Manual items use their template. Similarity does not predict fit.
      </p>
      <fieldset disabled={busy}>
        <div className="dc-fields">
          {reference && !file && (
            <div className="dc-ref">
              <ItemImage item={reference} />
            </div>
          )}
          {owned.length > 0 && (
            <label className="field">
              Reference item
              <select
                value={source}
                onChange={(e) => {
                  choose(e.target.value)
                  pick(undefined)
                  if (input.current) input.current.value = ''
                  reset()
                }}
              >
                {owned.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="field">
            Reference photo
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/webp,image/png"
              onChange={(e) => {
                pick(e.target.files?.[0])
                reset()
              }}
            />
          </label>
          {file && (
            <button
              className="text-link"
              onClick={() => {
                pick(undefined)
                if (input.current) input.current.value = ''
                reset()
              }}
            >
              Remove reference photo
            </button>
          )}
          <label className="field">
            Search in
            <select
              value={catalog ? 'catalog' : 'wardrobe'}
              onChange={(e) => {
                scope(e.target.value === 'catalog')
                reset()
              }}
            >
              <option value="catalog">Catalog</option>
              <option value="wardrobe" disabled={!owned.length}>
                My wardrobe
              </option>
            </select>
          </label>
        </div>
        {!file && reference && (
          <label>
            <input
              type="checkbox"
              checked={same}
              onChange={(e) => {
                restrict(e.target.checked)
                reset()
              }}
            />{' '}
            Same category only
          </label>
        )}
      </fieldset>
      {busy ? (
        <button className="outline" onClick={cancel}>
          Cancel search
        </button>
      ) : (
        <button className="primary" onClick={find} disabled={!file && !reference}>
          Compare images
        </button>
      )}
      <p role="status">{status}</p>
      <div className="dc-matches">
        {matches.map(({ item, score }) => (
          <Mini
            key={item.id}
            item={item}
            caption={'Cosine ' + score.toFixed(2)}
            action={() =>
              open(
                catalog
                  ? { kind: 'fitting', pieces: [byAsset[item.id]] }
                  : { kind: 'wardrobeItem', id: item.id },
              )
            }
          />
        ))}
      </div>
    </section>
  )
}
