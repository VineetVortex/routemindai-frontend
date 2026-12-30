import Scenario from '../components/common/Scenario'
import RailView from '../components/map/RailView'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts'
import { useApp } from '../context/useApp'
import { Heading, Panel, Resource, DataTable } from '../components/common/UI'
import { money, routeName } from '../utils/network'
import { method } from '../utils/geometry'
import { km } from '../utils/distance'
import { exportCSV } from '../utils/exportCSV'
import { charges } from '../utils/estimate'
export default function Compare() {
  const { routes, history } = useApp()
  const [params] = useSearchParams()
  const [ids, set] = useState((params.get('ids') || '').split(',').filter(Boolean))
  const entry = history.find((h) => h.id === params.get('search'))
  const rows = entry
    ? entry.results.map((r, i) => ({
        ...r,
        name: r.codes.join(' → '),
        id: i + 1,
        from: r.codes[0],
        to: r.codes.at(-1),
        basis: r.sources.map((s) => method[s]).join(', '),
      }))
    : routes
        .filter((r) => ids.includes(String(r.routeId)))
        .map((r) => ({
          id: r.routeId,
          name: routeName(r),
          from: r.sourceCode,
          to: r.destinationCode,
          basis:r.distanceKm==null?'Not available':method[r.distanceSource],
          mode: r.transportMode,
          km: r.distanceKm,
          hours: r.estimatedHours,
          cost: r.estimatedCostINR,
          changes: null,
          active: r.isActive,
        }))
  const same =
    rows.length >= 2 &&
    rows.every((r) => r.from === rows[0].from && r.to === rows[0].to && r.active !== false) &&
    new Set(rows.map((r) => r.basis.includes('Straight-line'))).size === 1
  const metrics = { km: 'Distance (km)', cost: 'Cost (₹)', hours: 'Duration (h)', changes: 'Mode changes' }
  const valid = (k) => same && rows.every((r) => Number.isFinite(r[k]))
  const values = (k) => rows.map((r) => r[k])
  const format = (k, n) =>
    n==null?'Not available':k === 'cost'
      ? money(n)
      : k === 'km'
        ? km(n)
        : n == null
          ? 'Unavailable'
          : k === 'hours'
            ? n.toFixed(2) + ' h'
            : n
  const series = rows.map((r) => ({ ...r, ...r.parts, pathId: '#' + r.id }))
  const parts = ['freight', ...Object.keys(charges)]
  return (
    <>
      <Heading
        title="Route Comparison"
        subtitle="Select records for side-by-side inspection. Only matching active endpoints and comparable measures qualify for ranking."
      >
        <button className="btn" onClick={() => window.print()}>
          Print report
        </button>
        <Link to="/route-planner" className="btn">
          Route Planner
        </Link>
        {entry?.results?.[0] && (
          <Link
            to={
              '/map?route=' +
              entry.results[0].ids[0] +
              '&legs=' +
              entry.results[0].ids.join(',') +
              '&search=' +
              entry.id
            }
            className="btn"
          >
            View on Map
          </Link>
        )}
        <button
          className="btn primary"
          disabled={!rows.length}
          onClick={() =>
            exportCSV(
              'comparison',
              rows.map((r) => ({
                ...r,
                line: undefined,
                nodeIds: undefined,
                trace: undefined,
                junctions: undefined,
                stats: JSON.stringify(r.stats),
                assumptions: JSON.stringify(entry?.a),
                simulation: entry?.a.pricing || entry?.a.timing ? 'SIMULATION' : 'No',
                parts: JSON.stringify(r.parts),
                stops: 'Unavailable',
              })),
            )
          }
        >
          Export CSV
        </button>
      </Heading>
      {entry && (
        <Panel title="Active planning scenario">
          <div className="pad">
            <Scenario entry={entry} />
          </div>
        </Panel>
      )}
      <Resource names={['routes']}>
        <div className="stack">
          {entry ? (
            <p>
              Search snapshot ·{' '}
              {entry.a.pricing || entry.a.timing ? 'User simulation' : 'Recorded estimates'} ·{' '}
              <Link className="text-link" to="/compare">
                Select API records
              </Link>
            </p>
          ) : (
            <Panel>
              <div className="stack pad">
                {params.has('search') && <p>Search expired. Run the planner again.</p>}
                {!routes.length && <p>No routes recorded.</p>}
                {routes.map((r) => (
                  <label className="check" key={r.routeId}>
                    <input
                      type="checkbox"
                      checked={ids.includes(String(r.routeId))}
                      onChange={(e) =>
                        set(
                          e.target.checked
                            ? [...ids, String(r.routeId)]
                            : ids.filter((id) => id !== String(r.routeId)),
                        )
                      }
                    />
                    #{r.routeId} · {routeName(r)} · {r.transportMode}
                    {!r.isActive && ' · Inactive'}
                  </label>
                ))}
              </div>
            </Panel>
          )}
          {entry && <RailView paths={entry.results} simulation={entry.a.pricing || entry.a.timing} />}
          {!same && (
            <p>
              {rows.length < 2
                ? 'Two comparable paths are needed to rank alternatives.'
                : 'Different gateways, inactive links or mixed straight-line estimates. Rankings and savings are disabled.'}
            </p>
          )}
          {rows.length > 0 && (
            <>
              <Panel>
                {entry && (
                  <p className="pad">
                    Path order matches the map. Track interchanges and scheduled stops are unverified.
                    Percentages are relative to each metric’s minimum.
                  </p>
                )}
                <DataTable
                  rows={rows}
                  rowKey="id"
                  columns={[
                    { header: 'Path', render: (r) => '#' + r.id + ' · ' + r.name },
                    { header: 'Mode', sort: (r) => r.mode },
                    { header: 'Basis', sort: (r) => r.basis },
                    ...Object.entries(metrics).map(([k, header]) => ({
                      header,
                      render: (r) => (
                        <span className={valid(k) && r[k] === Math.min(...values(k)) ? 'green' : ''}>
                          {format(k, r[k])}
                          {valid(k) && Math.min(...values(k)) > 0
                            ? ' (+' + ((r[k] / Math.min(...values(k)) - 1) * 100).toFixed(1) + '%)'
                            : ''}
                        </span>
                      ),
                    })),
                    { header: 'Scheduled stops / interchanges', render: () => 'Unavailable' },
                  ]}
                />
              </Panel>
              <div className="two-col">
                {['km', 'cost', 'hours', 'parts'].map((k) => {
                  const available = rows.some((r) => r[k] != null)
                  const diff = valid(k) ? Math.max(...values(k)) - Math.min(...values(k)) : null
                  return (
                    <Panel key={k} title={metrics[k] || 'Cost breakdown (₹)'}>
                      <div className="pad stack">
                        {available ? (
                          <BarChart responsive width="100%" height={190} data={series}>
                            <XAxis dataKey="pathId" />
                            <YAxis width={80} />
                            <Tooltip
                              contentStyle={{ background: 'var(--panel)', borderColor: 'var(--border)' }}
                              cursor={{ fill: 'var(--hover)' }}
                            />
                            {(k === 'parts' ? parts : [k]).map((key, i) => (
                              <Bar
                                key={key}
                                stackId="a"
                                dataKey={key}
                                name={charges[key] || metrics[key] || 'Freight'}
                                fill={['#ff8a32', '#c58a57', '#dedede', '#a3a3a3', '#f8ae49', '#de6d54'][i]}
                              />
                            ))}
                          </BarChart>
                        ) : (
                          <p>Unavailable for these paths.</p>
                        )}
                        {diff != null && (
                          <p>
                            {k === 'cost'
                              ? 'Potential cost difference'
                              : k === 'hours'
                                ? 'Potential time difference'
                                : 'Largest to smallest difference'}{' '}
                            · {format(k, diff)}
                          </p>
                        )}
                      </div>
                    </Panel>
                  )
                })}
              </div>
            </>
          )}
        </div>
      </Resource>
    </>
  )
}
