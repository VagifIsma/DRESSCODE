import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { summarizePilot, type PilotReport } from '../src/domain/pilot'
import { readPilot } from './studio/data'

const [dir, denominator] = process.argv.slice(2)
if (!dir || !denominator) throw Error('npm run pilot -- reports-directory enrolled-count')
const reports: PilotReport[] = []
const names = (await readdir(dir)).filter((n) => /\.json$/i.test(n)).sort((a, b) => a.localeCompare(b))
for (const filename of names) {
  try {
    const report = readPilot(JSON.parse((await readFile(join(dir, filename), 'utf8')).trim()))
    reports.push(report)
  } catch {
    throw Error(
      'The file “' + filename + '” is invalid. Use pilot reports that exclude wardrobe contents.',
    )
  }
}
const s = summarizePilot(reports, Number(denominator))
const seconds = (n: number | null) => (n === null ? 'no data' : n + ' s')
console.table({
  Enrolled: s.enrolled,
  'Unique reports': s.reports,
  'Reports covering 14 days': s.completed,
  'Wore suggested outfits on at least three days, including one in week two': s.eligible,
  'Wore suggested outfits on at least two days in week two': s.secondWeek,
  'Days wearing a suggested outfit': s.confirmed,
  'Days with changes after the initial decision': s.changed,
  'Days participants started choosing': s.opened,
  'Of those, days without a decision': s.incomplete,
  'Median time to first choice': seconds(s.firstMedian),
  'Repeat choices, median of participant medians': seconds(s.medianSeconds),
  '90th percentile of individual medians': seconds(s.p90Seconds),
  'Participants with paired measurements': s.paired,
  'Participants who chose faster': s.faster,
})
console.log(s.verdict)
console.log(
  'The researcher checks that days are comparable, records are complete, and participants gave consent.',
)
