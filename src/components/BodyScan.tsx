import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, LockKeyhole, RefreshCw, ScanLine, Trash2 } from 'lucide-react'
import { keys } from '../domain/model'
import { measures, type Measure, type Values } from '../domain/sizing'
import { decode, Vision } from '../vision/process'
import { bounds, defaultLevels, estimate, section, type Shape, type View } from '../vision/silhouette'
import { Chips, ErrorText, getError, IconButton, SheetFrame, Switch } from './common'
import { useApp } from './controller'

const views = { front: 'Front', side: 'Side' }
type Shapes = Partial<Record<View, Shape>>
function Guidance({ view }: { view: View }) {
  return (
    <svg className="guide-figure" viewBox="0 0 104 200" aria-hidden="true">
      <path
        d="M6 22V6h16M82 6h16v16M6 178v16h16M82 194h16v-16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.3"
      />
      <g fill="#d5c4b8" stroke="#ad9585" strokeWidth="1">
        {view === 'front' ? (
          <>
            <ellipse cx="52" cy="26" rx="9" ry="12" />
            <path d="M45 39L31 45 10 99Q10 106 16 104L36 65 39 79 34 103 31 181H41L52 113 63 181H73L70 103 65 79 68 65 88 104Q94 106 94 99L73 45 59 39Z" />
          </>
        ) : (
          <>
            <ellipse cx="52" cy="26" rx="10" ry="12" />
            <path d="M44 40Q36 49 39 68L41 81Q31 109 43 119L47 181H65L57 175 60 116 62 87Q59 76 65 65L64 52 90 53 90 45 59 40Z" />
          </>
        )}
      </g>
      <path d="M15 16H87M15 182H87" stroke="currentColor" opacity=".65" strokeDasharray="3 3" />
    </svg>
  )
}
function Silhouette({
  shape,
  levels,
  measure,
}: {
  shape: Shape
  levels: typeof defaultLevels
  measure: Measure
}) {
  const { width, height, aspect } = shape
  return (
    <svg
      className="guide-figure"
      viewBox={'0 0 ' + width * aspect + ' ' + height}
      role="img"
      aria-label="Body outline with measurement guides"
    >
      <g transform={'scale(' + aspect + ' 1)'}>
        <path d={shape.path} fill="#5c534b" stroke="none" />
        {keys(levels).map((k) => {
          try {
            const line = section(shape, levels[k])
            return (
              <g
                key={k}
                stroke={k === measure ? '#efb0ad' : '#ebdfca'}
                strokeWidth={k === measure ? 4 : 2}
              >
                <line x1={line.left} x2={line.right} y1={line.y} y2={line.y} />
                {[line.left, line.right].map((x) => (
                  <circle key={x} cx={x} cy={line.y} r={3} />
                ))}
              </g>
            )
          } catch {
            return null
          }
        })}
      </g>
    </svg>
  )
}
export type BodyScanProps = { height?: number; apply: (values: Values) => void }
export default function BodyScan({ height, apply }: BodyScanProps) {
  const { close } = useApp()
  const [consent, allow] = useState(false)
  const [size, update] = useState(String(height ?? ''))
  const [photos, set] = useState<Shapes>({})
  const [busy, wait] = useState<View>(),
    [error, warn] = useState('')
  const [levels, adjust] = useState(defaultLevels)
  const [measure, select] = useState<Measure>('chest')
  const [checked, confirm] = useState(false)
  const model = useRef<Vision | undefined>(undefined)
  const current = useRef(0),
    uploader = useRef<HTMLInputElement>(null)
  const direction = useRef<View>('front')
  const knownHeight = +size >= 80 && +size <= 255
  useEffect(
    () => () => {
      current.current++
      model.current?.stop()
      model.current = undefined
    },
    [],
  )
  function clear() {
    current.current++
    model.current?.stop()
    model.current = undefined
    set({})
    warn('')
    wait(undefined)
    confirm(false)
    adjust(defaultLevels)
  }
  function exit() {
    clear()
    close()
  }
  function openInput(view: View) {
    direction.current = view
    uploader.current?.click()
  }
  async function process(file: File) {
    const view = direction.current
    const call = ++current.current
    warn('')
    wait(view)
    confirm(false)
    try {
      const image = await decode(file)
      if (call !== current.current) return
      const instance = (model.current ??= new Vision())
      const shape = await instance.silhouette(image)
      if (call !== current.current) return
      const other = photos[view === 'front' ? 'side' : 'front']
      if (other?.path === shape.path)
        throw Error('Use two different photos, one from the front and one from the side.')
      set((before) => ({ ...before, [view]: shape }))
    } catch (e) {
      if (call === current.current) warn(getError(e))
    } finally {
      if (call === current.current) wait(undefined)
    }
  }
  let result: ReturnType<typeof estimate> | undefined
  let issue = ''
  if (photos.front && photos.side && knownHeight) {
    try {
      result = estimate(photos.front, photos.side, +size, levels)
    } catch (e) {
      issue = getError(e)
    }
  }
  return (
    <SheetFrame title="Measure from photos" back onExit={exit}>
      <div className="drawer-body">
        <p className="eyebrow">
          <span className="red-rule" />
          Experimental
        </p>
        <p className="intro mt">
          We’ll estimate your measurements from your height and the outline of your clothes in two
          photos. Loose fabric, posture and camera angle can affect the result. Check with a tape measure
          before buying.
        </p>
        <div className="privacy-banner">
          <LockKeyhole size={20} />
          <span>
            Photos are processed on this device. Once we trace your outline, we keep only the outline
            until you close this window. Your original photos stay in your library.
          </span>
        </div>
        <Switch
          title="I’m at least 18 and agree to let this device process photos of me fully clothed."
          on={consent}
          change={(v) => {
            if (!v) clear()
            allow(v)
          }}
        />
        {consent && (
          <>
            <label className="field mt">
              Measured height, cm
              <input
                value={size}
                type="number"
                inputMode="decimal"
                min={80}
                max={255}
                step={0.5}
                placeholder="e.g. 175"
                onChange={(e) => {
                  update(e.target.value)
                  confirm(false)
                }}
              />
            </label>
            <p className="intro">
              Stand barefoot in close-fitting clothes against a plain wall. Keep the camera level at
              waist height. Include just one person, head to toe, with room around the edges.
            </p>
            <input
              hidden
              aria-label="Full-length photo"
              ref={uploader}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void process(f)
              }}
            />
            <div className="paired-views">
              {keys(views).map((view) => {
                const shape = photos[view]
                return (
                  <div key={view}>
                    <button
                      className="scan-zone"
                      disabled={!knownHeight || !!busy}
                      onClick={() => openInput(view)}
                    >
                      {shape ? (
                        <Silhouette levels={levels} measure={measure} shape={shape} />
                      ) : (
                        <Guidance view={view} />
                      )}
                      <span>
                        {busy === view ? (
                          'Processing…'
                        ) : shape ? (
                          <>
                            <RefreshCw size={16} /> Replace
                          </>
                        ) : (
                          <>
                            <ScanLine size={17} /> {views[view]}
                          </>
                        )}
                      </span>
                    </button>
                    <div className="scan-note">
                      <small>
                        {view === 'front'
                          ? 'Hold your arms away from your sides so your waist is visible.'
                          : 'Turn sideways and reach both arms forward.'}
                      </small>
                      {shape && (
                        <IconButton
                          label={'Delete ' + views[view].toLowerCase() + ' photo'}
                          disabled={!!busy}
                          onClick={() => {
                            set({ ...photos, [view]: undefined })
                            confirm(false)
                            warn('')
                          }}
                        >
                          <Trash2 size={17} />
                        </IconButton>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
            {!knownHeight && <small>Enter your height first, between 80 and 255 cm.</small>}
            <ErrorText message={error} />
            {photos.front && photos.side && (
              <>
                <h3>Check the outline</h3>
                <p className="intro">
                  Both guides should cross your torso at the same height. Retake the photo if a guide
                  includes your arms or the background.
                </p>
                <Chips value={measure} options={measures} change={select} label="Measurement guide" />
                <label className="crop-slider">
                  Guide height
                  <input
                    type="range"
                    min={bounds[measure][0]}
                    max={bounds[measure][1]}
                    value={levels[measure]}
                    onChange={(e) => {
                      adjust({ ...levels, [measure]: +e.target.value })
                      confirm(false)
                    }}
                  />
                </label>
                <ErrorText message={issue} />
                {result && (
                  <>
                    <div className="scan-values">
                      {keys(measures).map((k) => (
                        <span key={k}>
                          {measures[k]}
                          <b>≈ {result[k]} cm</b>
                        </span>
                      ))}
                    </div>
                    <Switch
                      title="I checked the outline in both views"
                      subtitle="You can edit these measurements in your profile. Tap Save there to keep them."
                      on={checked}
                      change={confirm}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}
        {!!Object.keys(photos).length && (
          <button className="text-link" onClick={clear}>
            Clear outlines and estimates
          </button>
        )}
      </div>
      <div className="drawer-footer">
        {consent && result ? (
          <button
            className="primary"
            disabled={!checked || !!busy}
            onClick={() => {
              apply({ ...result, height: +size })
              exit()
            }}
          >
            Use measurements <Check size={18} />
          </button>
        ) : (
          <button className="outline" onClick={exit}>
            Enter measurements manually <ArrowRight size={17} />
          </button>
        )}
      </div>
    </SheetFrame>
  )
}
