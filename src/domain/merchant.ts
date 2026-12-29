import { visible, stockKey, validUntil, type Stock } from './market'
import type { Campaign, report } from '../../server/partner'
export type StoreView = {
  campaign: Campaign
  rows: Stock[]
  stamp: number
  report: ReturnType<typeof report>
}
export type ImportPreview = { added: number; changed: number; removed: number; total: number }
export function changes(previous: Stock[], next: Stock[]): ImportPreview {
  const before = new Map(previous.map((row) => [stockKey(row), row]))
  let added = 0,
    changed = 0
  for (const row of next) {
    const k = stockKey(row),
      old = before.get(k)
    if (!old) added++
    else if (JSON.stringify(old) !== JSON.stringify(row)) changed++
    before.delete(k)
  }
  return { added, changed, removed: before.size, total: next.length }
}
export function overview(view: StoreView, now: number) {
  const { campaign: c, rows, report } = view
  const status = !c.enabled
    ? 'Paused'
    : Date.parse(c.start) > now
      ? 'Scheduled'
      : Date.parse(c.end) <= now
        ? 'Ended'
        : report.remaining < c.fee
          ? 'Budget exhausted'
          : 'Active'
  const live = rows.filter((r) => visible(r, now))
  const branches = c.branches.map((id) => {
    const stock = live.filter((r) => r.branch === id)
    return { id, units: stock.reduce((n, r) => n + r.quantity, 0), variants: stock.length }
  })
  return {
    status,
    branches,
    listed: status === 'Active' ? live.length : 0,
    low: live.filter((r) => r.quantity <= 3).length,
    expired: rows.filter((r) => validUntil(r) <= now).length,
  }
}
