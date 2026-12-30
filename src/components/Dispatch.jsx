import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Boxes,
  Clock3,
  Package,
  Route,
  ShieldAlert,
  Sparkles,
  Truck,
  Warehouse,
} from 'lucide-react'
import { useApp } from '../context/useApp'
import { refCode, stamp } from '../context/operations'
import { severity } from '../utils/severity'
import { Badge, Panel, SearchBar } from './common/UI'
import LogisticsMap from './map/LogisticsMap'

const date = (value) => (value ? stamp(value).split(',')[0] : '—')
const rupees = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const active = (s) => ['Planned', 'Dispatched', 'In transit', 'Delayed'].includes(s.status)

function ShipmentCard({ s, route, chosen, onSelect }) {
  const tone = { Delivered: 'green', Delayed: 'red', Cancelled: '', Planned: '' }[s.status] ?? 'orange'
  return (
    <article className="dispatch-card" data-current={chosen}>
      <button className="dispatch-select" aria-pressed={chosen} onClick={onSelect}>
        <span className="dispatch-line">
          <strong>{refCode(s)}</strong>
          <Badge tone={tone}>{s.status}</Badge>
        </span>
        <span className="dispatch-lane">
          <b>{route?.sourceCode || s.plan?.from || '—'}</b>
          <ArrowRight size={16} />
          <b>{route?.destinationCode || s.plan?.to || '—'}</b>
        </span>
        <span className="dispatch-line">
          <small>{route?.sourcePort}</small>
          <small>{route?.destinationPort}</small>
        </span>
        <span className="dispatch-line">
          <small>Departs · {date(s.departure)}</small>
          <small>ETA · {date(s.eta)}</small>
        </span>
      </button>
      <div className="dispatch-line">
        <small>{route?.transportMode || s.plan?.mode || 'Mode unavailable'}</small>
        <Link className="text-link" to={'/track/' + s.id}>
          View shipment <ArrowRight size={13} />
        </Link>
      </div>
    </article>
  )
}
function Pair({ name, value, icon: Icon }) {
  return (
    <div className="dispatch-pair">
      {Icon && <Icon size={16} />}
      <span>{name}</span>
      <strong>{value ?? '—'}</strong>
    </div>
  )
}
export default function Dispatch() {
  const { ops, routes, requests } = useApp()
  const [query, search] = useState(''),
    [status, filter] = useState(''),
    [chosen, pick] = useState(null)
  const { jobs, stock, ready } = ops
  const routeById = new Map(routes.map((r) => [String(r.routeId), r]))
  const routeFor = (s) => routeById.get(String(s.route_id ?? s.plan?.ids?.[0]))
  const rows = jobs.filter((s) => {
    const r = routeFor(s)
    return (
      (!status || s.status === status) &&
      [refCode(s), s.reference, s.cargo, r?.sourceCode, r?.destinationCode, r?.sourcePort, r?.destinationPort]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
  })
  const current = rows.find((s) => s.id === chosen) || rows[0]
  const route = current && routeFor(current)
  const focus = route ? String(route.routeId) : undefined
  const open = jobs.filter(active)
  const delays = open.filter((s) => s.status === 'Delayed')
  const scored = open.filter((s) => severity(s) !== 'Unavailable')
  const priced = open.filter((s) => Number.isFinite(s.plan?.cost))
  const cost = priced.reduce((total, s) => total + s.plan.cost, 0)
  const high = scored.filter((s) => severity(s) === 'High').length
  const low = stock.filter((i) => i.stock <= i.reorder).length
  const delivered = jobs.filter((s) => s.status === 'Delivered').length
  const total = delivered + open.length
  const assessed = jobs.filter(
    (s) =>
      s.status === 'Delivered' &&
      Number.isFinite(Date.parse(s.eta)) &&
      s.events?.some((e) => e.status === 'Delivered' && Number.isFinite(Date.parse(e.recorded_at))),
  )
  const ontime = assessed.filter((s) =>
    s.events.some((e) => e.status === 'Delivered' && Date.parse(e.recorded_at) <= Date.parse(s.eta)),
  ).length
  return (
    <section className="dispatch" aria-label="Logistics command center">
      <Panel
        className="dispatch-list"
        title={ops.demo?"Tracking list · Demo":"Tracking list"}
        action={
          <Link className="text-link" to="/shipments">
            All shipments <ArrowRight size={14} />
          </Link>
        }
      >
        <div className="dispatch-controls">
          <SearchBar value={query} onChange={search} placeholder="Find shipment" />
          <select aria-label="Shipment status" value={status} onChange={(e) => filter(e.target.value)}>
            <option value="">Status</option>
            {[...new Set(jobs.map((s) => s.status))].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div className="dispatch-items">
          {ops.error ? (
            <p role="alert">{ops.error}</p>
          ) : !ready ? (
            <p className="skeleton">Loading shipments…</p>
          ) : rows.length ? (
            rows.map((s) => (
              <ShipmentCard
                key={s.id}
                s={s}
                route={routeFor(s)}
                chosen={s === current}
                onSelect={() => pick(s.id)}
              />
            ))
          ) : (
            <div className="dispatch-empty">
              <Package size={32} />
              <strong>{jobs.length ? 'No matching shipments' : 'No shipments recorded'}</strong>
              {jobs.length ? (
                <button
                  className="text-link"
                  onClick={() => {
                    search('')
                    filter('')
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <Link className="text-link" to="/shipments">
                  Open shipments <ArrowRight size={14} />
                </Link>
              )}
            </div>
          )}
        </div>
      </Panel>
      <div className="dispatch-center">
        <LogisticsMap key={focus || 'overview'} focusRoute={focus} />
        <Panel
          title={current ? refCode(current) + ' · Route details' : 'Transport network'}
          action={
            <Link className="text-link" to={current ? '/command?shipment=' + current.id : '/command'}>
              <Sparkles size={15} />
              AI analysis
            </Link>
          }
        >
          <div className="dispatch-body">
            {current ? (
              <>
                <Pair
                  icon={Route}
                  name="Assigned route"
                  value={route ? route.sourceCode + ' → ' + route.destinationCode : 'Unavailable'}
                />
                <Pair icon={Clock3} name="Expected arrival" value={stamp(current.eta)} />
              </>
            ) : (
              <>
                <Pair
                  icon={Route}
                  name="Active routes"
                  value={requests.routes.data && routes.filter((r) => r.isActive).length}
                />
                <Pair icon={Warehouse} name="Network hubs" value={requests.ports.data?.length} />
              </>
            )}
            <Pair
              icon={Truck}
              name="In transit"
              value={ready ? jobs.filter((s) => s.status === 'In transit').length : null}
            />
          </div>
        </Panel>
        <Link className="panel dispatch-notice" to="/risk">
          <ShieldAlert size={21} />
          <strong>Disruption review</strong>
          <span>{ready ? delays.length + ' delayed' : 'Status unavailable'}</span>
          <ArrowRight size={16} />
        </Link>
      </div>
      <div className="dispatch-side">
        <Panel title="Operational overview">
          <div className="dispatch-body">
            <div className="dispatch-counts">
              {[
                ['Shipments', jobs.length],
                ['Active', open.length],
                ['Delayed', delays.length],
                ['Delivered', delivered],
              ].map(([name, n]) => (
                <div key={name}>
                  <small>{name}</small>
                  <strong>{ready ? n : '—'}</strong>
                </div>
              ))}
            </div>
          </div>
        </Panel>
        <Panel title="Route performance">
          <div className="dispatch-body">
            <Pair
              name="Delivery completion"
              value={ready && total ? Math.round((100 * delivered) / total) + '%' : null}
            />
            {ready && total > 0 && (
              <small>{delivered} of {total} delivered (excludes cancelled)</small>
            )}
            <Pair
              name="On-time deliveries"
              value={ready && assessed.length ? ontime + ' of ' + assessed.length : null}
            />
            <Pair name="High risk" value={scored.length ? high + ' / ' + scored.length + ' rated' : null} />
          </div>
        </Panel>
        {ops.profile.role !== 'CUSTOMER' && (
          <Panel
            title="Inventory"
            action={
              <Link to="/inventory" aria-label="View inventory" className="text-link">
                <Boxes size={17} />
              </Link>
            }
          >
            <div className="dispatch-body">
              <Pair name="Stock items" value={ready ? stock.length : null} />
              <Pair name="At reorder level" value={ready ? low : null} />
            </div>
          </Panel>
        )}
        <Panel title="Estimated costs">
          <div className="dispatch-body">
            <Pair name="Active shipments" value={priced.length ? rupees.format(cost) : null} />
            <Pair
              name="Per priced shipment"
              value={priced.length ? rupees.format(cost / priced.length) : null}
            />
            <small>
              {priced.length ? 'Based on ' + priced.length + ' priced plans' : 'No priced active plans'}
            </small>
          </div>
        </Panel>
      </div>
    </section>
  )
}
