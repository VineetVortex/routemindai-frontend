import { severity } from '../../utils/severity'
import { Link } from 'react-router-dom'
import { stamp } from '../../context/operations'
import { summary } from '../../utils/summary'
import { useState } from 'react'
import { useApp } from '../../context/useApp'
import { distribution, money } from '../../utils/network'
import { Distribution } from './Distribution'
import { Panel } from '../common/UI'
import { Reports } from '../common/Reports'
import { DataBar } from '../../pages/Stock'
const day = (t) =>
  Number.isFinite(new Date(t).getTime())
    ? new Date(new Date(t).getTime() + 19800000).toISOString().slice(0, 10)
    : ''
const sum = (rows, k) =>
  rows.some((r) => !Number.isFinite(r[k])) ? null : Number(rows.reduce((v, r) => v + r[k], 0).toFixed(3))
export default function Operations({ charts }) {
  const [today] = useState(() => Date.now())
  const { ops, impact, scenario, ports, routes } = useApp(),
    [range, set] = useState('all'),
    [start, from] = useState(day(today)),
    [end, to] = useState(day(today))
  const first = range === 'custom' ? start : day(today - (Number(range) || 1) * 86400000 + 86400000),
    last = range === 'custom' ? end : day(today)
  const jobs = ops.jobs.filter(
    (x) => range === 'all' || (x.created_at && day(x.created_at) >= first && day(x.created_at) <= last),
  )
  const stock = ops.stock.filter((x) => x.unit === 't'),
    costs = jobs.filter((x) => Number.isFinite(x.plan?.cost) && x.status !== 'Cancelled')
  const metrics = {
    Shipments: jobs.length,
    'Active shipments': jobs.filter((s) =>
      ['Planned', 'Dispatched', 'In transit', 'Delayed'].includes(s.status),
    ).length,
    'High risk': jobs.some((s) => severity(s) === 'Unavailable')
      ? 'Unavailable'
      : jobs.filter((s) => severity(s) === 'High').length,
    ...Object.fromEntries(
      ['Planned', 'Dispatched', 'In transit', 'Delivered', 'Delayed', 'Cancelled'].map((k) => [
        k,
        jobs.filter((x) => x.status === k).length,
      ]),
    ),
    'Cargo (t)': sum(jobs, 'tonnes'),
    ...(ops.profile.role === 'CUSTOMER'
      ? {}
      : {
          'Available (t)': sum(stock, 'stock'),
          'Reserved (t)': sum(stock, 'reserved'),
          'Low stock': ops.stock.filter((x) => x.stock <= x.reorder).length,
        }),
    'Estimated spend': costs.length
      ? money(
          sum(
            costs.map((x) => x.plan),
            'cost',
          ),
        )
      : 'Unavailable',
    'Active simulations': Number(!!impact) + Number(!!scenario),
  }
  const breakdown = costs.filter((x) => x.plan.parts)
  const groups = [
    ['Shipment risk', distribution(jobs, severity)],
    [
      'Transport mode',
      distribution(
        jobs,
        (s) => s.plan?.mode || routes.find((r) => r.routeId === s.route_id)?.transportMode || 'Unavailable',
      ),
    ],
    ['Shipment status', distribution(jobs, (s) => s.status)],
    [
      'Created by day · IST',
      distribution(
        jobs.filter((s) => s.created_at && day(s.created_at)),
        (s) => day(s.created_at),
      ).sort((a, b) => a.name.localeCompare(b.name)),
    ],
    ['Cargo distribution · shipments', distribution(jobs, (s) => s.cargo)],
    [
      'Available stock · tonnes',
      [...new Set(stock.map((i) => i.warehouse))].map((name) => ({
        name,
        value: sum(
          stock.filter((i) => i.warehouse === name),
          'stock',
        ),
      })),
    ],
    [
      'Estimated charges · INR',
      Object.keys(breakdown[0]?.plan.parts || {}).map((name) => ({
        name,
        value: sum(
          breakdown.map((s) => s.plan.parts),
          name,
        ),
      })),
    ],
    ['Route usage', distribution(jobs, (s) => 'Route ' + s.route_id)],
    [
      'Delivery vs ETA',
      distribution(
        jobs.filter((s) => s.status === 'Delivered' && s.events?.length),
        (s) => (Date.parse(s.events[0].recorded_at) <= Date.parse(s.eta) ? 'On time' : 'Late'),
      ),
    ],
    [
      'Latest disruption · simulated INR',
      impact?.next
        ? [
            { name: 'Before', value: +impact.first.cost.toFixed(2) },
            { name: 'After', value: +impact.next.cost.toFixed(2) },
          ]
        : [],
    ],
  ]
  return (
    <div className="stack">
      <DataBar />
      {ops.ready && (
        <>
          <Panel
            title="Shipment and stock overview"
            action={
              <select aria-label="Shipment dates" value={range} onChange={(e) => set(e.target.value)}>
                <option value="all">All dates</option>
                <option value="1">Today</option>
                <option value="7">Last 7 days</option>
                <option value="30">Last 30 days</option>
                <option value="custom">Custom range</option>
              </select>
            }
          >
            <div className="stack pad">
              {range === 'custom' && (
                <div className="actions">
                  <label>
                    From
                    <input type="date" value={start} onChange={(e) => from(e.target.value)} />
                  </label>
                  <label>
                    Through
                    <input type="date" value={end} onChange={(e) => to(e.target.value)} />
                  </label>
                  {(!start || !end || start > end) && <p role="alert">Select a valid date range.</p>}
                </div>
              )}
              <div className="kpi-list">
                {Object.entries(metrics).map(([k, v]) => (
                  <div key={k}>
                    {k} <strong>{v ?? 'Unavailable'}</strong>
                  </div>
                ))}
              </div>
              <p>
                Shipment creation dates in IST. Inventory is current. Estimates cover {costs.length} priced,
                non-cancelled shipments. Disruptions are session simulations.
              </p>
              {!jobs.length && <p>No shipments in this selection.</p>}
              {charts && (
                <>
                  <Reports
                    title="Analytics summary"
                    rows={[
                      {
                        ...metrics,
                        hubs: ports.length,
                        activeRoutes: routes.filter((r) => r.isActive).length,
                        range: range === 'all' ? 'All' : first + ' to ' + last,
                        dataset: ops.demo ? 'Demo' : 'Operations',
                      },
                    ]}
                  />
                  <Reports title="Transportation cost" rows={costs.map(summary)} />
                </>
              )}
            </div>
          </Panel>
          {!charts && (
            <Panel title="Recent activity and alerts">
              <div className="stack pad">
                {ops.notices.length
                  ? ops.notices.slice(0, 5).map((n) => (
                      <Link className="text-link" key={n.id} to={n.to}>
                        {n.text} · {stamp(n.date)}
                      </Link>
                    ))
                  : 'No recent activity.'}
              </div>
            </Panel>
          )}
          {(charts || jobs.length > 0) && (
            <div className="two-col">
              {groups.slice(0, charts ? groups.length : 4).map(([title, data]) => (
                <Panel key={title} title={title}>
                  <Distribution data={data} bars />
                </Panel>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}
