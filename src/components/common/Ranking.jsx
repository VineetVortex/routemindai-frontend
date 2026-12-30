import { useState } from 'react'
import { money } from '../../utils/network'
import { Panel } from './UI'
import { Reports } from './Reports'
import { rank } from '../../services/rank'
export default function Ranking({ entry }) {
  const [weights, set] = useState({ cost: 40, hours: 30, km: 20, risk: 10 }),
    [objective, choose] = useState('balanced')
  const options = {
    cost: 'Cheapest',
    hours: 'Fastest',
    km: 'Shortest distance',
    risk: 'Lowest risk',
    balanced: 'Balanced',
  }
  const rows = rank(entry.results, objective, weights)
  const best = rows[0]
  return (
    <Panel title="Rule-based route recommendation">
      <div className="stack pad">
        <p>
          Compare calculated paths for {entry.a.from} → {entry.a.to}. Risk uses the number of branching
          track nodes as a demonstration measure of junction exposure. Actual incident probabilities,
          capacity and schedules are unknown.
        </p>
        <select
          aria-label="Recommendation objective"
          value={objective}
          onChange={(e) => choose(e.target.value)}
        >
          {Object.entries(options).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        {objective === 'balanced' && (
          <>
            <p>
              Each criterion scales from its lowest to highest available value. Ties contribute equally.
              Lowest weighted sum wins. Use nonnegative percentages totalling 100.
            </p>
            <div className="form-grid">
              {Object.keys(weights).map((k) => (
                <label key={k}>
                  {k} %
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={weights[k]}
                    onChange={(e) => set({ ...weights, [k]: e.target.value })}
                  />
                </label>
              ))}
            </div>
          </>
        )}
        {!best ? (
          <p role="alert">Check weights and missing metrics. Only complete criteria can be ranked.</p>
        ) : (
          <>
            <strong>
              {rows.length === 1
                ? 'Only eligible path'
                : rows[1]?.score === best.score
                  ? 'Joint lowest score'
                  : 'Recommended'}{' '}
              · Path {best.index} · {options[objective]}
            </strong>
            {rows.map((r) => (
              <p key={r.index}>
                Path {r.index} · {r.km?.toFixed(2) ?? 'Unknown'} km · {money(r.cost)} ·{' '}
                {r.hours?.toFixed(2) ?? 'Unknown'} h · Junctions {r.risk ?? 'unknown'} · Score{' '}
                {r.score.toFixed(3)} · Difference from selection{' '}
                {Number.isFinite(r.cost) && Number.isFinite(best.cost)
                  ? money(r.cost - best.cost)
                  : 'unknown cost'}{' '}
                /{' '}
                {Number.isFinite(r.hours) && Number.isFinite(best.hours)
                  ? (r.hours - best.hours).toFixed(2) + ' h'
                  : 'unknown time'}
              </p>
            ))}
            <Reports
              title="Route comparison"
              source="Planner simulation / API estimates"
              rows={rows.map((r) => ({
                path: r.index,
                route: r.codes.join(' → '),
                objective,
                score: r.score,
                km: r.km,
                estimate: money(r.cost),
                hours: r.hours,
                junctions: r.risk,
                assumptions: JSON.stringify(entry.a),
                weights: objective === 'balanced' ? JSON.stringify(weights) : 'Single criterion',
              }))}
            />
          </>
        )}
      </div>
    </Panel>
  )
}
