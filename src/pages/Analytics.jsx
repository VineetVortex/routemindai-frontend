import Operations from '../components/charts/Operations'
import Scenario from '../components/common/Scenario'
import { Download } from 'lucide-react'
import { useApp } from '../context/useApp'
import { connected, distribution, mapped, label, modeName } from '../utils/network'
import { exportCSV } from '../utils/exportCSV'
import { Heading, Panel, Resource } from '../components/common/UI'
import { Distribution } from '../components/charts/Distribution'

export default function Analytics() {
  const { ports, routes, requests, history } = useApp()
  const groups = [
    ['Hubs by state', ['ports'], distribution(ports, p => p.state), 'Hubs', true],
    ['Terminal types', ['ports'], distribution(ports, p => label(p.portType)), 'Hubs'],
    ['Transport modes', ['routes'], distribution(routes, modeName), 'Routes'],
    ['Route activity flags', ['routes'], distribution(routes, r => r.isActive ? 'Active' : 'Inactive'), 'Routes'],
    ['Routes per hub', ['ports', 'routes'], ports.map(p => ({ name: p.portCode, value: connected(routes, p.portCode).length })), 'Routes', true],
    ['Location completeness', ['ports'], distribution(ports, p => mapped(p) ? 'Mapped' : 'Pending'), 'Hubs'],
    ['Hub connectivity', ['ports', 'routes'], distribution(ports, p => connected(routes, p.portCode).length ? 'Connected' : 'Unconnected'), 'Hubs'],
  ]
  const records = groups.flatMap(([metric, names, data]) => names.every(n => requests[n].data) ? data.map(row => ({ metric, ...row })) : [])
  return <>
    <Heading title="Analytics" subtitle="Current network records. Connectivity includes all recorded routes, regardless of active status.">
      <button className="btn primary" disabled={!records.length} onClick={() => exportCSV('analytics', records)}><Download />Export CSV</button>
    </Heading>
    <Operations charts/>
    {history[0] && (
      <Panel title="Latest planning scenario (separate from stored DB counts)">
        <div className="pad">
          <Scenario entry={history[0]} showLinks />
        </div>
      </Panel>
    )}
    <div className="two-col">
      {groups.map(([title, names, data, unit, bars]) => <Panel title={title} key={title}>
        <Resource names={names}><div className="chart"><Distribution {...{ data, unit, bars }} /></div></Resource>
      </Panel>)}
    </div>
  </>
}
