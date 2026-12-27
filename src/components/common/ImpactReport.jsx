import { money } from '../../utils/network'
import { exportCSV } from '../../utils/exportCSV'

const normId = (id) => (id == null || id === '' ? null : String(id))
const fmt = (n) => (Number.isFinite(n) ? n.toFixed(2) : 'Unavailable')
const fmtInt = (n) => (Number.isFinite(n) ? n.toLocaleString('en-IN') : 'Unavailable')
const fmtKm = (n) => (Number.isFinite(n) ? n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' km' : 'Unavailable')

function countAffectedSegments(first, closed) {
  if (!Array.isArray(closed) || !closed.length || !Array.isArray(first?.nodeIds)) return 0
  const target = closed.map(normId)
  const nodes = first.nodeIds.map(normId)
  let count = 0
  for (let i = 0; i < nodes.length - 1; i++) {
    const u = nodes[i]
    const v = nodes[i + 1]
    if (target.length === 1) {
      if (u === target[0] || v === target[0]) count++
    } else if (target.length === 2) {
      const [a, b] = target
      if ((u === a && v === b) || (u === b && v === a)) count++
    }
  }
  return count
}

function getMetric(path, key, args) {
  if (!path) return null
  const speed = Number(args?.speed)
  switch (key) {
    case 'travel':
      return Number.isFinite(speed) && speed > 0 ? path.km / speed : null
    case 'waits':
      return Number.isFinite(speed) && speed > 0 ? path.hours - path.km / speed : null
    case 'freight':
      return path.parts?.freight ?? null
    case 'fixed':
      return path.parts?.freight != null ? path.cost - path.parts.freight : null
    case 'ms':
    case 'visited':
    case 'explored':
      return path.stats?.[key] ?? null
    default:
      return path[key] ?? null
  }
}

