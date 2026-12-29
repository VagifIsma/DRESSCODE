import { campaignSchema, importStock, reconcile, report, type Campaign } from '../../server/partner'
import { visible, type Stock } from '../../src/domain/market'
import { pilotReportSchema, type PilotReport } from '../../src/domain/pilot'
import { fresh, type Garment, plusDay, localDate, keys } from '../../src/domain/model'
import { baseEdition, editionSchema, matchesRule, patterns, type Edition } from '../../src/domain/trends'
import { RULESET, validParts } from '../../src/domain/stylist'
import { library, byAsset } from '../../src/domain/catalog'
import { training } from '../training'

export type Scenario = {
  campaign: Campaign
  rows: Stock[]
  events: ReturnType<typeof reconcile>
  demo: boolean
}
export type Rule = Edition['rules'][number]
export function inventory(input: unknown, csv: string, now = Date.now()): Scenario {
  const result = campaignSchema.safeParse(input)
  if (!result.success)
    throw Error(
      'Проверь описание кампании. Поля с ошибками — ' +
        result.error.issues.map((i) => i.path.join('.') || 'даты').join(', ') +
        '.',
    )
  const campaign = result.data
  if (campaign.fee > campaign.budget) throw Error('Бюджет меньше ставки за один заказ.')
  return {
    campaign,
    rows: importStock(csv, campaign, [], 'full', now),
    events: [],
    demo: campaign.partner === 'preview' || campaign.host === 'example.org',
  }
}
export function practice(now: number) {
  const data = training(now)
  return inventory(data.campaign, data.inventory, now)
}
export function amend(s: Scenario, csv: string, now = Date.now()) {
  return { ...s, rows: importStock(csv, s.campaign, s.rows, 'delta', now) }
}
export function post(s: Scenario, items: unknown[]) {
  let events = s.events
  if (!items.length || items.length > 1000)
    throw Error('За один раз можно проверить от 1 до 1000 событий.')
  for (const row of items) {
    try {
      events = reconcile(s.campaign, events, row)
    } catch (e) {
      if (e instanceof Error && e.name !== 'ZodError') throw e
      throw Error('В каждом событии нужны order, campaign, kind и amount.', { cause: e })
    }
  }
  return { ...s, events }
}
export const money = (n: number) => n.toLocaleString('ru', { maximumFractionDigits: 2 }) + ' AZN'
export function figures(s: Scenario, now: number) {
  const { campaign: c, rows, events } = s
  const totals = report(c, events)
  const status = !c.enabled
    ? 'Показы выключены'
    : Date.parse(c.start) > now
      ? 'Срок ещё не начался'
      : Date.parse(c.end) <= now
        ? 'Кампания завершена'
        : totals.remaining < c.fee
          ? 'Исчерпан бюджет'
          : 'Разрешён показ'
  const available = rows.filter((r) => visible(r, now)).length
  const soldOut = rows.filter((r) => !r.quantity).length
  return {
    demo: s.demo,
    checked: new Date(now).toISOString(),
    campaign: c.id,
    status,
    total: rows.length,
    available,
    soldOut,
    expired: rows.length - available - soldOut,
    canShow: status === 'Разрешён показ' ? available : 0,
    ...totals,
  }
}
export function readPilot(json: unknown) {
  const r = pilotReportSchema.safeParse(json)
  if (!r.success)
    throw Error(
      'Нужен отчёт пилота в формате dresscode-pilot-1. Копия личного гардероба сюда не подходит.',
    )
  const data = r.data
  if (
    data.decisions.some((e) => e.day > data.observedDays) ||
    data.activity.some((e) => e.day > data.observedDays) ||
    new Set(data.decisions.map((d) => d.day)).size !== data.decisions.length
  )
    throw Error('Проверь период отчёта и повторяющиеся дни.')
  return data
}
export function practicePilot(): PilotReport[] {
  return [[1, 2, 8, 11], [1, 8], [3, 4, 5], [1, 7, 10, 13], [2]].map((days, i) =>
    readPilot({
      format: 'dresscode-pilot-1',
      code: (i + 1).toString().padStart(16, '0'),
      rules: RULESET,
      observedDays: i === 4 ? 6 : 14,
      baselineSeconds: [62 + i * 6, 80 + i * 3, 75],
      activity: days.flatMap((day, n) => [
        { day, event: 'choice_started' },
        { day, event: 'intent_saved', seconds: n === 0 ? 105 + i * 10 : 32 + i * 9 + n * 2 },
      ]),
      decisions: days.map((day) => ({
        day,
        result: i === 1 && day === 8 ? 'changed' : 'worn',
        origin: 'stylist',
      })),
    }),
  )
}
export function draftRule(match: Rule['match'], n: number, start = localDate()): Rule {
  const base = baseEdition.rules.find((r) => r.match === match)!
  return {
    ...base,
    id: 'idea-' + n,
    start,
    end: plusDay(start, 13),
    cities: [],
    contexts: [],
    requires: [],
    exclude: [],
  }
}
export function blankEdition(): Edition {
  const issued = localDate()
  return { version: 'issue-' + issued, issued, rules: [draftRule(keys(patterns)[0], 1, issued)] }
}
export function validateIssue(input: unknown, exporting = false) {
  let result
  try {
    result = editionSchema.safeParse(input)
  } catch {
    throw Error('Проверь даты начала и окончания приёмов.')
  }
  if (!result.success) {
    const issue = result.error.issues[0]
    const field: Record<string, string> = {
      id: 'Код приёма',
      version: 'Код выпуска',
      title: 'Заголовок',
      start: 'Первый день',
      end: 'Последний день',
      season: 'Сезон',
      source: 'Источник',
      author: 'Редактор',
      issued: 'Дата выпуска',
      explanation: 'Пояснение',
      cities: 'Города',
    }
    const key = String(issue.path.at(-1) ?? '')
    const label = typeof issue.path[1] === 'number' ? 'Приём ' + (issue.path[1] + 1) + '. ' : ''
    throw Error(
      label +
        (issue.code === 'custom'
          ? issue.message
          : 'Проверь поле «' + (field[key] || key || 'Выпуск') + '».'),
    )
  }
  const issue = result.data
  if (!issue.rules.length) throw Error('Добавь хотя бы один приём.')
  if (exporting) {
    if (['current', baseEdition.version].includes(issue.version))
      throw Error('Код выпуска зарезервирован. Выбери новый код.')
    if (new TextEncoder().encode(JSON.stringify(issue, null, 2) + '\n').length > 128 * 1024)
      throw Error('Выпуск превышает 128 КБ. Сократи списки городов или число приёмов.')
  }
  for (const rule of issue.rules) {
    if (rule.end < issue.issued) throw Error('Приём «' + rule.title + '» заканчивается до выпуска.')
    if (!stylingExample(rule).length)
      throw Error(
        'Для приёма «' + rule.title + '» не удалось составить пример. Проверь обязательные категории.',
      )
  }
  return issue
}

