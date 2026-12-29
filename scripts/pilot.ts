import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { summarizePilot, type PilotReport } from '../src/domain/pilot'
import { readPilot } from './studio/data'

const [dir, denominator] = process.argv.slice(2)
if (!dir || !denominator) throw Error('npm run pilot -- каталог-отчётов число-приглашённых')
const reports: PilotReport[] = []
const names = (await readdir(dir)).filter((n) => /\.json$/i.test(n)).sort((a, b) => a.localeCompare(b))
for (const filename of names) {
  try {
    const report = readPilot(JSON.parse((await readFile(join(dir, filename), 'utf8')).trim()))
    reports.push(report)
  } catch {
    throw Error('Файл «' + filename + '» не подходит. Нужны отчёты пилота без содержимого гардероба.')
  }
}
const s = summarizePilot(reports, Number(denominator))
const seconds = (n: number | null) => (n === null ? 'нет замеров' : n + ' с')
console.table({
  Зачислено: s.enrolled,
  'Уникальных отчётов': s.reports,
  'Охватывают 14 дней': s.completed,
  'Три дня из 14, включая вторую неделю': s.eligible,
  'Не меньше двух дней на второй неделе': s.secondWeek,
  'Дней в предложенном образе': s.confirmed,
  'Дней с заменами после решения': s.changed,
  'Дней с открытием выбора': s.opened,
  'Из них без решения': s.incomplete,
  'Первое решение, медиана': seconds(s.firstMedian),
  'Медиана личных медиан повторного выбора': seconds(s.medianSeconds),
  '90-й процентиль личных медиан': seconds(s.p90Seconds),
  'С парными замерами': s.paired,
  'Ускорили выбор': s.faster,
})
console.log(s.verdict)
console.log('Сравнимость дней, полноту записей и согласия участников проверяет исследователь.')
