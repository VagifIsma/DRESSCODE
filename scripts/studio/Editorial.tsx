import { useState, useMemo } from 'react'
import { ArrowUp, ArrowDown, FileDown, Plus, Trash2 } from 'lucide-react'
import { keys, localDate, occasions, slots } from '../../src/domain/model'
import { patterns, type Edition } from '../../src/domain/trends'
import { blankEdition, draftRule, stylingExample, validateIssue, type Rule } from './data'
import { chooseJson, download, fileError, Files, Note, Plate, Reset } from './ui'

function Choices<T extends string>({
  label,
  items,
  picked,
  set,
}: {
  label: string
  items: Record<T, string>
  picked: T[]
  set: (v: T[]) => void
}) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="choices">
        {keys(items).map((key) => (
          <button
            key={key}
            aria-pressed={picked.includes(key)}
            onClick={() =>
              set(picked.includes(key) ? picked.filter((k) => k !== key) : [...picked, key])
            }
          >
            {items[key]}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
export function Editorial() {
  const [issue, set] = useState(blankEdition),
    [idx, go] = useState(0)
  const [warning, warn] = useState(''),
    [notice, tell] = useState('')
  const [city, write] = useState(''),
    [pending, ask] = useState<Edition>()
  const rule = issue.rules[idx]
  const { match, requires } = rule
  const pieces = useMemo(() => stylingExample({ ...draftRule(match, 1), requires }), [match, requires])
  function clear() {
    warn('')
    tell('')
  }
  function change(next: Edition, index = idx) {
    clear()
    set(next)
    go(index)
    write(next.rules[index].cities.join(', '))
    ask(undefined)
  }
  function patch(row: Partial<Rule>) {
    clear()
    set((s) => ({ ...s, rules: s.rules.map((r, i) => (idx === i ? { ...r, ...row } : r)) }))
  }
  const save = () => {
    clear()
    try {
      const data = validateIssue(issue, true)
      download('edition-' + data.version + '.json', data)
      tell('The edition passed validation. You can now send the file to the operator.')
    } catch (e) {
      warn(fileError(e))
    }
  }
  const add = () => {
    let n = issue.rules.length + 1
    while (issue.rules.some((r) => r.id === 'idea-' + n)) n++
    const start = /^\d{4}-\d{2}-\d{2}$/.test(issue.issued) ? issue.issued : localDate()
    const row = draftRule(keys(patterns)[issue.rules.length % keys(patterns).length], n, start)
    change({ ...issue, rules: [...issue.rules, row] }, issue.rules.length)
  }
  const move = (delta: -1 | 1) => {
    const pos = idx + delta
    if (pos < 0 || pos >= issue.rules.length) return
    const rules = [...issue.rules]
    rules.splice(idx, 1)
    rules.splice(pos, 0, rule)
    change({ ...issue, rules }, pos)
  }
  const remove = () => {
    if (issue.rules.length < 2) return
    if (!window.confirm('Remove “' + rule.title + '” from this draft?')) return
    change({ ...issue, rules: issue.rules.filter((_, i) => i !== idx) }, Math.max(0, idx - 1))
  }
  const errors = warning && (
    <p className="error" role="alert">
      {warning}
    </p>
  )
  return (
    <div className="report edit">
      <div className="heading">
        <div>
          <div className="eyebrow">02 / Editorial</div>
          <h1>Style edition</h1>
        </div>
        <div className="right">
          <Files
            label="Open edition"
            accept=".json"
            load={async ([f]) => {
              const parsed = validateIssue(chooseJson(await f.text()))
              ask(parsed)
            }}
          />
          <Reset label="Start over" onReset={() => change(blankEdition(), 0)} />
        </div>
      </div>
      {pending && (
        <Note>
          <b>Open edition “{pending.version}”?</b>
          <p>This will replace your draft. Download it first if you want to keep it.</p>
          <div className="actions">
            <button className="solid" onClick={() => change(pending, 0)}>
              Open
            </button>
            <button className="light" onClick={() => ask(undefined)}>
              Cancel
            </button>
          </div>
        </Note>
      )}
      <div className="editor-grid">
        <div>
          <div className="pair">
            <label>
              Edition ID
              <input
                autoCapitalize="off"
                spellCheck={false}
                maxLength={64}
                value={issue.version}
                onChange={(e) => {
                  clear()
                  set({ ...issue, version: e.target.value })
                }}
              />
            </label>
            <label>
              Publication date
              <input
                type="date"
                value={issue.issued}
                onChange={(e) => {
                  clear()
                  set({ ...issue, issued: e.target.value })
                }}
              />
            </label>
          </div>
          <p className="sub">
            Use a new ID for each version. You can use lowercase letters a–z, digits, hyphens, and
            underscores.
          </p>
          <div className="rule-menu">
            <select
              aria-label="Selected tip"
              value={idx}
              onChange={(e) => change(issue, Number(e.target.value))}
            >
              {issue.rules.map((r, i) => (
                <option key={i} value={i}>
                  {i + 1}. {r.title || 'Untitled'}
                </option>
              ))}
            </select>
            <button className="light" onClick={add} disabled={issue.rules.length >= 64}>
              <Plus />
              Add tip
            </button>
            {issue.rules.length > 1 && (
              <button className="light" aria-label="Delete tip" onClick={remove}>
                <Trash2 />
              </button>
            )}
          </div>
          {issue.rules.length > 1 && (
            <div className="priority">
              <span aria-live="polite" className="sub">
                Position · {idx + 1} of {issue.rules.length}
              </span>
              <button className="light" onClick={() => move(-1)} disabled={!idx}>
                <ArrowUp />
                Move up
              </button>
              <button
                className="light"
                onClick={() => move(1)}
                disabled={idx === issue.rules.length - 1}
              >
                <ArrowDown />
                Move down
              </button>
            </div>
          )}
          <label>
            Styling rule
            <select
              value={rule.match}
              onChange={(e) => {
                const selected = e.target.value as Rule['match']
                const prev = draftRule(rule.match, 1)
                const next = draftRule(selected, 1)
                const title = prev.title === rule.title ? next.title : rule.title
                const explanation =
                  prev.explanation === rule.explanation ? next.explanation : rule.explanation
                patch({ match: selected, title, explanation })
              }}
            >
              {keys(patterns).map((k) => (
                <option key={k} value={k}>
                  {patterns[k]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Title
            <input
              maxLength={52}
              value={rule.title}
              onChange={(e) => patch({ title: e.target.value })}
            />
          </label>
          <label>
            Explanation
            <textarea
              rows={3}
              maxLength={144}
              value={rule.explanation}
              onChange={(e) => patch({ explanation: e.target.value })}
            />
          </label>
          <div className="pair">
            <label>
              Start date
              <input type="date" value={rule.start} onChange={(e) => patch({ start: e.target.value })} />
            </label>
            <label>
              End date
              <input type="date" value={rule.end} onChange={(e) => patch({ end: e.target.value })} />
            </label>
          </div>
          <p className="sub">
            Choose a period of 1 to 28 days. Bolder mode uses the first matching tip in the list.
          </p>
          <div className="pair">
            <label>
              Tip ID
              <input
                maxLength={64}
                value={rule.id}
                spellCheck={false}
                autoCapitalize="off"
                onChange={(e) => patch({ id: e.target.value })}
              />
            </label>
            <label>
              Season
              <input
                maxLength={40}
                value={rule.season}
                onChange={(e) => patch({ season: e.target.value })}
              />
            </label>
          </div>
          <label>
            Source
            <input
              maxLength={120}
              value={rule.source}
              onChange={(e) => patch({ source: e.target.value })}
            />
          </label>
          <label>
            Editor
            <input
              maxLength={60}
              value={rule.author}
              onChange={(e) => patch({ author: e.target.value })}
            />
          </label>
          <label>
            Cities, separated by commas
            <input
              value={city}
              maxLength={2200}
              placeholder="All cities"
              onChange={(e) => {
                write(e.target.value)
                patch({
                  cities: e.target.value
                    .split(',')
                    .map((v) => v.trim())
                    .filter(Boolean),
                })
              }}
            />
          </label>
          <details>
            <summary>Occasions and required items</summary>
            <Choices
              label="Include occasions"
              items={occasions}
              picked={rule.contexts}
              set={(contexts) => patch({ contexts })}
            />
            <Choices
              label="Exclude occasions"
              items={occasions}
              picked={rule.exclude}
              set={(exclude) => patch({ exclude })}
            />
            <Choices
              label="Required categories"
              items={slots}
              picked={rule.requires}
              set={(requires) => patch({ requires })}
            />
          </details>
          <div className="actions">
            <button className="solid" onClick={save}>
              <FileDown />
              Download edition
            </button>
          </div>
          {errors}
          {notice && (
            <p className="success" role="status">
              {notice}
            </p>
          )}
          <small>
            Send the file to the operator for publication. Loading and checking it in Studio leaves the
            site unchanged.
          </small>
        </div>
        <aside>
          <div className="eyebrow">Catalog example</div>
          <h2>{rule.title || 'Untitled tip'}</h2>
          {pieces.length ? (
            <>
              <Plate pieces={pieces} />
              <small>{pieces.map((g) => g.name).join(' · ')}</small>
            </>
          ) : (
            <p className="error">The sample wardrobe has no matching outfit.</p>
          )}
          <p className="intro">{rule.explanation}</p>
        </aside>
      </div>
    </div>
  )
}
