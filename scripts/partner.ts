import { readFileSync } from 'node:fs'
import { openDb } from '../server/db'
import {
  campaignSchema,
  createFeeds,
  importStock,
  loadFeed,
  reconcile,
  report,
  updateFeed,
} from '../server/partner'

const [action, key, file, kind] = process.argv.slice(2)
if (!key || !['inventory', 'report', 'event', 'pause'].includes(action))
  throw Error(
    'Usage: npm run partner -- inventory campaign.json inventory.csv full|delta | report id | event id sale.json | pause id',
  )
process.umask(0o077)
const db = await openDb(process.env.DATABASE_URL || '.local/data/dresscode.sqlite')
try {
  await createFeeds(db)
  const campaign =
    action === 'inventory' ? campaignSchema.parse(JSON.parse(readFileSync(key, 'utf-8'))) : undefined
  const previous = await loadFeed(db, campaign?.id ?? key)
  const c = campaign ?? previous?.campaign
  if (!c) throw Error('Кампания не найдена.')
  let rows = previous?.rows ?? [],
    events = previous?.events ?? []
  if (action === 'inventory') {
    if (c.fee > c.budget) throw Error('Бюджет меньше ставки за один заказ.')
    if (kind !== 'full' && kind !== 'delta') throw Error('Укажи full или delta.')
    if (kind === 'delta' && !previous) throw Error('Для первой загрузки используй full.')
    if (
      previous &&
      kind === 'delta' &&
      (c.host !== previous.campaign.host || previous.rows.some((r) => !c.branches.includes(r.branch)))
    )
      throw Error('При смене домена или филиалов нужно полностью обновить остатки.')
    rows = importStock(readFileSync(file, 'utf-8'), c, rows, kind, Date.now())
  } else if (action === 'event') events = reconcile(c, events, JSON.parse(readFileSync(file, 'utf-8')))
  else if (action === 'pause') c.enabled = false
  if (action !== 'report') await updateFeed(db, { campaign: c, rows, events, stamp: 0 }, previous)
  console.log({ id: c.id, enabled: c.enabled, inventoryRows: rows.length, ...report(c, events) })
} finally {
  await db.close()
}
