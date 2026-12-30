import { Link } from 'react-router-dom'
import { useApp } from '../../context/useApp'
import { stamp } from '../../context/operations'
import { Panel } from './UI'
export default function ActivityFeed() {
  const { ops, ai } = useApp()
  const recent = ops.notices
    .filter((n) => Number.isFinite(Date.parse(n.date)))
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
    .slice(0, 4)
  return (
    <div className="agent-grid">
      <Panel title="Recent activity" action={<small>{ops.demo ? 'PostgreSQL demo' : 'Operations'}</small>}>
        <div className="pad stack">
          {recent.map((n) => (
            <Link className="run-line" key={n.id} to={n.to}>
              <span>{n.text}</span>
              <small>{stamp(n.date)}</small>
            </Link>
          ))}
          {!recent.length && (
            <p>{ops.error || (!ops.ready ? 'Loading activity…' : 'No recorded activity.')}</p>
          )}
          {ops.profile.role !== 'CUSTOMER' && (
            <small>Warehouse utilization unavailable without capacity data.</small>
          )}
        </div>
      </Panel>
      <Panel
        title="AI activity"
        action={
          <Link className="text-link" to="/command">
            Open center
          </Link>
        }
      >
        <div className="pad stack">
          <small>Current session</small>
          {ai.runs?.length ? (
            ai.runs.map((r, i) => (
              <Link className="run-line" key={i} to="/command">
                <span>
                  {r.mode} · {r.status} · {r.ms} ms
                  <br />
                  {r.model}
                </span>
                <small>{stamp(r.time)}</small>
              </Link>
            ))
          ) : (
            <p>Run an analysis to see execution history here.</p>
          )}
        </div>
      </Panel>
    </div>
  )
}
