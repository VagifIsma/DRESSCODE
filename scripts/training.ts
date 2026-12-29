import Papa from 'papaparse'
import { sampleStock } from '../src/domain/market'
import { campaignSchema } from '../server/partner'

// The CLI and the local Studio always start from the same unpublished feed.
export function training(now: number) {
  const rows = sampleStock(now)
  const campaign = campaignSchema.parse({
    id: 'preview',
    partner: 'preview',
    host: 'example.org',
    enabled: false,
    fee: 8,
    budget: 100,
    branches: ['first', 'second'],
    start: new Date(now - 3600000).toISOString(),
    end: new Date(now + 86400000).toISOString(),
  })
  const order = { order: 'training-1', amount: 89, campaign: campaign.id }
  return {
    campaign,
    inventory: Papa.unparse(rows) + '\n',
    delta: Papa.unparse([{ ...rows[0], observed: new Date(now).toISOString(), quantity: 0 }]) + '\n',
    payment: { ...order, kind: 'paid' as const },
    refund: { ...order, kind: 'refund' as const },
  }
}
