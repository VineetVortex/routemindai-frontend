import {Link} from 'react-router-dom'
import {km} from '../utils/distance'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, GitCompareArrows } from 'lucide-react'
import { useApp } from '../context/useApp'
import { duration, matches, money, routeName, unique } from '../utils/network'
import { exportCSV } from '../utils/exportCSV'
import { DataTable, Heading, Modal, Panel, Resource, SearchBar, Select } from '../components/common/UI'
import { Active, MapLink, Mode, RouteDetails } from '../components/common/NetworkDetails'

export default function RoutesPage() {
  const { routes } = useApp()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('')
  const [source, setSource] = useState('')
  const [destination, setDestination] = useState('')
  const [checked, setChecked] = useState([])
  const [compare, setCompare] = useState(false)
  const status = params.has('active') ? 'Active' : params.get('status') || ''
  const selected = routes.find(r => String(r.routeId) === params.get('id'))
  const filtered = routes.filter(r => matches(query, r.routeId, routeName(r), r.sourceCode, r.destinationCode, r.transportMode) &&
    (!source || r.sourcePort === source) && (!destination || r.destinationPort === destination) &&
    (!mode || r.transportMode === mode) && (!status || r.isActive === (status === 'Active')))
  const chosen = filtered.filter(r => checked.includes(r.routeId))
  const select = id => {
    if (id == null) params.delete('id')
    else params.set('id', id)
    setParams(params, { replace: true })
  }
  const terminal = (r, key) => <button className="cell-title" onClick={() => select(r.routeId)}>{r[key + 'Port']}<small>{r[key + 'Code']}</small></button>
  const columns = [
    { header: 'ID', sort: r => r.routeId },
    { header: 'Source', sort: r => r.sourcePort, render: r => terminal(r, 'source') },
    { header: 'Destination', sort: r => r.destinationPort, render: r => terminal(r, 'destination') },
    { header: 'Mode', sort: r => r.transportMode, render: r => <Mode route={r} /> },
    { header: 'Distance', sort:r=>r.distanceKm,render:r=>r.distanceKm==null?'Not available':km(r.distanceKm) },
    {header:'Risk score',sort:r=>r.riskScore}, { header: 'Time', sort: r => r.estimatedHours, render: duration },
    { header: 'Cost', sort: r => r.estimatedCostINR, render: r => money(r.estimatedCostINR) },
    { header: 'Status', sort: r => r.isActive, render: r => <Active route={r} /> },
  ]
  return <>
    {routes.some(r=>r.recommended===true)&&<Panel title="Recommended routes">{routes.filter(r=>r.recommended===true).map(r=><Link key={r.routeId} className="btn" to={'/map?route='+r.routeId}>{routeName(r)}</Link>)}</Panel>}
    <Heading title="Routes" subtitle="Active status reflects the database flag. Confirm current operating conditions with the carrier.">
      <button className="btn" disabled={chosen.length < 2} onClick={() => setCompare(true)}><GitCompareArrows />Compare ({chosen.length})</button>
      <button className="btn primary" onClick={() => exportCSV('routes', filtered.map(({geometry,track,...r})=>({...r,geometrySource:track?'OSM':geometry?.type})))} disabled={!filtered.length}><Download />Export CSV</button>
    </Heading>
    <Resource names={['routes']}>
      <Panel>
        <div className="toolbar">
          <SearchBar value={query} onChange={setQuery} placeholder="Search routes or port codes" />
          <Select label="All modes" value={mode} onChange={setMode} options={unique(routes.map(r => r.transportMode))} />
          <Select label="All sources" value={source} onChange={setSource} options={unique(routes.map(r => r.sourcePort))} />
          <Select label="All destinations" value={destination} onChange={setDestination} options={unique(routes.map(r => r.destinationPort))} />
          <Select label="All statuses" value={status} onChange={v => setParams(v ? { status: v } : {})} options={['Active', 'Inactive']} />
          <button className="text-link" onClick={() => { setQuery(''); setMode(''); setSource(''); setDestination(''); setParams({}); setChecked([]) }}>Clear filters</button>
        </div>
        <DataTable rows={filtered} empty={routes.length ? 'No matching routes' : 'No routes recorded'} rowKey="routeId" columns={[
          { header: 'Select', render: r => <input type="checkbox" aria-label={'Compare route ' + r.routeId} checked={checked.includes(r.routeId)}
            onChange={e => setChecked(e.target.checked ? [...checked, r.routeId] : checked.filter(id => id !== r.routeId))} /> },
          ...columns, {header:"Risk review",render:r=><Link className="text-link" to={"/command?route="+r.routeId}>Analyze Risk with AI</Link>}, { header: 'Map', render: r => <MapLink route={r} /> },
        ]} />
      </Panel>
      {selected && <RouteDetails route={selected} close={() => select(null)} />}
      {compare && <Modal title="Compare routes" variant="wide" close={() => setCompare(false)}>
        <p>Compare the recorded terminals, modes and status flags below. Missing distance, time or cost values cannot be ranked.</p>
        <DataTable rows={chosen} columns={columns.map(c => ['Source', 'Destination'].includes(c.header) ?
          { ...c, render: r => c.sort(r) + ' · ' + r[c.header.toLowerCase() + 'Code'] } : c)} rowKey="routeId" />
        <Link className="text-link" to={"/compare?ids="+chosen.map(r=>r.routeId).join(",")}>View comparison charts →</Link><p>Different destinations may require onward transport. Verify service and capacity before booking.</p>
      </Modal>}
    </Resource>
  </>
}
