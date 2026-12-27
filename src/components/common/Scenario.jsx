import { Link } from 'react-router-dom'
import { money } from '../../utils/network'
import { Badge } from './UI'

export default function Scenario({ entry, index = 0, showLinks = false }) {
  const p = entry?.results?.[index] || entry?.results?.[0]
  if (!entry || !p) return null
  const { a, time } = entry
  const simulated = !!(a.pricing || a.timing)
  const otherWaits =
    (Number(a.load) || 0) + (Number(a.unload) || 0) + (Number(a.stops) || 0) + (Number(a.transfer) || 0)
  const generated = time
    ? new Date(time).toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        dateStyle: 'medium',
        timeStyle: 'short',
      }) + ' IST'
    : null
  return (
    <div className="scenario">
      <div className="actions">
        <Badge tone={simulated ? 'amber' : 'cyan'}>
          {simulated ? 'Simulation · fictional assumptions' : 'API / computed'}
        </Badge>
        <Badge>{p.algorithm}</Badge>
        {a.tonnes != null && <Badge>{a.tonnes} t cargo</Badge>}
      </div>
      <p>
        <strong>{p.codes.join(' → ')}</strong> ·{' '}
        {p.km != null ? Number(p.km).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' km' : 'Distance unavailable'}{' '}
        · {money(p.cost)} · {p.hours == null ? 'Duration unavailable' : p.hours.toFixed(2) + ' h'} ·{' '}
        {p.arrival || 'Arrival unavailable'}
      </p>
      {a.pricing && (
        <p>
          Assumptions: ₹{a.rate} per {a.model === 'container' ? 'container × ' + a.count : 'tonne-km'} · freight{' '}
          {money(p.parts?.freight)} · fixed charges {money(p.parts ? p.cost - p.parts.freight : null)}
        </p>
      )}
      {a.timing && (
        <p>
          Speed: {a.speed} km/h · {a.terminal || 0} h handling · {otherWaits} h other waits · departure{' '}
          {a.departure ? a.departure.replace('T', ' ') + ' IST' : 'Not set'}
        </p>
      )}
      {generated && <small>Calculated {generated}</small>}
      {showLinks && (
        <div className="actions">
          <Link
            className="text-link"
            to={'/map?route=' + p.ids[0] + '&legs=' + p.ids.join(',') + '&search=' + entry.id}
          >
            View on Map
          </Link>
          <Link className="text-link" to={'/compare?search=' + entry.id}>
            Compare paths
          </Link>
        </div>
      )}
    </div>
  )
}