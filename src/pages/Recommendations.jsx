import Ranking from '../components/common/Ranking'
import { Link } from 'react-router-dom'
import { Sparkles } from 'lucide-react'
import { useApp } from '../context/useApp'
import { routeName, distance, duration, money } from '../utils/network'
import { analyze } from '../utils/riskEngine'
import { recommendations } from '../services/recommendations'
import { Badge, Empty, Heading, Panel, Resource } from '../components/common/UI'
import { Mode } from '../components/common/NetworkDetails'

export default function Recommendations() {
  const { ports, routes, scenario, history, impact } = useApp()
  const last = history[0],
    best = last?.results[0]
  const result = analyze(scenario, ports, routes)
  const options = result && recommendations(routes, result.affected)
  return (
    <>
      <Heading
        title="Route Recommendations"
        badge={<Badge tone="purple">Rule-based simulation</Badge>}
        subtitle="Review alternative gateways for a user-provided scenario. AI agents and live monitoring are pending."
      >
        <Link to="/risk" className="btn primary">
          Scenario simulator
        </Link>
      </Heading>
      {impact && (
        <Panel title="Disruption simulation">
          <div className="pad stack">
            <p>
              <strong>{impact.kind}</strong> · {impact.first.algorithm} · {impact.first.codes.join(' → ')} ·{' '}
              {impact.next
                ? 'Shortest feasible track after applying the scenario. Change ' +
                  (impact.next.km - impact.first.km >= 0 ? '+' : '') +
                  (impact.next.km - impact.first.km).toFixed(2) +
                  ' km · ' +
                  (impact.next.hours - impact.first.hours >= 0 ? '+' : '') +
                  (impact.next.hours - impact.first.hours).toFixed(2) +
                  ' h · ' +
                  money(impact.next.cost - impact.first.cost) +
                  (impact.next.arrival ? ' · ETA ' + impact.next.arrival : '')
                : 'No feasible alternative route is available for this disruption.'}{' '}
              Freight clearance remains unknown.
            </p>
          </div>
        </Panel>
      )}
      {best&&<Ranking entry={last}/>}
      {best && (
        <Panel title="Latest planning decision">
          <div className="stack pad">
            <strong>
              {last.a.pricing || last.a.timing ? 'Simulation' : 'API / computed'} · {best.codes.join(' → ')}{' '}
              · {best.algorithm}
            </strong>
            <p>
              Lowest {last.a.priority} score among {last.results.length} candidates for {last.a.tonnes} t.{' '}
              {last.a.pricing && 'Rate ₹' + last.a.rate + ' (' + last.a.model + '). '}
              {last.a.timing && 'Speed ' + last.a.speed + ' km/h.'} Confirm terminal access, schedules and
              freight permissions.
            </p>
            {['cost', 'hours'].map((k) => {
              const values = last.results.map((r) => r[k])
              if (!values.every(Number.isFinite)) return <p key={k}>Missing {k} data limits ranking.</p>
              const min = Math.min(...values),
                gap = Math.max(...values) - min
              return (
                <p key={k}>
                  Lowest {k} · path {values.indexOf(min) + 1} · potential saving versus highest{' '}
                  {k === 'cost' ? money(gap) : gap.toFixed(2) + ' h'}
                </p>
              )
            })}
                <div className="actions">
                  <Link className="text-link" to={'/compare?search=' + last.id}>
                    Inspect paths
                  </Link>
                  <Link
                    className="text-link"
                    to={
                      '/map?route=' +
                      best.ids[0] +
                      '&legs=' +
                      best.ids.join(',') +
                      '&search=' +
                      last.id
                    }
                  >
                    View on Map
                  </Link>
                </div>
          </div>
        </Panel>
      )}
      <Resource names={['ports', 'routes']}>
        {!result ? (
          <Panel>
            <Empty title={scenario ? 'Target no longer available' : 'No simulation yet'}>
              <p>Run a port or route scenario to evaluate other gateways.</p>
              <Link to="/risk" className="text-link">
                Create scenario →
              </Link>
            </Empty>
          </Panel>
        ) : (
          <div className="stack">
            <Panel
              title={scenario.category}
              icon={Sparkles}
              action={
                <Badge tone={result.tone}>
                  {result.level} · {result.score}/100
                </Badge>
              }
            >
              <div className="pad stack">
                <h3>
                  Affected {scenario.kind === 'Port' ? 'hub' : 'connection'} · {result.name}
                </h3>
                <p>
                  Severity {scenario.severity}/5 · {scenario.delay} hours of delay · {money(scenario.cost)}{' '}
                  additional cost
                </p>
                {!options.length && <p>No recorded routes are affected.</p>}
              </div>
            </Panel>
            {options.map(({ original, alternatives }) => (
              <Panel key={original.routeId} title={'Original route #' + original.routeId}>
                <div className="pad stack">
                  <h2>
                    {routeName(original)} <Mode route={original} />
                  </h2>
                  <p>
                    Distance · {distance(original)} / Time · {duration(original)} / Cost ·{' '}
                    {money(original.estimatedCostINR)}
                  </p>
                  {!alternatives.length && (
                    <p className="amber">
                      No unaffected active route from this source leads to another gateway.
                    </p>
                  )}
                  {alternatives.map((r) => (
                    <div key={r.routeId} className="record stack">
                      <h3>
                        Alternative gateway · {r.destinationPort} <Mode route={r} />
                      </h3>
                      <p>
                        Route #{r.routeId} starts at {r.sourcePort}, leads to a different gateway and is
                        marked active. It falls outside the selected disruption.
                      </p>
                      <p>
                        Distance · {distance(r)} / Time · {duration(r)} / Cost · {money(r.estimatedCostINR)}
                      </p>
                      <Link className="text-link" to={'/routes?id=' + r.routeId}>
                        Inspect alternative →
                      </Link>
                    </div>
                  ))}
                </div>
              </Panel>
            ))}
          </div>
        )}
      </Resource>
      <Panel className="mt-5" title="Operational limitations">
        <p className="pad">
          A different gateway changes the destination. Verify onward connections to the intended consignee,
          capacity, schedules, customs, service status and total cost before rerouting. Missing estimates
          preclude a reliable savings calculation.
        </p>
      </Panel>
    </>
  )
}
