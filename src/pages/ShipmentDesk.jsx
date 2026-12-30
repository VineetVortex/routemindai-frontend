import { severity, levels } from '../utils/severity'
import { DataTable, Select } from '../components/common/UI'
import { exportCSV } from '../utils/exportCSV'
import { summary } from '../utils/summary'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useApp } from '../context/useApp'
import { stamp, refCode } from '../context/operations'
import { money, routeName } from '../utils/network'
import { Heading, Panel } from '../components/common/UI'
import { Reports } from '../components/common/Reports'
import { DataBar } from './Stock'

const transitions = {
  Planned: ['Dispatched', 'Cancelled'],
  Dispatched: ['In transit', 'Delayed', 'Delivered'],
  'In transit': ['Delayed', 'Delivered'],
  Delayed: ['In transit', 'Delivered'],
}
export function Record({ s, full }) {
  const { ops, routes } = useApp(),
    route = routes.find((r) => r.routeId === s.route_id)
  const p = s.plan,
    choices = transitions[s.status]
  async function submit(e) {
    e.preventDefault()
    if (!window.confirm('Save changes to ' + refCode(s) + '?')) return
    const form = e.currentTarget,
      values = Object.fromEntries(new FormData(form))
    if (values.departure) values.departure += '+05:30'
    if (
      await ops.save('shipments/' + s.id, {
        ...values,
        version: s.version,
        action: values.priority ? 'edit' : 'status',
      })
    )
      form.reset()
  }
  return (
    <Panel
      title={refCode(s) + ' · ' + s.status}
      action={
        !full && (
          <Link className="btn" to={'/track/' + s.id}>
            View shipment
          </Link>
        )
      }
    >
      <div className="stack pad"><Link className="text-link" to={"/command?shipment="+s.id}>Analyze Risk with AI</Link>
        <strong>
          {s.cargo} · {s.tonnes} t · {s.priority} · {route ? routeName(route) : '#' + s.route_id}
        </strong>
        <p>
          {s.reference} · Departure {stamp(s.departure)} · Estimated arrival {stamp(s.eta)}
        </p>
        {p && (
          <p>
            {p.mode} · {p.algorithm} · {p.a?.category || 'General'} · {p.a?.type || 'Loose cargo'}{' '}
            {Number(p.a?.count) > 0 ? ' × ' + p.a?.count : ''} · {p.km?.toFixed(2)} km · {p.hours?.toFixed(2)}{' '}
            h · {money(p.cost)} · {p.a?.pricing || p.a?.timing ? 'Simulation' : 'API / user estimates'}
          </p>
        )}
        {!full && (
          <div className="actions">
            <Link className="btn" to={'/track/' + s.id}>
              Track shipment
            </Link>
            <Link className="btn" to={p?.line ? '/track/' + s.id + '#map' : '/map?route=' + s.route_id}>
              View on map
            </Link>
          </div>
        )}
        {ops.ship && choices && (
          <form className="actions" key={s.version} onSubmit={submit}>
            <select aria-label="New status" name="status">
              {choices.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input aria-label="Event note" name="note" placeholder="Event note" required maxLength={300} />
            <button className="btn primary" disabled={ops.busy}>
              Record event
            </button>
          </form>
        )}
        {ops.ship && s.status === 'Planned' && (
          <details>
            <summary>Edit planned shipment</summary>
            <form className="actions" onSubmit={submit}>
              <select aria-label="Update priority" name="priority" defaultValue={s.priority}>
                <option>Normal</option>
                <option>High</option>
                <option>Urgent</option>
              </select>
              <label>
                Departure (IST)
                <input
                  required
                  type="datetime-local"
                  name="departure"
                  defaultValue={
                    Number.isFinite(Date.parse(s.departure))
                      ? new Date(Date.parse(s.departure) + 19800000).toISOString().slice(0, 16)
                      : ''
                  }
                />
              </label>
              <input type="hidden" name="note" value="Departure and priority reviewed" />
              <button className="btn" disabled={ops.busy}>
                Save details
              </button>
            </form>
          </details>
        )}
        <details open={full}>
          <summary>Event history</summary>
          {s.events?.map((e) => (
            <p key={e.version}>
              {stamp(e.recorded_at)} · {e.status} · {e.note}
            </p>
          ))}
        </details>
        <Reports
          title="Shipment"
          rows={[summary(s)]}
          description={refCode(s) + ' · ' + s.status + ' · ' + s.tonnes + ' t'}
        />
      </div>
    </Panel>
  )
}
export default function ShipmentDesk() {
  const { routes, history, ops } = useApp(),
    [params] = useSearchParams(),
    navigate = useNavigate()
  const entry = history.find((h) => h.id === params.get('search')),
    path = entry?.results[Number(params.get('path') || 0)],
    a = entry?.a
  const [id, choose] = useState(path?.ids[0] || ''),
    [itemId, pick] = useState(''),
    [query, search] = useState(''),
    [status, filter] = useState('')
  const [key, rekey] = useState(() => crypto.randomUUID())
  const route = routes.find((r) => String(r.routeId) === String(id))
  const items = ops.stock.filter(
    (i) => i.unit === 't' && i.warehouse === (ops.demo ? 'DEMO/' : '') + route?.sourceCode,
  )
  const item = items.find((i) => String(i.id) === String(itemId))
  async function submit(e) {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.currentTarget))
    const args = {
      ...a,
      tonnes: Number(body.tonnes),
      departure: body.departure,
      from: route.sourceCode,
      to: route.destinationCode,
      category: body.category,
      type: body.type,
      count: body.count,
    }
    const plan = {
      ...(path || {
        codes: [args.from, args.to],
        ids: [route.routeId],
        mode: route.transportMode,
        algorithm: 'Assigned',
        km: route.km,
      }),
      trace: undefined,
      a: args,
      hours: Number(body.hours),
    }
    if (!window.confirm('Create shipment on ' + routeName(route) + '?')) return
    const result = await ops.save(
      'shipments',
      {
        ...body,
        tonnes: Number(body.tonnes),
        hours: Number(body.hours),
        count: Number(body.count),
        routeId: route.routeId,
        requestId: key,
        departure: body.departure + '+05:30',
        plan,
        itemId: item?.id,
      },
      'post',
    )
    if (result) {
      rekey(crypto.randomUUID())
      choose('')
      pick('')
      navigate('/shipments?created=' + result.id)
    }
  }
  const [mode, setMode] = useState(''),
    [risk, setRisk] = useState(''),
    [page, turn] = useState(0),
    [selected, select] = useState(null)
  const records = ops.jobs.map((s) => {
    const r = routes.find((r) => r.routeId === s.route_id)
    return {
      ...s,
      source: s.plan?.codes?.[0] || r?.sourcePort,
      destination: s.plan?.codes?.at(-1) || r?.destinationPort,
      mode: s.plan?.mode || r?.transportMode,
    }
  })
  const matches = records.filter(
    (s) =>
      (!mode || mode === s.mode) &&
      (!risk || severity(s) === risk) &&
      (!status || s.status === status) &&
      [refCode(s), s.reference, s.cargo, s.route_id, s.status, s.source, s.destination, s.mode]
        .join(' ')
        .toLowerCase()
        .includes(query.toLowerCase()),
  )
  const current = Math.min(page, Math.max(0, Math.ceil(matches.length / 10) - 1))
  const detail = matches.find((s) => s.id === selected)
  const created = ops.jobs.find((s) => String(s.id) === params.get('created'))
  return (
    <div className="stack">
      <Heading title="Shipments" subtitle="Select port stock to reserve cargo when saving." />
      <DataBar page="shipments" />
      {created && (
        <div className="notice">
          Shipment {refCode(created)}{' '}
          <Link className="btn" to={'/track/' + created.id}>
            Track shipment
          </Link>
        </div>
      )}
      {params.has('search') && !path ? (
        <Link to="/route-planner">Calculation expired. Recalculate the route.</Link>
      ) : (
        ops.ready &&
        ops.ship && (
          <Panel title={path ? 'Review calculated shipment' : 'Create shipment'}>
            {path && (
              <p className="pad">
                {path.codes.join(' → ')} · {path.algorithm} · {path.km?.toFixed(2)} km · {money(path.cost)} ·
                ETA {path.arrival || 'Unavailable'} · {a.pricing || a.timing ? 'Simulation' : 'API estimates'}
              </p>
            )}
            <form key={key} className="form-grid pad" onSubmit={submit}>
              <label>
                Route
                <select
                  required
                  disabled={!!path}
                  value={id}
                  onChange={(e) => {
                    choose(e.target.value)
                    pick('')
                  }}
                >
                  <option value="">Select route</option>
                  {routes
                    .filter((r) => r.isActive)
                    .map((r) => (
                      <option key={r.routeId} value={r.routeId}>
                        {routeName(r)}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Reserve stock
                <select value={itemId} onChange={(e) => pick(e.target.value)}>
                  <option value="">External cargo · no stock changes</option>
                  {items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.product} · {i.sku} · {i.stock} t
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cargo
                <input
                  key={itemId}
                  required
                  name="cargo"
                  maxLength={120}
                  readOnly={!!item}
                  defaultValue={item?.product}
                />
              </label>
              <label>
                Tonnes
                <input
                  name="tonnes"
                  required
                  type="number"
                  min=".001"
                  step=".001"
                  defaultValue={a?.tonnes}
                  readOnly={!!path}
                />
              </label>
              <label>
                Category
                <input name="category" required defaultValue={a?.category || 'General'} />
              </label>
              <label>
                Container type
                <input name="type" readOnly={!!path} required defaultValue={a?.type || 'Loose cargo'} />
              </label>
              <label>
                Container quantity
                <input name="count" type="number" min="0" readOnly={!!path} defaultValue={a?.count || 0} />
              </label>
              <label>
                Departure (IST)
                <input
                  name="departure"
                  type="datetime-local"
                  required
                  defaultValue={a?.departure}
                  readOnly={!!a?.departure}
                />
              </label>
              <label>
                Estimated hours
                <input
                  name="hours"
                  type="number"
                  min=".001"
                  step="any"
                  required
                  defaultValue={path?.hours}
                  readOnly={path?.hours != null}
                />
              </label>
              <label>
                Priority
                <select name="priority">
                  <option>Normal</option>
                  <option>High</option>
                  <option>Urgent</option>
                </select>
              </label>
              <button className="btn primary" disabled={!route || ops.busy}>
                Save shipment
              </button>
            </form>
          </Panel>
        )
      )}
      <div className="form-grid" onChange={() => turn(0)}>
        <Select
          label="All modes"
          value={mode}
          onChange={setMode}
          options={[...new Set(records.map((s) => s.mode).filter(Boolean))]}
        />
        <Select label="All risk levels" value={risk} onChange={setRisk} options={levels} />
        <input
          aria-label="Search shipments"
          placeholder="Search shipments"
          onChange={(e) => search(e.target.value)}
        />
        <select aria-label="Filter status" onChange={(e) => filter(e.target.value)}>
          <option value="">All statuses</option>
          {[...Object.keys(transitions), 'Cancelled', 'Delivered'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </div>
      {ops.ready && (
        <>
          <div className="actions">
            <button
              className="btn"
              disabled={!matches.length}
              onClick={() =>
                exportCSV(
                  'shipments',
                  matches.map((s) => ({
                    ...summary(s),
                    source: s.source,
                    destination: s.destination,
                    mode: s.mode,
                    riskScore: s.riskScore,
                  })),
                )
              }
            >
              Export CSV
            </button>
            <button className="btn" disabled={!current} onClick={() => turn(current - 1)}>
              Previous
            </button>
            {current + 1} / {Math.max(1, Math.ceil(matches.length / 10))}
            <button
              className="btn"
              disabled={(current + 1) * 10 >= matches.length}
              onClick={() => turn(current + 1)}
            >
              Next
            </button>
          </div>
          <Panel>
            <DataTable
              rows={matches}
              rowKey="id"
              page={current}
              empty="No matching shipments."
              columns={[
                {
                  header: 'Shipment',
                  sort: (s) => s.id,
                  render: (s) => (
                    <button className="text-link" onClick={() => select(s.id)}>
                      {refCode(s)}
                    </button>
                  ),
                },
                ...['source', 'destination', 'mode', 'status'].map((k) => ({ header: k, sort: (s) => s[k] })),
                { header: 'ETA', sort: (s) => s.eta, render: (s) => stamp(s.eta) },
                { header: 'Risk score', sort: (s) => s.riskScore },
                { header: 'Route', sort: (s) => s.route_id },
              ]}
            />
          </Panel>
          {detail && <Record key={detail.id} s={detail} />}
        </>
      )}
    </div>
  )
}
