import { useState, useMemo } from 'react'
import { Printer } from 'lucide-react'
import { byAsset } from '../../src/domain/catalog'
import { type PilotReport, summarizePilot } from '../../src/domain/pilot'
import { practicePilot, readPilot } from './data'
import { chooseJson, Demo, Files, Note, Reset, Save, Start, Stat } from './ui'

export function Pilot() {
  const [all, set] = useState<PilotReport[]>([]),
    [demo, example] = useState(false)
  const [size, change] = useState('30')
  const codes = useMemo(() => new Set(all.map((x) => x.code)).size, [all])
  const n = Number(size)
  const summary = useMemo(
    () => (Number.isInteger(n) && n >= codes && n > 0 && n <= 1000000 ? summarizePilot(all, n) : null),
    [all, n, codes],
  )
  const input = (
    <Files
      label="Load reports"
      accept=".json"
      multiple
      dark
      help="Select all JSON reports shared by volunteers in one group. Leave out personal wardrobe backups."
      load={async (files) => {
        const entries = await Promise.all(
          files
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(async (file, index) => {
              try {
                return readPilot(chooseJson(await file.text()))
              } catch (e) {
                throw Error(
                  'File ' + (index + 1) + '. ' + (e instanceof Error ? e.message : 'Check the format.'),
                  { cause: e },
                )
              }
            }),
        )
        set(entries)
        example(false)
      }}
    />
  )
  if (!all.length)
    return (
      <Start
        kicker="03 / Pilot"
        title={
          <>
            Repeat
            <br />
            use
          </>
        }
        summary="See how many participants wore suggested outfits and returned in the second week."
        action={input}
        pieces={['bomber', 'cream', 'trousers', 'loafers'].map((k) => byAsset[k])}
        demo={() => {
          example(true)
          set(practicePilot())
        }}
      />
    )
  const seconds = (s: number | null) => (s === null ? 'No data' : s.toLocaleString('en-US') + ' s')
  return (
    <div className="report">
      <div className="heading">
        <div>
          <div className="eyebrow">03 / Pilot · 14 days</div>
          <h1>Repeat use</h1>
        </div>
        <div className="right">
          <Demo show={demo} />
          <Reset
            label="Close reports"
            onReset={() => {
              set([])
              change('30')
              example(false)
              window.scrollTo(0, 0)
            }}
          />
        </div>
      </div>
      <div className="pilot-total">
        <label>
          Initial enrollment
          <input
            type="number"
            min={codes}
            max={1000000}
            value={size}
            onChange={(e) => change(e.target.value)}
          />
        </label>
        <p className="sub">
          Include participants who dropped out. {all.length} files loaded · {codes} unique IDs
        </p>
      </div>
      {!summary ? (
        <p role="alert" className="error">
          Enter a whole number between {codes} and 1,000,000.
        </p>
      ) : (
        <>
          <dl className="stats">
            <Stat
              name="Returning participants"
              n={summary.eligible + ' of ' + summary.enrolled}
              sub="Wore a suggested outfit on at least three days, including one in week two"
            />
            <Stat
              name="Active in week two"
              n={summary.secondWeek}
              sub="Wore suggested outfits on at least two days"
            />
            <Stat name="Confirmed wear" n={summary.confirmed} sub="Days wearing a suggested outfit" />
            <Stat
              name="Outfit changes"
              n={summary.changed}
              sub="Days with changes after the initial decision"
            />
          </dl>
          <div className="spread">
            <div>
              <h2>Group results</h2>
              <div className="bars">
                {[
                  ['Reports received', summary.reports],
                  ['Full two weeks covered', summary.completed],
                  ['Participants with paired measurements', summary.paired],
                  ['Participants who chose faster', summary.faster],
                ].map(([text, value]) => (
                  <div key={text}>
                    <div className="between">
                      <span>{text}</span>
                      <b>
                        {value} of {n}
                      </b>
                    </div>
                    <div className="bar">
                      <span style={{ width: (100 * Number(value)) / n + '%' }} />
                    </div>
                  </div>
                ))}
              </div>
              <Note>
                <b>{summary.verdict}</b>
                <p>
                  The original criteria require complete data from 30 participants. Check that the days
                  are comparable and that participants gave consent.
                </p>
              </Note>
            </div>
            <aside>
              <h2>Time to choose</h2>
              <dl className="lines">
                <div>
                  <dt>First choice, median</dt>
                  <dd>{seconds(summary.firstMedian)}</dd>
                </div>
                <div>
                  <dt>Repeat choices, median</dt>
                  <dd>{seconds(summary.medianSeconds)}</dd>
                </div>
                <div>
                  <dt>Repeat choices, 90th percentile</dt>
                  <dd>{seconds(summary.p90Seconds)}</dd>
                </div>
                <div>
                  <dt>Days participants started choosing</dt>
                  <dd>{summary.opened}</dd>
                </div>
                <div>
                  <dt>Days without a decision</dt>
                  <dd>{summary.incomplete}</dd>
                </div>
              </dl>
              <small>
                For repeat choices, we calculate each participant’s median first. We exclude intervals
                over 15 minutes. Selecting “I'll wear this” counts as a decision. Participants confirm
                what they wore separately in their diary.
              </small>
            </aside>
          </div>
          {all.length !== codes && (
            <Note>
              Duplicate IDs found. We kept the longest report for each ID. For ties, we used the report
              with the most events.
            </Note>
          )}
          <div className="actions end">
            <Save name="dresscode-pilot-summary.json" value={{ demo, ...summary }}>
              Download summary
            </Save>
            <button className="light" onClick={() => window.print()}>
              <Printer />
              Print summary
            </button>
          </div>
          <small>
            The summary includes only group totals and statistics. To change the files, close the reports
            and load a new group.
          </small>
        </>
      )}
    </div>
  )
}
