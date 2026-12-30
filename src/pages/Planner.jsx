import RailView from '../components/map/RailView'
import { preset } from '../utils/estimate'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Waypoints, Download, ArrowRight } from 'lucide-react'
import { useApp } from '../context/useApp'
import { Heading, Panel, Badge, Details, Select, Resource } from '../components/common/UI'
import { unique, money } from '../utils/network'
import { charges, waits } from '../utils/estimate'
import { km } from '../utils/distance'
import { method } from '../utils/geometry'
import { exportCSV } from '../utils/exportCSV'

const objectives = {
  km: 'Shortest distance',
  cost: 'Lowest cost',
  hours: 'Fastest delivery',
  balanced: 'Balanced',
}
const defaults = {
  algorithm: 'Auto',
  priority: 'km',
  category: 'General',
  type: 'Loose cargo',
  km: 1,
  cost: 1,
  hours: 1,
  model: 'tonne',
}
export default function Planner() {
  const [params] = useSearchParams()
  const searchKey = params.toString()
  return <PlannerInner key={searchKey} params={params} />
}

function PlannerInner({ params }) {
  const { ports, routes, history, setHistory } = useApp()
  const previous = history.find((h) => h.id === params.get('search'))
  const [a, set] = useState(
    () =>
      previous?.a || {
        ...defaults,
        from: params.get('from') || '',
        to: params.get('to') || '',
        mode: params.get('mode') || '',
      },
  )
  const [result, show] = useState(previous)
  const [error, warn] = useState('')
  const [busy, wait] = useState(false)
  const output = useRef(null)
  const worker = useRef()
  const timer = useRef()
  const activeJob = useRef(0)
  useEffect(
    () => () => {
      activeJob.current++
      worker.current?.terminate()
      clearTimeout(timer.current)
    },
    [],
  )
  const names = Object.fromEntries(ports.map((p) => [p.portCode, p.portName]))
  const choices = ports.map((p) => ({ label: p.portName + ' · ' + p.portCode, value: p.portCode }))
  function update(next) {
    activeJob.current++
    worker.current?.terminate()
    clearTimeout(timer.current)
    set(next)
    show(null)
    warn('')
    wait(false)
  }
  const field = (k, title, options, extra = {}) => (
    <label key={k}>
      {title}
      {Array.isArray(options) ? (
        <Select
          label={'Select ' + title}
          value={a[k] || ''}
          options={options}
          onChange={(v) =>
            update({
              ...a,
              [k]: v,
              ...(k === 'type' && v === 'Loose cargo' ? { model: 'tonne', count: '' } : {}),
            })
          }
          required
          {...extra}
        />
      ) : (
        <input
          type={options || 'number'}
          min={options ? undefined : 0}
          step={options ? undefined : 'any'}
          required
          value={a[k] ?? ''}
          onChange={(e) => update({ ...a, [k]: e.target.value })}
          {...extra}
        />
      )}
    </label>
  )
  const toggle = (k, title) => (
    <label className="check">
      <input type="checkbox" checked={!!a[k]} onChange={(e) => update({ ...a, [k]: e.target.checked })} />
      {title}
    </label>
  )
  function run(e) {
    e.preventDefault()
    worker.current?.terminate()
    clearTimeout(timer.current)
    const jobId = ++activeJob.current
    wait(true)
    warn('')
    show(null)
    const w = new Worker(new URL('../algorithms/worker.js', import.meta.url), { type: 'module' })
    worker.current = w
    timer.current = setTimeout(() => {
      if (activeJob.current !== jobId) return
      wait(false)
      w.terminate()
      warn('Route search timed out. Please retry.')
    }, 45000)
    w.onerror = () => {
      if (activeJob.current !== jobId) return
      clearTimeout(timer.current)
      wait(false)
      warn('Search worker unavailable. Please retry.')
      w.terminate()
    }
    w.onmessage = ({ data }) => {
      if (activeJob.current !== jobId) return
      clearTimeout(timer.current)
      wait(false)
      w.terminate()
      if (data.error) return warn(data.error)
      const entry = { id: crypto.randomUUID(), a: { ...a }, results: data.results, time: new Date() }
      show(entry)
      requestAnimationFrame(() => output.current?.scrollIntoView({ block: 'start' }))
      setHistory((old) => [entry, ...old].slice(0, 8))
    }
    w.postMessage([ports, routes, { ...a }])
  }
  const container = a.type !== 'Loose cargo'
  return (
    <>
      <Heading
        title="Route Planner"
        subtitle="Explore active directional links. Confirm terminal access and freight permissions before dispatch."
      >
        <Link className="btn" to="/compare">
          Compare Routes
        </Link>
      </Heading>
      <Resource names={['ports', 'routes']}>
        <div className="planner">
          <Panel title="Shipment details" icon={Waypoints}>
            <form className="pad stack" onSubmit={run}>
              <div className="form-grid">
                {field('from', 'Source port', choices)}
                {field('to', 'Destination port', choices)}
                {field('mode', 'Transport mode', unique(routes.map((r) => r.transportMode)), {
                  label: 'All modes',
                  required: false,
                })}
                {field('category', 'Cargo category', [
                  'General',
                  'Bulk',
                  'Refrigerated',
                  'Hazardous',
                  'Other',
                ])}
                {field('tonnes', 'Weight (tonnes)', null, { min: 0.001 })}
                {field('type', 'Container type', ['Loose cargo', '20-foot', '40-foot'])}
                {container && field('count', 'Containers', null, { min: 1, step: 1 })}
                {field('departure', 'Departure (IST)', 'datetime-local', { required: !!a.timing })}
                {field(
                  'priority',
                  'Priority',
                  Object.entries(objectives).map(([value, label]) => ({ value, label })),
                )}
                {field('algorithm', 'Algorithm', ['Auto', 'Dijkstra', 'A*'])}
              </div>
              {a.priority === 'balanced' && (
                <>
                  <p>
                    Each leg metric is divided by its maximum across eligible links, then weighted by its
                    share of your preferences. Lower totals rank first.
                  </p>
                  <div className="form-grid">
                    {['km', 'cost', 'hours'].map((k) => field(k, k + ' weight'))}
                  </div>
                </>
              )}
              <p>
                Simulation inputs apply once per leg, across all selected modes. Enter zero only for charges
                or waits you wish to exclude. Without overrides the planner uses available API estimates.
              </p>
              <Badge tone="amber">
                {a.pricing || a.timing
                  ? 'Hypothetical simulation'
                  : 'API estimates · verification unavailable'}
              </Badge>
              <button className="btn" type="button" onClick={() => update({ ...a, ...preset() })}>
                Apply fictional 20 t preset
              </button>
              {toggle('pricing', 'Simulate transportation cost')}
              {a.pricing && (
                <div className="form-grid">
                  {field('model', 'Pricing model', [
                    { value: 'tonne', label: 'Tonne-km' },
                    ...(container ? [{ value: 'container', label: 'Per container' }] : []),
                  ])}
                  {field('rate', a.model === 'container' ? '₹ per container' : '₹ per tonne-km')}
                  {Object.entries(charges).map(([k, t]) => field(k, t + ' (₹)'))}
                </div>
              )}
              {toggle('timing', 'Simulate travel time')}
              {a.timing && (
                <div className="form-grid">
                  {field('speed', 'Speed (km/h)', null, { min: 0.01 })}
                  {Object.entries(waits).map(([k, t]) => field(k, t + ' (h)'))}
                </div>
              )}
              <div className="actions">
                <button className="btn primary" disabled={busy}>
                  {busy ? 'Searching…' : 'Find Optimal Route'}
                  <ArrowRight />
                </button>
                <button type="button" className="btn" onClick={() => update(defaults)}>
                  Reset Filters
                </button>
              </div>
              {error && (
                <p role="alert" className="red">
                  {error}
                </p>
              )}
            </form>
          </Panel>
          <div ref={output} className="stack" aria-live="polite">
            {!result ? (
              <Panel title="Network coverage">
                <div className="stack pad">
                  <p>
                    {routes.filter((r) => r.isActive).length} active links in the current database. Select a
                    connection to fill the endpoints.
                  </p>
                  {routes
                    .filter((r) => r.isActive)
                    .map((r) => (
                      <button
                        key={r.routeId}
                        className="record text-left"
                        onClick={() =>
                          update({ ...a, from: r.sourceCode, to: r.destinationCode, mode: r.transportMode })
                        }
                      >
                        {r.sourcePort} → {r.destinationPort}
                        <Badge>{r.transportMode}</Badge>
                      </button>
                    ))}
                  <p>
                    Computed OSM distances exclude terminal gaps. Straight-line estimates are approximate.
                    Neither confirms rail service.
                  </p>
                </div>
              </Panel>
            ) : (
              <>
                <p>
                  {result.results.length === 1
                    ? 'One eligible path found. No alternative to rank.'
                    : 'Ranked candidate paths for these endpoints.'}
                </p>
                <RailView paths={result.results} simulation={a.pricing || a.timing} />
                {result.results.map((r, i) => (
                  <Panel
                    key={i}
                    title={'Path ' + (i + 1) + ' · ' + r.codes.join(' → ')}
                    action={<Badge>{r.algorithm}</Badge>}
                  >
                    <div className="stack pad">
                      <h3>
                        {names[a.from]} → {names[a.to]}
                      </h3>
                      {a.pricing || a.timing ? <Badge tone="amber">User simulation · per leg</Badge> : null}
                      {result.results.length > 1 && i === 0 && r.score < result.results[1].score && (
                        <Badge tone="green">Recommended · {objectives[a.priority]}</Badge>
                      )}
                      <div className="actions">
                        {[
                          ['km', 'Shortest distance'],
                          ['cost', 'Lowest cost'],
                          ['hours', 'Fastest'],
                        ].map(
                          ([key, label]) =>
                            result.results.length > 1 &&
                            result.results.every(
                              (other) =>
                                Number.isFinite(other[key]) && (other === r || other[key] > r[key]),
                            ) && <Badge key={key}>{label}</Badge>,
                        )}
                      </div>
                      <Details
                        entries={[
                          ['Mode', r.mode],
                          ...(r.stats
                            ? [
                                [
                                  r.algorithm + ' search',
                                  r.stats.ms.toFixed(1) +
                                    ' ms · ' +
                                    r.stats.visited +
                                    ' visited · ' +
                                    r.stats.explored +
                                    ' edges',
                                ],
                                ['Track branching nodes', r.junctions.length],
                              ]
                            : []),
                          ...(a.timing && r.hours != null
                            ? [
                                ['Travel', (r.km / a.speed).toFixed(2) + ' h'],
                                ['Handling & waits', (r.hours - r.km / a.speed).toFixed(2) + ' h'],
                              ]
                            : []),
                          ...(r.parts ? [['Additional charges', money(r.cost - r.parts.freight)]] : []),
                          ['Distance', km(r.km)],
                          [
                            'Data quality',
                            r.ids
                              .map(
                                (id) =>
                                  routes.find((item) => item.routeId === id)?.quality ||
                                  'Record unavailable',
                              )
                              .join(' / '),
                          ],
                          ['Method', r.sources.map((s) => method[s]).join(' / ')],
                          [
                            'Time',
                            r.hours == null
                              ? 'Unavailable'
                              : r.hours.toFixed(2) + ' h · ' + (r.hours / 24).toFixed(2) + ' days',
                          ],
                          ['Estimated arrival', r.arrival || 'Unavailable'],
                          ['Cost', money(r.cost)],
                          ...Object.entries(r.parts || {}).map(([k, v]) => [
                            charges[k] || 'Freight',
                            money(v),
                          ]),
                          ['Per km', money(r.cost != null && r.km ? r.cost / r.km : null)],
                          ['Per tonne', money(r.cost != null ? r.cost / a.tonnes : null)],
                          ...(container
                            ? [['Per container', money(r.cost != null ? r.cost / a.count : null)]]
                            : []),
                          [
                            'Score · ' + objectives[a.priority],
                            r.score.toFixed(a.priority === 'balanced' ? 3 : 2),
                          ],
                          ['Intermediate hubs', r.codes.slice(1, -1).join(', ') || 'None'],
                          ['Scheduled stops', 'Unavailable'],
                        ]}
                      />
                      <p>
                        Estimates exclude unknown terminal gaps. Arrival is indicative. Verify the service
                        and cargo restrictions.
                      </p>
                      <Link className="btn" to={"/command?route="+r.ids.join(",")}>Analyze Risk with AI</Link>
                      {r.ids.length===1&&<Link className="btn primary" to={'/shipments?search='+result.id+'&path='+i}>Create shipment</Link>}
                      {!i && (
                        <div className="actions">
                          <Link
                            className="btn"
                            to={
                              '/map?route=' +
                              r.ids[0] +
                              '&legs=' +
                              r.ids.join(',') +
                              '&search=' +
                              result.id
                            }
                          >
                            View on Map
                          </Link>
                          {r.ids.length === 1 && r.sources[0] === 'RAIL_NETWORK' && (
                            <Link className="btn" to={'/risk?route=' + r.ids[0]}>
                              Simulate disruption
                            </Link>
                          )}
                        </div>
                      )}
                    </div>
                  </Panel>
                ))}
                <div className="actions">
                  <Link className="btn" to="/recommendations">Rank latest paths</Link>
                  <Link className="btn" to={'/compare?search=' + result.id}>
                    Compare results
                  </Link>
                  <button
                    className="btn"
                    onClick={() =>
                      exportCSV(
                        'planning',
                        result.results.map((r) => ({
                          ...a,
                          ...r,
                          line: undefined,
                          nodeIds: undefined,
                          trace: undefined,
                          junctions: undefined,
                          stats: JSON.stringify(r.stats),
                          basis: a.pricing || a.timing ? 'SIMULATION' : 'API / computed',
                          sources: r.sources.join(' / '),
                          parts: JSON.stringify(r.parts),
                        })),
                      )
                    }
                  >
                    <Download />
                    Export Results
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </Resource>
    </>
  )
}