export default function ImpactReport({
  first,
  next,
  a,
  scenarioArgs,
  r,
  event,
  closed,
  amount,
  date,
  affected,
  full,
}) {
  const sim = scenarioArgs || a
  const isNoPath = !next
  const isSameTrack = Boolean(
    next &&
      first?.nodeIds?.length === next?.nodeIds?.length &&
      first.nodeIds.every((id, i) => String(id) === String(next.nodeIds[i])),
  )
  const segments = countAffectedSegments(first, closed)
  const deltaCost = next ? next.cost - first.cost : null
  const deltaHours = next ? next.hours - first.hours : null
  const deltaKm = next ? next.km - first.km : null

  const reason = isNoPath
    ? 'No feasible alternative route is available for this disruption.'
    : closed
      ? 'Use the shortest remaining mapped path. The blocked ' +
        (closed.length === 1 ? 'junction' : 'segment') +
        ' is absent from the recalculated result' +
        (deltaKm > 0.005 ? ' (+' + fmt(deltaKm) + ' km detour, +' + money(deltaCost) + ', +' + fmt(deltaHours) + ' h).' : '.')
      : isSameTrack || next.km === first.km
        ? 'The original route remains optimal because this uniform penalty applies equally to every feasible railway path, so no detour reduces total cost or travel time.'
        : 'The lowest remaining mapped distance wins.'

  const rows = [
    ['Distance (km)', 'km', fmt, true],
    ['Freight', 'freight', money, true],
    ['Fixed charges', 'fixed', money, true],
    ['Total cost', 'cost', money, true],
    ['Travel duration (h)', 'travel', fmt, true],
    ['Handling & waits (h)', 'waits', fmt, true],
    ['Total duration (h)', 'hours', fmt, true],
    ['Arrival (IST)', 'arrival', String, false],
    ['Execution time (ms)', 'ms', fmt, false],
    ['Nodes visited', 'visited', fmtInt, false],
    ['Edges explored', 'explored', fmtInt, false],
  ]

  const pct = (v, w) => (Number.isFinite(v) && Number.isFinite(w) && v > 0 ? ' (' + (((w - v) / v) * 100).toFixed(2) + '%)' : '')
  const vals = rows.map(([label, key, format, withPct]) => {
    const v = getMetric(first, key, a)
    const w = next ? getMetric(next, key, sim) : null
    const diff = !next
      ? '—'
      : key === 'arrival'
        ? (deltaHours >= 0 ? '+' : '') + fmt(deltaHours) + ' h'
        : Number.isFinite(v) && Number.isFinite(w)
          ? (w - v > 0 ? '+' : '') + format(w - v) + (withPct ? pct(v, w) : '')
          : '—'
    return {
      metric: label,
      original: v == null ? 'Unavailable' : format(v),
      recalculated: isNoPath ? 'Unavailable (no feasible route)' : w == null ? 'Unavailable' : format(w),
      difference: diff,
    }
  })

  const generated = date
    ? date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'medium',
      }) + ' IST'
    : 'Not recorded'
  const routeTitle = r.sourcePort + ' (' + r.sourceCode + ') → ' + r.destinationPort + ' (' + r.destinationCode + ')'
  const disruptionDetails =
    event +
    ' · ' +
    (closed ? (closed.length === 1 ? 'OSM node ' + closed[0] : 'OSM segment ' + closed.join(' ↔ ')) : amount || r.destinationCode)

  const anchors = r.track?.anchors || []
  const anchorGapText =
    anchors.length >= 2 && anchors.every((x) => Number.isFinite(x.dist))
      ? 'Origin gap ' + fmt(anchors[0].dist) + ' km · Dest gap ' + fmt(anchors[1].dist) + ' km'
      : 'Anchor gap metadata unavailable'
  const startCoord = first.line?.[0] ? first.line[0].map((v) => v.toFixed(3)).join(', ') : 'N/A'
  const endCoord = first.line?.at(-1) ? first.line.at(-1).map((v) => v.toFixed(3)).join(', ') : 'N/A'
  const baseWaits = +a.load + +a.unload + +a.stops + +a.transfer
  const simWaits = +sim.load + +sim.unload + +sim.stops + +sim.transfer
  const waitDelta = simWaits - baseWaits
  const extraDelta = Number(sim.extra) - Number(a.extra)
  const fixedBase = first.parts?.freight != null ? first.cost - first.parts.freight : null
  const totalNodes = (next || first).stats?.totalNodes
  const totalEdges = (next || first).stats?.totalEdges
  const visitedCount = (next || first).stats?.visited
  const exploredCount = (next || first).stats?.explored

  const csvRows = vals.map((row) => ({
    project: 'RouteMindAI',
    route: routeTitle,
    mode: r.transportMode || 'RAIL',
    algorithm: first.algorithm,
    tonnes: a.tonnes,
    generated,
    dataQuality: 'OSM computed geometry · freight access unverified · terminal gaps excluded · fictional simulation rates',
    baselineSummary: fmtKm(first.km) + ' | ' + money(first.cost) + ' | ' + fmt(first.hours) + ' h | ' + first.arrival,
    event: disruptionDetails,
    affectedSegments: event === 'Terminal closure' ? 'Terminal closed' : segments,
    scenarioExtraINR: sim.extra,
    scenarioStopsH: sim.stops,
    departureIST: String(sim.departure).replace('T', ' ') + ' IST',
    ...row,
    recommendation: reason,
  }))

  return (
    <section className="impact-report">
      {full && (
        <div className="impact-header">
          <strong>RouteMindAI · Disruption Impact Report</strong>
          <small>Generated {generated}</small>
        </div>
      )}
      <p className="impact-meta">
        <b>{routeTitle}</b> · {disruptionDetails} ·{' '}
        {event === 'Terminal closure' ? 'Destination terminal closed' : segments + ' affected baseline segments'} ·{' '}
        {a.tonnes} t {r.transportMode || 'RAIL'} · {first.algorithm}
      </p>
      <p className={'impact-reco' + (isNoPath ? ' no-path' : '')}>
        {reason}
        {isNoPath && full && ' Consider alternate transport modes, transshipment hubs, or rescheduling until the disruption clears.'}
      </p>
      {next && (
        <div className="impact-kpis">
          <span>
            Distance Δ <b>{(deltaKm >= 0 ? '+' : '') + fmt(deltaKm)} km</b>
          </span>
          <span>
            Additional cost <b>{money(deltaCost)}</b>
            {pct(first.cost, next.cost)}
          </span>
          <span>
            Additional delay <b>{(deltaHours >= 0 ? '+' : '') + fmt(deltaHours)} h</b>
            {pct(first.hours, next.hours)}
          </span>
        </div>
      )}
      {full && (
        <div className="impact-baseline-summary">
          <strong>Baseline:</strong> {fmtKm(first.km)} · {money(first.cost)} · {fmt(first.hours)} h · ETA {first.arrival}
        </div>
      )}
      <div className="impact-scroll">
        <table>
          <thead>
            <tr>
              <th>Metric</th>
              <th>Original</th>
              <th>Recalculated</th>
              <th>Difference</th>
            </tr>
          </thead>
          <tbody>
            {vals.map((row) => (
              <tr key={row.metric}>
                <td>{row.metric}</td>
                <td>{row.original}</td>
                <td className={isNoPath ? 'impact-unavail' : ''}>{row.recalculated}</td>
                <td>{row.difference}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {full && (
        <div className="impact-details">
          <div>
            <strong>Geometry summary:</strong> {first.nodeIds.length.toLocaleString('en-IN')} baseline nodes
            {next ? ' → ' + next.nodeIds.length.toLocaleString('en-IN') + ' recalculated nodes' : ''} · {anchorGapText} ·
            Endpoints ({startCoord}) → ({endCoord}) · Computed OSM tracks
          </div>
          <div>
            <strong>Algorithm stats:</strong> {first.algorithm} · {fmt((next || first).stats?.ms)} ms ·{' '}
            {fmtInt(visitedCount)} / {fmtInt(totalNodes)} graph nodes visited · {fmtInt(exploredCount)} /{' '}
            {fmtInt(totalEdges)} directed edges explored
          </div>
          <div>
            <strong>Assumptions used:</strong> {sim.tonnes} t · ₹{sim.rate}/t-km · {sim.speed} km/h · departure{' '}
            {String(sim.departure).replace('T', ' ')} IST · handling {sim.terminal} h · other waits {simWaits} h
            {waitDelta > 0 ? ' (+' + waitDelta + ' h penalty)' : ''} · fixed charges{' '}
            {fixedBase != null ? money(fixedBase) : 'Unavailable'}
            {extraDelta > 0 ? ' (+' + money(extraDelta) + ' penalty)' : ''}
          </div>
          <div className="impact-quality">
            <strong>Data quality:</strong> OSM computed geometry · freight access unverified · terminal gaps excluded · fictional simulation rates
          </div>
        </div>
      )}
      {affected && <small className="impact-affected">{affected}</small>}
      <div className="actions">
        <button className="btn small" onClick={() => exportCSV('simulation', csvRows)}>
          Export CSV
        </button>
        <button className="btn small" onClick={() => window.print()}>
          Print / Save PDF
        </button>
      </div>
    </section>
  )
}