const starters = [
  ['bomber', 'cream', 'trousers', 'loafers'],
  ['blazer', 'oxford', 'trousers', 'loafers'],
  ['oxford', 'jeans', 'sneakers'],
  ['coat', 'navy', 'trousers', 'boots'],
  ['cream', 'trousers', 'loafers'],
  ['ruby', 'flats'],
  ['stripe', 'jeans', 'boots'],
  ['wrap', 'boots'],
].map((ids) => ids.map((id) => byAsset[id]))
const bySlot = (slot: Garment['slot']) => library.filter((g) => g.slot === slot)
const allBases = [
  ...bySlot('one').map((g) => [g]),
  ...bySlot('top').flatMap((t) => bySlot('bottom').map((b) => [t, b])),
]
const withOptional = (slot: Garment['slot'], rule: Rule) =>
  rule.requires.includes(slot) ? bySlot(slot) : [undefined, ...bySlot(slot)]
export function stylingExample(rule: Rule) {
  const day = fresh('2026-12-28').day
  for (const list of starters) if (validParts(list, day) && matchesRule(rule, list)) return list
  const mid = withOptional('layer', rule),
    outer = withOptional('outer', rule),
    extra = withOptional('extra', rule)
  const shoes = bySlot('shoes')
  for (const base of allBases) {
    if (
      rule.requires.some(
        (slot) => ['bottom', 'top', 'one'].includes(slot) && !base.some((i) => i.slot === slot),
      )
    )
      continue
    for (const shoe of shoes)
      for (const layer of mid)
        for (const coat of outer)
          for (const detail of extra) {
            const look = [...base, shoe, ...[layer, coat, detail].filter((i): i is Garment => !!i)]
            if (validParts(look, day) && matchesRule(rule, look)) return look
          }
  }
  return []
}
