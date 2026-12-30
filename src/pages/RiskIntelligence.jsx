import { severity, levels } from '../utils/severity'
import { refCode } from '../context/operations'
import Exercise from './Exercise'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Play, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { useApp } from '../context/useApp'
import { analyze, categories } from '../utils/riskEngine'
import { money, routeName } from '../utils/network'
import { Badge, Empty, Heading, Panel, Resource, Select } from '../components/common/UI'

const initial = { kind: 'Port', target: '', category: '', severity: '3', delay: '', cost: '' }

export default function RiskIntelligence() {
  const [level, filter] = useState('')
  const { ops, ports, routes, scenario, setScenario } = useApp()
  const [params, setParams] = useSearchParams()
  const routeId = params.get('route')
  const [draft, setDraft] = useState(
    routeId ? { ...initial, kind: 'Route', target: routeId } : scenario || initial,
  )
  const change = (patch) => setDraft((old) => ({ ...old, ...patch }))
  const choices =
    draft.kind === 'Port'
      ? ports.map((p) => ({ value: p.portCode, label: p.portName }))
      : routes.map((r) => ({ value: String(r.routeId), label: '#' + r.routeId + ' · ' + routeName(r) }))
  const result = analyze(scenario, ports, routes)
  function run(e) {
    e.preventDefault()
    if (!choices.some((o) => o.value === draft.target)) return
    setScenario({
      ...draft,
      severity: Number(draft.severity),
      delay: Number(draft.delay),
      cost: Number(draft.cost),
    })
    setParams({}, { replace: true })
  }
  function reset() {
    setDraft(initial)
    setParams({}, { replace: true })
    setScenario(null)
  }
  return (
    <>
      <Heading
        title="Risk Intelligence"
        badge={<Badge tone="amber">Simulation — User-provided scenario</Badge>}
        subtitle="Model the impact of a disruption. Weather and operational events are entered manually."
      />
      <Panel
        title="Shipment risk"
        action={<Select label="All severities" options={levels} value={level} onChange={filter} />}
      >
        <div className="pad stack">
          <small>Backend scores · High 70–100 · Medium 40–69 · Low below 40</small>
          {ops.jobs
            .filter((s) => !level || severity(s) === level)
            .map((s) => (
              <div key={s.id}>
                <Link className="text-link" to={'/track/' + s.id}>
                  {refCode(s)} · {severity(s)} · {s.riskScore ?? 'Not available'}
                </Link>
                <p>
                  Factors ·{' '}
                  {Array.isArray(s.riskFactors) && s.riskFactors.length
                    ? s.riskFactors.join(' · ')
                    : 'Not available'}
                </p>
                <p>Mitigation · {s.mitigation || 'Not available'}</p>
                {Array.isArray(s.riskHistory) &&
                  s.riskHistory.map((h) => (
                    <p key={h.timestamp}>
                      {h.timestamp} · {h.score} · {h.note}
                    </p>
                  ))}
                <Link className="btn small" to={'/command?shipment=' + s.id}>
                  Analyze shipment
                </Link>
              </div>
            ))}
          {!ops.jobs.some((s) => !level || severity(s) === level) && (
            <p>{ops.ready ? 'No matching shipments.' : 'Shipment risk unavailable.'}</p>
          )}
        </div>
      </Panel>
      <Resource names={['ports', 'routes']}>
        <Exercise />
        <div className="two-col">
          <Panel title="Scenario simulator" icon={SlidersHorizontal}>
            <form className="form-grid pad" onSubmit={run}>
              <label>
                Target type
                <select value={draft.kind} onChange={(e) => change({ kind: e.target.value, target: '' })}>
                  <option>Port</option>
                  <option>Route</option>
                </select>
              </label>
              <label>
                {draft.kind}
                <Select
                  label={'Select ' + draft.kind.toLowerCase()}
                  options={choices}
                  value={draft.target}
                  onChange={(target) => change({ target })}
                  required
                />
              </label>
              <label className="span-all">
                Disruption category
                <Select
                  label="Choose a disruption"
                  options={categories}
                  value={draft.category}
                  onChange={(category) => change({ category })}
                  required
                />
              </label>
              <label>
                Severity (1–5)
                <input
                  type="number"
                  required
                  min="1"
                  max="5"
                  step="1"
                  value={draft.severity}
                  onChange={(e) => change({ severity: e.target.value })}
                />
              </label>
              <label>
                Estimated delay (h)
                <input
                  type="number"
                  required
                  min="0"
                  step="0.1"
                  value={draft.delay}
                  onChange={(e) => change({ delay: e.target.value })}
                />
              </label>
              <label className="span-all">
                Additional cost (INR, optional)
                <input
                  type="number"
                  placeholder="0"
                  min="0"
                  step="0.01"
                  value={draft.cost}
                  onChange={(e) => change({ cost: e.target.value })}
                />
              </label>
              {!choices.length && <p className="span-all">No targets available for this selection.</p>}
              <div className="actions span-all">
                <button className="btn primary" disabled={!choices.length}>
                  <Play />
                  Run scenario
                </button>
                <button type="button" className="btn" onClick={reset}>
                  Reset
                </button>
              </div>
            </form>
          </Panel>
          <Panel title="Last simulation" icon={ShieldAlert}>
            {!result ? (
              <Empty title={scenario ? 'Target no longer available' : 'Run a scenario to see its impact'} />
            ) : (
              <div className="stack pad" aria-live="polite">
                <h2>{result.name}</h2>
                <p>
                  {scenario.category} · Severity {scenario.severity}/5 · {scenario.delay} h delay ·{' '}
                  {money(scenario.cost)} extra
                </p>
                <div className={'score ' + result.tone}>
                  <strong>{result.score}</strong> / 100 <Badge tone={result.tone}>{result.level}</Badge>
                </div>
                <h3>Affected routes · {result.affected.length}</h3>
                {result.affected.map((r) => (
                  <div className="actions" key={r.routeId}>
                    <Link className="text-link" to={'/routes?id=' + r.routeId}>
                      {routeName(r)}
                    </Link>
                    <Link
                      className="text-link"
                      to={
                        '/route-planner?from=' +
                        encodeURIComponent(r.sourceCode) +
                        '&to=' +
                        encodeURIComponent(r.destinationCode) +
                        '&mode=' +
                        encodeURIComponent(r.transportMode || '')
                      }
                    >
                      Calculate estimates
                    </Link>
                  </div>
                ))}
                {!result.affected.length && <p>No routes reference this hub.</p>}
                <Link className="btn" to="/recommendations">
                  View recommendations
                  <ArrowRight />
                </Link>
              </div>
            )}
          </Panel>
        </div>
      </Resource>
      <Panel title="How the score works" className="mt-5">
        <div className="pad stack">
          <p>
            Round the sum of 12 points per severity level, 0.5 per hour of delay (up to 25) and 1 per ₹10,000
            extra cost (up to 15). Blank cost adds zero. The maximum is 100.
          </p>
          <div className="actions">
            <Badge tone="green">Low 0–24</Badge>
            <Badge tone="amber">Moderate 25–49</Badge>
            <Badge tone="orange">High 50–74</Badge>
            <Badge tone="red">Critical 75–100</Badge>
          </div>
          <p>
            These illustrative weights apply equally to every category. A port scenario affects every incident
            route. A route scenario affects only that link. The score measures assumed impact. It does not
            estimate likelihood.
          </p>
        </div>
      </Panel>
    </>
  )
}
