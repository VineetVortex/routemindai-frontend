import { useState } from 'react'
import { api } from '../services/api'
import { useApp } from '../context/useApp'
import { Panel } from '../components/common/UI'
import { routeName } from '../utils/network'
const date = (s) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
export default function ShipmentDesk() {
  const { routes, setShipmentAccess } = useApp()
  const [rows, set] = useState(null),
    [error, warn] = useState(''),
    [busy, wait] = useState(false),
    [query, search] = useState(''),
    [events, show] = useState(null),
    [source, choose] = useState('')
  const active = routes.filter((r) => r.isActive)
  async function request(fn) {
    warn('')
    wait(true)
    try {
      await fn()
    } catch (e) {
      warn(
        e.response?.data?.error ||
          'Shipment service unavailable. Check Tomcat deployment and migration V002.',
      )
    } finally {
      wait(false)
    }
  }
  async function refresh() {
    const { data } = await api.get('/shipments')
    if (!Array.isArray(data)) throw Error()
    set(data)
    setShipmentAccess(true)
    show(null)
  }
  function submit(e, id, version) {
    e.preventDefault()
    const form = e.currentTarget,
      body = Object.fromEntries(new FormData(form))
    request(async () => {
      if (id) await api.put('/shipments/' + id, { ...body, version })
      else await api.post('/shipments', { ...body, departure: body.departure + '+05:30' })
      form.reset()
      await refresh()
    })
  }
  return (
    <Panel
      title="PostgreSQL shipments"
      action={
        <button disabled={busy} className="btn" onClick={() => request(refresh)}>
          {busy ? 'Connecting…' : rows ? 'Refresh' : 'Connect'}
        </button>
      }
    >
      {error && (
        <p role="alert" className="notice">
          {error}
        </p>
      )}
      {rows && (
        <div className="stack pad">
          <form className="form-grid" onSubmit={(e) => submit(e)}>
            <label>
              Source
              <select required value={source} onChange={(e) => choose(e.target.value)}>
                <option value="">Choose origin</option>
                {[...new Set(active.map((r) => r.sourceCode))].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label>
              Destination and route
              <select name="routeId" required>
                <option value="">Choose service</option>
                {active
                  .filter((r) => r.sourceCode === source)
                  .map((r) => (
                    <option key={r.routeId} value={r.routeId}>
                      #{r.routeId} {routeName(r)}
                    </option>
                  ))}
              </select>
            </label>
            <label>
              Cargo
              <input name="cargo" required maxLength={120} />
            </label>
            <label>
              Tonnes
              <input type="number" name="tonnes" step="any" min=".001" required />
            </label>
            <label>
              Departure (IST)
              <input type="datetime-local" name="departure" required />
            </label>
            <label>
              User estimate (hours)
              <input name="hours" type="number" min=".001" step="any" required />
            </label>
            <button disabled={busy} className="btn primary">
              Save shipment
            </button>
          </form>
          <label>
            Filter by reference, cargo, route ID or status
            <input type="search" onChange={(e) => search(e.target.value.toLowerCase())} />
          </label>
          {rows
            .filter((r) => Object.values(r).join(' ').toLowerCase().includes(query))
            .map((r) => (
              <article key={r.id} className="stack">
                <strong>
                  {r.cargo} · {r.status} · #{r.route_id} · {r.tonnes} t
                </strong>
                <p>
                  {r.reference} · Departure {date(r.departure)} · User ETA {date(r.eta)}
                </p>
                {!['Delivered', 'Cancelled'].includes(r.status) && (
                  <form className="actions" onSubmit={(e) => submit(e, r.id, r.version)}>
                    <select key={r.version} aria-label="New status" name="status" defaultValue={r.status}>
                      {['Planned', 'Dispatched', 'In transit', 'Delayed', 'Delivered', 'Cancelled'].map(
                        (s) => (
                          <option key={s}>{s}</option>
                        ),
                      )}
                    </select>
                    <input
                      name="note"
                      aria-label="Event note"
                      placeholder="Reason or delivery note"
                      required
                      maxLength={300}
                    />
                    <button className="btn" disabled={busy}>
                      Record event
                    </button>
                  </form>
                )}
                <button
                  className="text-link"
                  onClick={() =>
                    request(async () => show((await api.get('/shipments/' + r.id + '/events')).data))
                  }
                >
                  Event history
                </button>
                {events?.[0]?.shipment_id === r.id &&
                  events.map((v) => (
                    <p key={v.version}>
                      {date(v.recorded_at)} · {v.status} · {v.note}
                    </p>
                  ))}
              </article>
            ))}
        </div>
      )}
    </Panel>
  )
}
