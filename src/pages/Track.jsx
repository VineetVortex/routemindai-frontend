import { useState, useMemo, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { MapContainer, Polyline, CircleMarker } from 'react-leaflet'
import English from '../components/map/English'
import { Heading, Badge, Panel } from '../components/common/UI'
import { Reports } from '../components/common/Reports'
import { useApp } from '../context/useApp'
import { refCode } from '../context/operations'
import { estimate } from '../utils/estimate'
import { distances, position, intersects } from '../algorithms/playback'
import { money } from '../utils/network'
import { DataBar } from './Stock'
import { Record } from './ShipmentDesk'
const flip = ([x, y]) => [y, x]
const kinds = [
  'Railway segment closure',
  'Junction disruption',
  'Terminal closure',
  'Port congestion',
  'Additional waiting',
  'Cost increase',
]
const active = (s) => !['Delivered', 'Cancelled'].includes(s.status)
function search(ports, route, args, incident) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('../algorithms/worker.js', import.meta.url), { type: 'module' })
    const stop = () => {
      worker.terminate()
      clearTimeout(timer)
    }
    const timer = setTimeout(() => {
      stop()
      reject(Error('Search timed out'))
    }, 45000)
    worker.onerror = () => {
      stop()
      reject(Error('Rail worker unavailable'))
    }
    worker.onmessage = ({ data }) => {
      stop()
      if (data.error) reject(Error(data.error))
      else resolve(data.results[0])
    }
    worker.postMessage([ports, [route], args, incident])
  })
}
function Journey({ s }) {
  const { ops, routes, ports, setImpact } = useApp(),
    p = s.plan
  const [d, seek] = useState(0),
    [running, run] = useState(false),
    [speed, set] = useState('Presentation'),
    [kind, choose] = useState(0),
    [amount, penalty] = useState(6),
    [result, show] = useState(null),
    [busy, wait] = useState(false),
    [error, warn] = useState('')
  const sums = useMemo(() => distances(p.line), [p]),
    line = useMemo(() => p.line.map(flip), [p]),
    total = sums.at(-1)
  const { point, i } = position(p.line, sums, d),
    here = flip(point)
  useEffect(() => {
    if (!running) return
    const rate = speed === 'Presentation' ? total / 60 : (total * Number(speed)) / (p.hours * 3600)
    let last = performance.now()
    const timer = setInterval(() => {
      const now = performance.now()
      seek((old) => Math.min(total, old + (rate * (now - last)) / 1000))
      last = now
    }, 100)
    return () => clearInterval(timer)
  }, [running, speed, total, p.hours])
  useEffect(() => {
    if (d >= total) {
      const timer = setTimeout(() => run(false), 0)
      return () => clearTimeout(timer)
    }
  }, [d, total])
  function reset() {
    show(null)
    warn('')
    setImpact(null)
  }
  async function simulate() {
    run(false)
    wait(true)
    reset()
    try {
      const start = d === 0 ? 0 : i,
        nodes = p.nodeIds
      const sample = nodes.findIndex((n) => String(n) === '12749995446')
      const at =
        kind === 1
          ? nodes.findIndex((n, j) => j > start && j < nodes.length - 1 && p.junctions.includes(n))
          : sample > start
            ? sample
            : Math.floor((start + nodes.length - 1) / 2)
      if (kind < 2 && (at <= start || at >= nodes.length - 1))
        throw Error('No eligible segment or junction ahead.')
      const closed = nodes.slice(at, at + (kind === 1 ? 1 : 2))
      const affected = ops.jobs.filter(
        (x) =>
          active(x) &&
          (kind < 2
            ? intersects(x.plan?.nodeIds, closed)
            : kind <= 3
              ? x.plan?.codes?.at(-1) === p.codes.at(-1)
              : x.route_id === s.route_id),
      )
      const route = routes.find((r) => r.routeId === s.route_id)
      if (!route?.track || !route.isActive) throw Error('Active railway graph unavailable')
      let next = null
      const args = { ...p.a, priority: 'km' }
      if (kind < 2) {
        const anchors = [{ ...route.track.anchors[0], id: nodes[start] }, route.track.anchors[1]]
        const candidate = await search(ports, { ...route, track: { ...route.track, anchors } }, args, {
          closed,
        })
        if (candidate && !intersects(candidate.nodeIds, closed)) {
          const km = sums[start] + candidate.km
          next = {
            ...candidate,
            trace: undefined,
            line: [...p.line.slice(0, start), ...candidate.line],
            nodeIds: [...nodes.slice(0, start), ...candidate.nodeIds],
            km,
            ...estimate(km, args),
            a: args,
          }
        }
      } else if (kind > 2) {
        if (!(Number(amount) > 0 && Number.isFinite(Number(amount))))
          throw Error('Enter a positive penalty')
        const key = kind === 5 ? 'extra' : 'stops'
        args[key] = Number(args[key]) + Number(amount)
        next = { ...p, ...estimate(p.km, args), a: args }
      }
      if (next && (!Number.isFinite(next.cost) || !Number.isFinite(next.hours)))
        throw Error('Incomplete estimates')
      const label = kinds[kind],
        to = '/track/' + s.id
      const impact = { first: p, next, a: args, kind: label }
      setImpact(impact)
      show({ ...impact, version: s.version, affected, at, closed })
      ops.alert('Simulation · ' + label + ' · ' + refCode(s), to)
      if (next && kind < 2) ops.alert('Simulation · Alternative available · ' + refCode(s), to)
    } catch (e) {
      warn(e.message)
    } finally {
      wait(false)
    }
  }
  const next = result?.next
  const compare = [p, next]
    .filter(Boolean)
    .map((x, j) => ({
      reference: refCode(s),
      scenario: j ? kinds[kind] : 'Current',
      route: x.codes.join(' → '),
      km: x.km.toFixed(2),
      hours: x.hours.toFixed(2),
      estimate: money(x.cost),
      charges: JSON.stringify(x.parts),
      inputs: JSON.stringify(x.a),
      affected: result?.affected.map(refCode).join(', '),
    }))
  return (
    <Panel title="Railway playback" action={<Badge tone="amber">Simulation Mode · No GPS</Badge>}>
      <div id="map" className="stack pad">
        <strong>
          {((100 * d) / total).toFixed(1)}% · {d.toFixed(2)} km completed · {(total - d).toFixed(2)} km
          remaining
        </strong>
        <div className="actions">
          <button
            className="btn primary"
            disabled={busy || !!result || d >= total}
            onClick={() => run(!running)}
          >
            {running ? 'Pause' : d ? 'Resume' : 'Start simulation'}
          </button>
          <button
            className="btn"
            disabled={busy}
            onClick={() => {
              run(false)
              seek(0)
              reset()
            }}
          >
            Restart
          </button>
          <select aria-label="Playback speed" value={speed} onChange={(e) => set(e.target.value)}>
            <option value="Presentation">Presentation · 60 s</option>
            {[1, 10, 100].map((x) => (
              <option value={x} key={x}>
                {x}x
              </option>
            ))}
          </select>
        </div>
        <MapContainer
          style={{ height: 390, width: '100%', isolation: 'isolate' }}
          bounds={line}
          boundsOptions={{ padding: [22, 22] }}
        >
          <English destination={p.codes.at(-1)} />
          <Polyline positions={[here, ...line.slice(i)]} color="#ff8a32" />
          <Polyline positions={[...line.slice(0, i), here]} color="#4ade80" />
          {next && kind < 2 && (
            <Polyline positions={next.line.map(flip).slice(d ? i : 0)} color="#ff8a32" dashArray="6 7" />
          )}
          {result && kind < 2 && (
            <>
              {result.closed.length >= 2 && (
                <Polyline positions={line.slice(result.at, result.at + result.closed.length)} color="red" weight={9} />
              )}
              <CircleMarker center={line[result.at]} color="red" radius={7} />
            </>
          )}
          <CircleMarker center={here} color="#fff" fillColor="#3c1e0b" fillOpacity={1} radius={9} />
        </MapContainer>
        <p>
          Green completed · Blue remaining · Red disruption · Amber alternative. Playback never writes
          shipment status.
        </p>
        {ops.ship && active(s) && p.a.pricing && p.a.timing ? (
          <>
            <div className="actions">
              <select
                aria-label="Incident"
                disabled={busy}
                value={kind}
                onChange={(e) => {
                  choose(+e.target.value)
                  reset()
                }}
              >
                {kinds.map((k, j) => (
                  <option key={k} value={j}>
                    {k}
                  </option>
                ))}
              </select>
              {kind > 2 && (
                <label>
                  {kind === 5 ? 'Extra INR' : 'Extra hours'}
                  <input
                    type="number"
                    min="0"
                    value={amount}
                    disabled={busy}
                    onChange={(e) => {
                      penalty(e.target.value)
                      reset()
                    }}
                  />
                </label>
              )}
              <button className="btn primary" disabled={busy || d >= total} onClick={simulate}>
                {busy ? 'Calculating…' : 'Calculate alternative'}
              </button>
            </div>
            {error && <p role="alert">{error}</p>}
            {result && (
              <>
                <strong>Affected active shipments</strong>
                <div className="actions">
                  {result.affected.map((x) => (
                    <Link key={x.id} className="text-link" to={'/track/' + x.id}>
                      {refCode(x)} · #{x.route_id}
                    </Link>
                  ))}
                </div>
                {next ? (
                  <>
                    <h3>Compare route</h3>
                    {compare.map((x) => (
                      <p key={x.scenario}>
                        {x.scenario} · {x.km} km · {x.hours} h · {x.estimate}
                      </p>
                    ))}
                    <p>
                      Change · {(next.km - p.km).toFixed(2)} km · {(next.hours - p.hours).toFixed(2)} h ·{' '}
                      {money(next.cost - p.cost)}
                    </p>
                    <p>
                      {kind < 2
                        ? 'Review the shortest feasible detour from the next graph node. Confirm freight access before approval.'
                        : 'Same track with a simulated penalty. Review the revised estimate.'}
                    </p>
                    <Reports
                      title="Route comparison"
                      rows={compare}
                      source="Stored path and OSM simulation"
                    />
                    <div className="actions">
                      <button
                        className="btn primary"
                        disabled={ops.busy}
                        onClick={async () => {
                          if (
                            window.confirm('Save revised route and estimates for ' + refCode(s) + '?') &&
                            (await ops.save('shipments/' + s.id, {
                              version: result.version,
                              action: 'reroute',
                              plan: next,
                              note: kinds[kind] + ' · ' + next.km.toFixed(2) + ' km · ' + money(next.cost),
                            }))
                          ) {
                            reset()
                          }
                        }}
                      >
                        {kind < 2 ? 'Approve rerouting' : 'Approve estimate'}
                      </button>
                      <button className="btn" onClick={reset}>
                        Reject rerouting
                      </button>
                    </div>
                  </>
                ) : (
                  <p>No feasible alternative. Hold and review terminal access.</p>
                )}
                <Reports
                  title="Disruption impact"
                  source="OSM simulation"
                  rows={compare}
                  description={kinds[kind] + (next ? ' · review estimated changes' : ' · no feasible path')}
                />
                <button className="btn" onClick={reset}>
                  Reset simulation
                </button>
              </>
            )}
          </>
        ) : (
          <p>
            {!ops.ship
              ? 'Read only'
              : active(s)
                ? 'Use simulated cost and time in the planner for disruption comparisons.'
                : 'Shipment closed.'}
          </p>
        )}
      </div>
    </Panel>
  )
}
export default function Track() {
  const { shipmentId } = useParams(),
    { ops } = useApp(),
    s = ops.jobs.find((x) => String(x.id) === shipmentId)
  return (
    <div className="stack">
      <Heading title="Shipment tracking" subtitle="Simulated railway positions only." />
      <DataBar />
      {s ? (
        <>
          <Record s={s} full />
          {s.plan?.line ? (
            <Journey key={s.id} s={s} />
          ) : (
            <Link to={'/map?route=' + s.route_id}>No stored track. View assigned route on map.</Link>
          )}
        </>
      ) : (
        ops.ready && <p>Shipment unavailable in this dataset.</p>
      )}
    </div>
  )
}
