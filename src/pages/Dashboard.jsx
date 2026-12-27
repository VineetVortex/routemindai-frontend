import { Link } from 'react-router-dom'
import {
  Activity, ArrowRight, ChevronRight, CircleAlert, Clock3, Database, Download, MapPin,
  PieChart, Route, Server, TrainFront, Warehouse,
} from 'lucide-react'
import { useApp } from '../context/useApp'
import { distribution, healthy, label, mapped, modeName, timestamp, unique } from '../utils/network'
import { exportCSV } from '../utils/exportCSV'
import { Badge, DataTable, Heading, Panel, Resource } from '../components/common/UI'
import { Active, Mode } from '../components/common/NetworkDetails'
import LogisticsMap from '../components/map/LogisticsMap'
import { Distribution } from '../components/charts/Distribution'

function Stat({ icon: Icon, name, value, hint, tone, to, loading }) {
  return <Link to={to} className="stat panel">
    <div className={'stat-icon ' + tone}><Icon size={20} /></div>
    <span>{name}</span>
    <div className="stat-bottom">
      <strong className={typeof value === 'string' ? tone : ''}>{value ?? '—'}</strong>
      {value != null ? <small>{hint}</small> : <small>{loading ? 'Loading…' : 'Unavailable'}</small>}
    </div>
  </Link>
}

export default function Dashboard() {
  const { ports, routes, health, history, requests, refreshed, loading } = useApp()
  const active = routes.filter(r => r.isActive)
  const locations = ports.filter(mapped).length
  const missing = ports.length - locations
  const modes = unique(routes.map(r => r.transportMode))
  const states = unique(ports.map(p => p.state))
  const stats = [
    ['Total Logistics Hubs', requests.ports.data?.length, states.length + ' region' + (states.length === 1 ? '' : 's'), Warehouse, 'blue', '/ports'],
    ['Active Routes', requests.routes.data && active.length, 'of ' + routes.length + ' routes', Route, 'green', '/routes?active=1'],
    ['Mapped Locations', requests.ports.data && locations, ports.length ? Math.round(locations * 100 / ports.length) + '% mapped' : 'No hubs', MapPin, 'purple', '/map'],
    ['Transport Modes', requests.routes.data && modes.length, modes.length > 2 ? 'Modes in use' : modes.map(label).join(' & '), TrainFront, 'cyan', '/analytics'],
    ['System Health', health && label(health.status), '', Activity, healthy(health) ? 'green' : 'amber', '/settings'],
  ]
  return <>
    <Heading title="Supply Chain Overview" subtitle="Monitor logistics infrastructure, transportation routes and operational risks across your network.">
      <Link className="btn primary" to="/route-planner">Plan route <ArrowRight/></Link><button className="btn" disabled={!requests.ports.data || !requests.routes.data || !health || loading}
        onClick={() => exportCSV('overview', stats.map(([metric, value]) => ({ metric, value, refreshed: refreshed?.toISOString() })))}>
        <Download />Export report
      </button>
    </Heading>
    <div className="stats">
      {stats.map(([name, value, hint, icon, tone, to]) => <Stat key={name} {...{ name, value, hint, icon, tone, to, loading }} />)}
    </div>
    <div className="summary-strip panel">
      <Link to="/ports">Connected ports <b>{requests.ports.data&&requests.routes.data?ports.filter(p=>routes.some(r=>[r.sourceCode,r.destinationCode].includes(p.portCode))).length:'—'}</b></Link>
      <Link to="/routes">Railway routes <b>{requests.routes.data?routes.filter(r=>r.transportMode==='RAIL').length:'—'}</b></Link>
      <Link to="/map">Verified geometry <b>{requests.routes.data?routes.filter(r=>r.geometryVerified&&r.geometry).length:'—'}</b></Link>
      <Link to="/settings">Backend <b>{health?.backend||'—'}</b></Link>
      <Link to="/settings">Database <b>{health?.database||'—'}</b></Link>
    </div>
    <div className="dashboard-grid">
      <LogisticsMap />
      <Panel title="Network Summary" icon={PieChart} className="summary">
        <div className="summary-body">
          <h3>Port type distribution</h3>
          <Resource names={['ports']}><Distribution data={distribution(ports, p => label(p.portType))} unit="Hubs" /></Resource>
          <div className="summary-mode">
            <h3>Transport modes</h3>
            <Resource names={['routes']}><Distribution data={distribution(routes, modeName)} compact /></Resource>
          </div>
          {missing > 0 && <Link className="pending" to="/ports?pending=1"><CircleAlert size={16} />{missing} {missing > 1 ? 'hubs' : 'hub'} pending location<ChevronRight size={15} /></Link>}
          {!missing && ports.length > 0 && <Link to="/map" className="text-link"><MapPin size={15} />All hubs mapped</Link>}
        </div>
      </Panel>
      <Panel title="Active Routes" icon={Route} action={<Link className="text-link" to="/routes">View all <ArrowRight size={15} /></Link>}>
        <Resource names={['routes']}>
          <DataTable rows={active} rowKey="routeId" empty="No routes marked active" columns={[
            { header: 'Source', render: r => <Link to={'/routes?id=' + r.routeId} className="cell-title">{r.sourcePort}<small>{r.sourceCode}</small></Link> },
            { header: 'Destination', render: r => <Link to={'/routes?id=' + r.routeId} className="cell-title">{r.destinationPort}<small>{r.destinationCode}</small></Link> },
            { header: 'Mode', render: r => <Mode route={r} /> },
            { header: 'Status', render: r => <Active route={r} /> },
            { header: '', render: r => <Link className="icon-btn" aria-label={'View route ' + r.routeId} to={'/routes?id=' + r.routeId}><ChevronRight size={16} /></Link> },
          ]} />
        </Resource>
      </Panel>
      <Panel title="System Status" icon={Activity}>
        <div className="status-list">
          {[[Server, 'Java backend', health?.backend, 'UP'], [Database, 'Database', health?.database, 'CONNECTED']].map(([Icon, name, value, ok]) =>
            <div key={name}><Icon size={16} />{name}<Badge tone={value === ok ? 'green' : 'amber'}><i className="dot" />{label(value)}</Badge></div>)}
          <div><Clock3 size={16} />Last refresh<small>{timestamp(refreshed)}</small></div>
        </div>
      </Panel>
    </div>
    <Panel className="mt-5" title="Recent searches" action={<Link className="text-link" to="/route-planner">Open planner →</Link>}><div className="pad stack">{history.length?history.map(h=><Link className="text-link" key={h.id} to={"/route-planner?search="+h.id}>{h.a.from} → {h.a.to} · {timestamp(h.time)}</Link>):<p>No searches this session.</p>}</div></Panel>
  </>
}
