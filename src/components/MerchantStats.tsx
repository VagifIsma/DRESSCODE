import { overview, type StoreView } from '../domain/merchant'
export function MerchantStats({ view, now }: { view: StoreView; now: number }) {
  const { status, listed, expired, low, branches } = overview(view, now)
  const { campaign, report } = view
  const max = Math.max(1, ...branches.map((b) => b.units))
  return (
    <div className="dc-stats">
      <div className="dc-stat-head">
        <strong>{status}</strong> · {campaign.partner} / {campaign.id}
      </div>
      <div className="dc-kpis">
        {Object.entries({
          'Listed variants': listed,
          'Low stock': low,
          'Stale checks': expired,
          'Net orders': report.orders,
          'Full refunds': report.returns,
          'Net sales': report.turnover,
        }).map(([label, n]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{n.toLocaleString('en-US')}</b>
          </div>
        ))}
      </div>
      <h3>Fresh stock by branch</h3>
      {branches.map((b) => (
        <div className="dc-bar" key={b.id}>
          <span>{b.id}</span>
          <meter aria-label={b.id + ' stock'} min={0} max={max} value={b.units} />
          <strong>{b.units} units</strong>
        </div>
      ))}
      <p>
        Fees {report.charge} of {campaign.budget} · {report.remaining} remaining. Sales and fees use
        campaign settlement units.
      </p>
    </div>
  )
}
