import { useState } from 'react'
import { ArrowRight, Check, Plus, Trash2 } from 'lucide-react'
import {
  chartKinds,
  chartFields,
  kindFor,
  measures,
  matchSizes,
  emptyRow,
  parseRows,
  pasteRows,
  type DraftRow,
  type Values,
} from '../domain/sizing'
import type { Slot } from '../domain/model'
import { Chips, ErrorText, getError, IconButton, SheetFrame } from './common'
import { useApp } from './controller'

export type SizeChartProps = { body: Values; slot?: Slot; pick?: (size: string) => void }

export default function SizeChart({ body, slot, pick }: SizeChartProps) {
  const { close } = useApp()
  const [kind, setKind] = useState(() => kindFor(slot))
  const [sizes, edit] = useState([emptyRow(), emptyRow()])
  const [values, update] = useState<Values>(body)
  const [text, write] = useState(''),
    [error, warn] = useState('')
  const [result, show] = useState<ReturnType<typeof matchSizes>>()
  const fields = chartFields[kind]
  function reset() {
    show(undefined)
    warn('')
  }
  function change(i: number, field: keyof DraftRow, value: string) {
    reset()
    edit(sizes.map((row, index) => (index === i ? { ...row, [field]: value } : row)))
  }
  function check() {
    reset()
    try {
      show(matchSizes(values, parseRows(sizes, fields), fields))
    } catch (e) {
      warn(getError(e))
    }
  }
  const example = [
    'M',
    ...fields.map((f) => ({ chest: '90–96', waist: '70–76', hips: '96–102' })[f]),
  ].join(' ')
  return (
    <SheetFrame title="Check size" back>
      <div className="drawer-body">
        <p className="intro">
          Use the chart for this specific style. Enter body measurements in centimeters. Garment widths
          won’t work here.
        </p>
        <Chips
          label="Chart type"
          options={chartKinds}
          value={kind}
          change={(k) => {
            setKind(k)
            reset()
          }}
        />
        <h3>Your measurements, cm</h3>
        <div className="chart-line">
          {fields.map((f) => (
            <label key={f} className="field">
              {measures[f]}
              <input
                type="number"
                step="0.5"
                min={20}
                max={300}
                inputMode="decimal"
                value={values[f] ?? ''}
                onChange={(e) => {
                  reset()
                  update({ ...values, [f]: e.target.value ? +e.target.value : undefined })
                }}
              />
            </label>
          ))}
        </div>
        <h3>Brand size chart, cm</h3>
        <details className="context-notes">
          <summary>Paste multiple rows</summary>
          <p className="muted mt">
            Use one row per size. Enter the following fields in order —{' '}
            {fields.map((f) => measures[f].toLowerCase()).join(', ')}. For example, {example}.
          </p>
          <div className="field">
            <textarea
              aria-label="Size chart"
              maxLength={3000}
              value={text}
              onChange={(e) => write(e.target.value)}
              placeholder={example}
            />
          </div>
          <button
            className="outline"
            onClick={() => {
              try {
                const rows = pasteRows(text, fields)
                reset()
                edit(rows)
                write('')
              } catch (e) {
                warn(getError(e))
              }
            }}
          >
            Fill rows
          </button>
        </details>
        <p className="muted mt">Enter the range for each measurement, such as 90–96.</p>
        {sizes.map((row, i) => (
          <fieldset key={i} className="chart-entry">
            <legend className="sr-only">Row {i + 1}</legend>
            <label className="field">
              Size
              <input
                placeholder="Label"
                maxLength={16}
                value={row.size}
                onChange={(e) => change(i, 'size', e.target.value)}
              />
            </label>
            {fields.map((f) => (
              <label key={f} className="field">
                {measures[f]}
                <input
                  aria-label={measures[f] + ' · row ' + (i + 1)}
                  maxLength={20}
                  placeholder="min–max"
                  value={row[f]}
                  onChange={(e) => change(i, f, e.target.value)}
                />
              </label>
            ))}
            <IconButton
              disabled={sizes.length === 1}
              label={'Delete row ' + (i + 1)}
              onClick={() => {
                reset()
                edit(sizes.filter((_, j) => j !== i))
              }}
            >
              <Trash2 size={18} />
            </IconButton>
          </fieldset>
        ))}
        {sizes.length < 15 && (
          <button
            className="text-link"
            onClick={() => {
              reset()
              edit([...sizes, emptyRow()])
            }}
          >
            <Plus size={18} /> Add size
          </button>
        )}
        <p className="privacy-note">
          This chart and any measurement changes here will clear when you close the window. Save your
          measurements in your profile.
        </p>
        {result && (
          <div className="size-breakdown">
            {result.comparisons.map((c) => (
              <div className="row" key={c.size}>
                <b>{c.size}</b>
                <small className="grow">
                  {!c.misses.length
                    ? 'All measurements are in range'
                    : 'Out of range — ' + c.misses.map((f) => measures[f].toLowerCase()).join(', ')}
                </small>
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="drawer-footer stack">
        <ErrorText message={error} />
        {result ? (
          <div role="status">
            <b>
              {result.matches.length
                ? 'Sizes to try — ' + result.matches.join(' and ')
                : 'No single size fits these measurements'}
            </b>
            <small>
              {result.matches.length
                ? 'All measurements are within the listed ranges. Fit depends on cut and fabric.'
                : 'Double-check the values and ask the store about other sizes.'}
            </small>
            {pick && result.matches.length > 0 && (
              <div className="actions size-actions">
                {result.matches.map((size) => (
                  <button
                    key={size}
                    className="primary"
                    onClick={() => {
                      pick(size)
                      close()
                    }}
                  >
                    Choose {size} <Check size={17} />
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <button className="primary" onClick={check}>
            Check against chart <ArrowRight size={18} />
          </button>
        )}
      </div>
    </SheetFrame>
  )
}
