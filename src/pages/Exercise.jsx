import snapshotPorts from '../demo-ports.json'
import snapshotRoutes from '../demo-routes.json'
import { enrich } from '../utils/geometry'
import { haversine } from '../utils/distance'
import { useEffect, useState, useRef, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/useApp'
import { Badge, Panel } from '../components/common/UI'
import RailView from '../components/map/RailView'
import { preset, charges, waits } from '../utils/estimate'
import { money, routeName } from '../utils/network'
import ImpactReport from '../components/common/ImpactReport'
import { outcome, references } from '../algorithms/outcome'
import { shipments } from '../services/demoStorage'
import {intersects} from '../algorithms/playback'
import {refCode} from '../context/operations'

const backup = snapshotRoutes.map(enrich)

const steps = [
  'Review mapped hubs',
  'Select origin',
  'Select destination',
  'Set weight in tonnes',
  'Edit fictional assumptions',
  'Compute railway route',
  'Replay recorded search',
  'Inspect track geometry',
  'Review cost and arrival',
  'Select disruption',
  'Recalculate alternatives',
  'Comparison report',
]

const kinds = [
  'Segment closure',
  'Junction disruption',
  'Terminal closure',
  'Port congestion',
  'Additional waiting',
  'Cost increase',
]

const normId = (id) => (id == null || id === '' ? null : String(id))

function geometryPoints(geometry) {
  if (!geometry || !Array.isArray(geometry.coordinates)) return []
  if (geometry.type === 'LineString') return geometry.coordinates
  if (geometry.type === 'MultiLineString') return geometry.coordinates.flat()
  return []
}

function stopLabel(nodeId, coord, stops, idx, total) {
  if (Array.isArray(stops) && stops.length) {
    const key = normId(nodeId)
    const exact = stops.find((s) => normId(s?.id) === key)
    if (exact?.name) return exact.name + (exact.code ? ' (' + exact.code + ')' : '')
    if (Array.isArray(coord) && coord.length >= 2) {
      let best = null
      let bestDist = 0.6
      for (const s of stops) {
        if (!Array.isArray(s?.point)) continue
        const d = haversine(coord, s.point)
        if (d != null && d < bestDist) {
          bestDist = d
          best = s
        }
      }
      if (best?.name) return 'near ' + best.name + (best.code ? ' (' + best.code + ')' : '')
    }
  }
  if (idx === 0) return 'origin anchor'
  if (idx === total - 1) return 'destination anchor'
  return ''
}

function friendlyWorkerError(message) {
  const msg = String(message || '').trim()
  if (!msg) return 'Calculation failed. Check the local graph and retry.'
  if (/timed out/i.test(msg)) return 'Rail search timed out. Please retry.'
  if (/worker unavailable/i.test(msg)) return 'Rail calculation worker is unavailable. Please retry.'
  if (/graph|http|json|fetch/i.test(msg)) return 'Unable to load the local track graph. Check connectivity and retry.'
  if (/unknown restriction/i.test(msg)) return 'Selected restriction node is not in the track graph.'
  if (/restriction violated/i.test(msg)) return 'Recalculated route violated the active closure restriction. Please retry.'
  if (/check the route|enter a positive|select a valid|no junction/i.test(msg)) return msg
  return 'Calculation failed: ' + msg
}

export default function Exercise({ demo = false }) {
  const { ports: livePorts, routes: liveRoutes, setImpact, setHistory, requests, ops } = useApp()
  const offline = demo && (requests.ports.error || requests.routes.error)
  const ports = offline ? snapshotPorts : livePorts,
    routes = offline ? backup : liveRoutes
  const eligible = routes.filter((r) => r.isActive && r.distanceSource === 'RAIL_NETWORK')

  const [snapshot, setSnapshot] = useState('')
  const [step, go] = useState(0),
    [a, edit] = useState(() => ({ ...preset(), priority: 'km', algorithm: 'A*' })),
    [id, select] = useState(''),
    [origin, choose] = useState('INTKD6')
  const r =
    eligible.find((x) => String(x.routeId) === id) ||
    eligible.find((x) => x.sourceCode === origin && x.destinationCode === 'INMUN1') ||
    eligible.find((x) => x.sourceCode === origin)

  const [paths, save] = useState([]),
    [revised, revise] = useState(null),
    [simArgs, setSimArgs] = useState(null),
    [kind, change] = useState(0),
    [index, pick] = useState(''),
    [amount, penalty] = useState(6),
    [error, warn] = useState(''),
    [phase, status] = useState('idle'),
    [date, stamp] = useState(null),
    [affected, list] = useState(''),
    [solo, view] = useState(false)

  const busy = ['validating', 'running'].includes(phase)
  const worker = useRef(null),
    attempt = useRef(false),
    runToken = useRef(0)

  useEffect(
    () => () => {
      runToken.current++
      worker.current?.cancel()
      worker.current = null
    },
    [],
  )

  const first = paths[0],
    next = revised?.[0]

  const choices = useMemo(() => {
    if (!first?.nodeIds?.length) return []
    if (kind === 1) {
      const nodeIndexMap = new Map(first.nodeIds.map((nid, idx) => [normId(nid), idx]))
      return (first.junctions || [])
        .map((nid) => nodeIndexMap.get(normId(nid)))
        .filter((idx) => Number.isInteger(idx) && idx >= 0)
    }
    return first.nodeIds.slice(0, -1).map((_, i) => i)
  }, [first, kind])

  // Default to a real segment with a visible detour in the bundled Mundra snapshot.
  const sample = kind === 0 && first?.nodeIds ? first.nodeIds.findIndex((nid) => normId(nid) === '12749995446') : -1
  const at =
    !choices.length
      ? -1
      : index === ''
        ? sample >= 0 && choices.includes(sample)
          ? sample
          : choices[Math.floor(choices.length * 0.25)]
        : Number(index)
  const closed =
    kind < 2 && at >= 0 && first?.nodeIds
      ? first.nodeIds.slice(at, at + (kind === 1 ? 1 : 2))
      : undefined

  function reset(clear = false) {
    runToken.current++
    worker.current?.cancel()
    worker.current = null
    status('idle')
    revise(null)
    setSimArgs(null)
    view(false)
    warn('')
    list('')
    setImpact(null)
    if (clear) {
      save([])
      pick('')
    }
  }

  function update(k, v) {
    edit((prev) => ({ ...prev, [k]: v }))
    reset(true)
  }

  async function compute(event = false) {
    if (busy || worker.current?.active) return
    reset(false)
    const token = runToken.current
    status('validating')
    attempt.current = event
    const job = {
      active: true,
      cancel() {
        this.active = false
        this.w?.terminate()
        clearTimeout(this.timer)
      },
    }
    worker.current = job
    try {
      await new Promise((resolve) => setTimeout(resolve, 16))
      if (!job.active || runToken.current !== token) return

      if (
        !r ||
        !a.departure ||
        !(Number(a.tonnes) > 0 && Number(a.speed) > 0) ||
        [...Object.keys(charges), ...Object.keys(waits), 'rate'].some(
          (k) => a[k] === '' || !(Number(a[k]) >= 0),
        )
      ) {
        throw Error('Check the route, departure, and simulation assumptions.')
      }

      if (event) {
        if (kind === 1 && !choices.length) {
          throw Error('No junction nodes are available on this route. Choose another disruption type.')
        }
        if (kind < 2 && (!choices.includes(at) || !closed?.length || closed.some((idVal) => idVal == null))) {
          throw Error('Select a valid OSM ' + (kind ? 'junction node' : 'segment') + ' to disrupt.')
        }
        if (kind > 2) {
          const numAmount = amount === '' ? NaN : Number(amount)
          if (!Number.isFinite(numAmount) || numAmount <= 0) {
            throw Error(
              kind === 5
                ? 'Enter a positive cost increase (₹).'
                : 'Enter a positive waiting time penalty (hours).',
            )
          }
        }
      }

      status('running')
      const args = { ...a, from: r.sourceCode, to: r.destinationCode }
      if (event && kind === 5) args.extra = Number(a.extra) + Number(amount)
      if (event && (kind === 3 || kind === 4)) args.stops = Number(a.stops) + Number(amount)

      const incident = event
        ? {
            terminal: kind === 2,
            ...(kind < 2 && closed ? { closed } : {}),
          }
        : null

      const data = await new Promise((resolve, reject) => {
        const w = (job.w = new Worker(new URL('../algorithms/worker.js', import.meta.url), {
          type: 'module',
        }))
        job.timer = setTimeout(() => reject(Error('Rail search timed out.')), 45000)
        w.onerror = (ev) => reject(Error(ev?.message || 'Rail worker unavailable.'))
        w.onmessageerror = () => reject(Error('Rail worker unavailable.'))
        w.onmessage = ({ data: msg }) => {
          if (msg?.error) reject(Error(msg.error))
          else resolve(msg)
        }
        w.postMessage([ports, [r], args, incident])
      })

      if (!job.active || runToken.current !== token) return
      const state = outcome(data.results, event, event && kind < 2 ? closed : null)
      if (!event) {
        const entry = { id: crypto.randomUUID(), results: data.results, a: args, time: new Date() }
        setSnapshot(entry.id)
        setHistory((old) => [entry, ...old].slice(0, 8))
        save(data.results)
        status('idle')
        return
      }

      revise(data.results)
      setSimArgs(args)
      stamp(new Date())
      status(state)
      setImpact({ kind: kinds[kind], first, next: data.results[0] || null, a: args })
      ops.alert('Simulation · '+kinds[kind],'/risk?route='+r.routeId)
      if(kind<2&&data.results.length)ops.alert('Simulation · Alternative available','/recommendations')
      void loadAffected(token).catch(() => {
        if (runToken.current === token) list('Shipment details unavailable')
      })

      async function loadAffected(activeToken) {
        const targetPoint = kind < 2 && at >= 0 ? first?.line?.[at] : null
        const affectedRoutes = eligible.filter((x) => {
          if (x === r) return true
          if (kind === 2 || kind === 3) {
            return [x.sourceCode, x.destinationCode].includes(r.destinationCode)
          }
          if (kind < 2 && targetPoint) {
            return geometryPoints(x.geometry).some(
              (pt) => Array.isArray(pt) && pt[0] === targetPoint[0] && pt[1] === targetPoint[1],
            )
          }
          return false
        })
        const ids = affectedRoutes.map((x) => x.routeId)
        const local = await shipments.list().catch(() => null)
        const db = !offline&&ops.ready?ops.jobs.filter(x=>kind>=2||!x.plan?.nodeIds||intersects(x.plan.nodeIds,closed)).map(x=>({...x,reference:refCode(x)})):null
        if (runToken.current !== activeToken) return
        const refs = (items) => references(items, ids)
        list(
          'Potentially affected routes ' +
            (ids.length ? ids.join(', ') : 'none') +
            ' · Local shipments ' +
            (refs(local) || 'none') +
            ' · Database shipments ' +
            (db ? refs(db) || 'none' : 'unavailable'),
        )
      }
    } catch (e) {
      if (job.active && runToken.current === token) {
        status('error')
        warn(friendlyWorkerError(e?.message))
        console.error('Rail calculation failed', {
          stage: event ? 'simulation' : 'baseline',
          type: e?.name || 'Error',
          kind: event ? kinds[kind] : 'baseline',
          message: e?.message || String(e),
        })
      }
    } finally {
      job.cancel()
      if (worker.current === job) worker.current = null
    }
  }

  const input = (k, label) => (
    <label key={k}>
      {label}
      <input
        type={k === 'departure' ? 'datetime-local' : 'number'}
        step={k === 'departure' ? 60 : 'any'}
        min="0"
        value={a[k]}
        onChange={(e) => update(k, e.target.value)}
      />
    </label>
  )

  const affectedCoords =
    revised && kind < 2 && closed?.length && at >= 0 && first?.line?.[at]
      ? first.line.slice(at, at + closed.length)
      : revised && kind <= 3 && first?.line?.length
        ? [first.line.at(-1)]
        : []

  const simulation = (
    <Panel
      title={demo ? steps[step] : 'Rail disruption lab'}
      action={<Badge tone="amber">Simulation Mode · fictional inputs</Badge>}
    >
      <fieldset
        data-phase={phase}
        className={'stack pad' + (demo && first && step >= 6 ? ' with-map' : '')}
        disabled={busy}
      >
        {offline && (
          <strong className="offline-banner">Offline API snapshot · 27 Dec 2026 (local graph active)</strong>
        )}
        {demo && step === 0 && (
          <button
            className="btn"
            onClick={() => {
              reset(true)
              edit({ ...preset(), priority: 'km', algorithm: 'A*' })
            }}
          >
            Use fictional 20 t preset
          </button>
        )}
        {demo && step === 0 && (
          <>
            <p>Mapped locations with coordinates · independent terminal verification pending</p>
            {ports
              .filter((p) => Number.isFinite(p.latitude) && Number.isFinite(p.longitude))
              .map((p) => (
                <strong key={p.portCode}>
                  {p.portName} · {p.portCode}
                </strong>
              ))}
          </>
        )}
        {(!demo || step === 1) && (
          <label>
            Origin
            <select
              value={origin}
              onChange={(e) => {
                choose(e.target.value)
                select('')
                reset(true)
              }}
            >
              {ports
                .filter((p) => eligible.some((x) => x.sourceCode === p.portCode))
                .map((p) => (
                  <option key={p.portCode} value={p.portCode}>
                    {p.portName}
                  </option>
                ))}
            </select>
          </label>
        )}
        {(!demo || step === 2) && (
          <label>
            Service
            <select
              value={r?.routeId || ''}
              onChange={(e) => {
                select(e.target.value)
                reset(true)
              }}
            >
              {eligible
                .filter((x) => x.sourceCode === origin)
                .map((x) => (
                  <option key={x.routeId} value={x.routeId}>
                    {routeName(x)}
                  </option>
                ))}
            </select>
          </label>
        )}
        {!r && (
          <p>Waiting for a supported API service. The local map and graph require no external tiles.</p>
        )}
        {r && (
          <strong>
            {routeName(r)} · {a.tonnes} t
          </strong>
        )}
        {(!demo || step === 3) && input('tonnes', 'Cargo weight (t)')}
        {(!demo || step === 4) && (
          <details open={demo}>
            <summary>
              Simulation assumptions · ₹{a.rate}/t-km · {a.speed} km/h
            </summary>
            <div className="form-grid">
              {input('departure', 'Departure (IST)')}
              {input('speed', 'Average km/h')}
              {input('rate', 'Rate (₹/t-km)')}
              {Object.entries(charges).map(([k, l]) => input(k, l + ' (₹)'))}
              {Object.entries(waits).map(([k, l]) => input(k, l + ' (h)'))}
              <label>
                Algorithm
                <select value={a.algorithm} onChange={(e) => update('algorithm', e.target.value)}>
                  <option>A*</option>
                  <option>Dijkstra</option>
                </select>
              </label>
            </div>
          </details>
        )}
        {(!demo || step === 5) && (
          <button disabled={!r || busy} className="btn primary" onClick={() => compute(false)}>
            Compute baseline
          </button>
        )}
        {busy && (
          <div className="calc-state" role="status" aria-live="polite">
            <span>{phase === 'validating' ? 'Checking inputs…' : 'Searching track graph…'}</span>
            <progress />
          </div>
        )}
        {error && (
          <div className="calc-error" role="alert">
            <span>{error}</span>
            <div className="actions">
              <button className="btn small" onClick={() => compute(attempt.current)}>
                Retry
              </button>
              <button className="btn small" onClick={() => reset(!first)}>
                Reset Simulation
              </button>
            </div>
          </div>
        )}
        {first && (
          <>
            <p className="baseline-line">
              {first.algorithm} · {first.km.toFixed(2)} km · {money(first.cost)} · {first.hours.toFixed(2)}{' '}
              h · {first.arrival}
            </p>
            {(!demo || step === 8) && !revised && (
              <div className="actions">
                <Link className="text-link" to={'/map?route=' + r.routeId + '&search=' + snapshot}>
                  View on Map
                </Link>
                <Link className="text-link" to={'/compare?search=' + snapshot}>
                  Compare baseline paths
                </Link>
                {!offline&&<Link className="btn primary" to={'/shipments?search='+snapshot}>Create shipment</Link>}
              </div>
            )}
            {(!demo || step === 8) && (
              <p>
                Freight {money(first.parts.freight)} plus {money(first.cost - first.parts.freight)} charges.
                Travel {(first.km / a.speed).toFixed(2)} h plus{' '}
                {(first.hours - first.km / a.speed).toFixed(2)} h handling and waits. Terminal gaps
                excluded.
              </p>
            )}
            {(!demo || step === 9) && (
              <div className="form-grid">
                <label>
                  Disruption
                  <select
                    value={kind}
                    onChange={(e) => {
                      change(Number(e.target.value))
                      pick('')
                      reset(false)
                    }}
                  >
                    {kinds.map((s, i) => (
                      <option key={s} value={i}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>
                {kind < 2 &&
                  (choices.length ? (
                    <label>
                      OSM {kind ? 'branch node' : 'segment start'}
                      <select
                        value={at}
                        onChange={(e) => {
                          pick(e.target.value)
                          reset(false)
                        }}
                      >
                        {choices.map((i) => {
                          const hint = stopLabel(
                            first.nodeIds[i],
                            first.line[i],
                            r?.track?.stops,
                            i,
                            first.nodeIds.length,
                          )
                          return (
                            <option key={i} value={i}>
                              {first.nodeIds[i]}
                              {hint ? ' · ' + hint : ''} ·{' '}
                              {first.line[i].map((v) => v.toFixed(3)).join(', ')}
                            </option>
                          )
                        })}
                      </select>
                    </label>
                  ) : (
                    <p className="calc-note">No junction nodes found on this path.</p>
                  ))}
                {(kind === 2 || kind === 3) && (
                  <strong>
                    Destination · {r?.destinationPort} ({r?.destinationCode})
                  </strong>
                )}
                {kind > 2 && (
                  <label>
                    {kind === 5 ? 'Extra ₹' : 'Added hours'}
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={amount}
                      onChange={(e) => {
                        penalty(e.target.value)
                        reset(false)
                      }}
                    />
                  </label>
                )}
              </div>
            )}
            {(!demo || step === 10) && (
              <div className="actions">
                <button className="btn primary" disabled={busy} onClick={() => compute(true)}>
                  Start Simulation
                </button>
                <button className="btn" disabled={busy} onClick={() => reset(false)}>
                  Reset Simulation
                </button>
              </div>
            )}
            {phase === 'no_path' && (!demo || step === 10) && (
              <p className="no-path-banner" role="status">
                No feasible alternative route is available for this disruption.
              </p>
            )}
            {revised && (
              <>
                <ImpactReport
                  first={first}
                  next={next}
                  a={a}
                  scenarioArgs={simArgs || a}
                  r={r}
                  event={kinds[kind]}
                  closed={closed}
                  amount={kind > 2 ? amount + (kind === 5 ? ' INR' : ' h') : ''}
                  date={date}
                  affected={affected}
                  full={!demo || step === 11}
                />
                {next && (!demo || step === 10) && (
                  <button className="btn" onClick={() => view(!solo)}>
                    {solo ? 'Compare Impact' : 'View Alternative'}
                  </button>
                )}
              </>
            )}
            {(!demo || step >= 6) && (
              <RailView
                simulation
                paths={solo && next ? [next] : revised ? (next ? [first, next] : [first]) : paths}
                impact={Boolean(revised && !solo)}
                affected={affectedCoords}
              />
            )}
          </>
        )}
      </fieldset>
    </Panel>
  )

  if (!demo) return simulation
  return (
    <main className="presentation stack">
      <div className="demo-topbar">
        <strong>RouteMindAI · Step {step + 1} / 12</strong>
        <div className="step-progress" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={12} aria-label="Demonstration progress">
          {steps.map((label, i) => (
            <span
              key={label}
              title={i + 1 + '. ' + label}
              className={'step-dot' + (i < step ? ' done' : i === step ? ' current' : '')}
            />
          ))}
        </div>
        <div className="actions">
          <button
            className="btn small"
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen?.()
            }
          >
            Fullscreen
          </button>
          <Link
            className="btn small"
            to="/"
            onClick={() => document.fullscreenElement && document.exitFullscreen()}
          >
            {step === 11 ? 'Return to dashboard' : 'Exit demonstration'}
          </Link>
        </div>
      </div>
      <h1>Indian freight railway</h1>
      <div className="actions demo-nav">
        <button disabled={!step || busy} className="btn" onClick={() => go(step - 1)}>
          Previous step
        </button>
        <button
          className="btn primary"
          disabled={
            busy ||
            !r ||
            step === 11 ||
            (step >= 5 && !first) ||
            (step === 10 && !['success', 'no_path'].includes(phase))
          }
          onClick={() => {
            view(false)
            go(step + 1)
          }}
        >
          Next step
        </button>
        <button
          disabled={busy}
          className="btn"
          onClick={() => {
            go(0)
            reset(true)
            edit({ ...preset(), priority: 'km', algorithm: 'A*' })
            select('')
            choose('INTKD6')
            change(0)
            penalty(6)
          }}
        >
          Restart demonstration
        </button>
      </div>
      {simulation}
    </main>
  )
}
