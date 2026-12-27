import HubReview from '../components/common/HubReview'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Download, LayoutGrid, List } from 'lucide-react'
import { useApp } from '../context/useApp'
import { connected, coordinates, label, mapped, matches, unique } from '../utils/network'
import { exportCSV } from '../utils/exportCSV'
import { DataTable, Empty, Heading, IconButton, Panel, Resource, SearchBar, Select } from '../components/common/UI'
import { MapLink, PortDetails, PortType } from '../components/common/NetworkDetails'

export default function Ports() {
  const { ports, routes, requests } = useApp()
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState('')
  const [state, setState] = useState('')
  const [type, setType] = useState('')
  const [cards, setCards] = useState(false)
  const [page,go]=useState(0)
  const pending = params.has('pending')
  const location = params.get('location') || (pending ? 'Pending' : '')
  const selected = ports.find(p => String(p.portId) === params.get('id'))
  const setParam = (key, value) => {
    if (key === 'location') params.delete('pending')
    if (value == null || value === '') params.delete(key)
    else params.set(key, value)
    setParams(params, { replace: true })
  }
  const filtered = ports.filter(p => matches(query, p.portName, p.portCode, p.city, p.state) &&
    (!state || p.state === state) && (!type || p.portType === type) && (!location || mapped(p) === (location === 'Mapped')))
  const pages=Math.ceil(filtered.length/10)
  const current=Math.max(0,Math.min(page,pages-1))
  const count = p => requests.routes.data ? connected(routes, p.portCode).length : 'Unavailable'
  const title = p => <button className="cell-title" onClick={() => setParam('id', p.portId)}>{p.portName}<small>{p.portCode}</small></button>
  const columns = [
    { header: 'ID', sort: p => p.portId },
    { header: 'Port name', sort: p => p.portName, render: title },
    { header: 'Type', sort: p => p.portType, render: p => <PortType port={p} /> },
    { header: 'City', sort: p => p.city }, { header: 'State', sort: p => p.state },
    { header: 'Country', sort: p => p.country }, { header: 'Routes', sort: count },
    { header: 'Location', sort: p => p.latitude, render: p => <><MapLink port={p} />{mapped(p) && <small>{coordinates(p)}</small>}</> },
  ]
  return <>
    <Heading title="Ports" subtitle="Inspect logistics hubs, coordinate coverage and connected routes.">
      <button className="btn primary" disabled={!filtered.length} onClick={() => exportCSV('ports', filtered.map(p => ({ ...p, connectedRoutes: count(p), location: coordinates(p) })))}><Download />Export CSV</button>
    </Heading>
    <Resource names={['ports']}>
      <Panel>
        <div className="toolbar">
          <SearchBar value={query} onChange={setQuery} placeholder="Search name, code, city or state" />
          <Select label="All types" value={type} onChange={setType} options={unique(ports.map(p => p.portType)).map(t => ({ label: label(t), value: t }))} />
          <Select label="All states" value={state} onChange={setState} options={unique(ports.map(p => p.state))} />
          <Select label="All locations" value={location} onChange={v => setParam('location', v)} options={['Mapped', 'Pending']} />
          <button className="text-link" onClick={() => { setState(''); setType(''); setQuery(''); setParams({}) }}>Clear filters</button>
          <div className="switch">
            <IconButton label="Table view" icon={List} aria-pressed={!cards} onClick={() => setCards(false)} />
            <IconButton label="Card view" icon={LayoutGrid} aria-pressed={cards} onClick={() => setCards(true)} />
          </div>
        </div>
        {!filtered.length ? <Empty title={ports.length ? 'No matching ports' : 'No ports recorded'} /> : cards ?
          <div className="cards">{filtered.slice(current*10,current*10+10).map(p => <div className="stack record" key={p.portId}>
            {title(p)}<PortType port={p} /><p>{[p.city, p.state, p.country].filter(Boolean).join(', ')}</p>
            <p>Connected routes · {count(p)}</p><MapLink port={p} />
          </div>)}</div> : <DataTable rows={filtered} page={current} columns={columns} rowKey="portId" />}
        {pages>1&&<div className="toolbar"><button className="btn" disabled={!current} onClick={()=>go(current-1)}>Previous</button>{current+1} of {pages}<button className="btn" disabled={current+1>=pages} onClick={()=>go(current+1)}>Next</button></div>}
      </Panel>
      {selected && <PortDetails port={selected} close={() => setParam('id', null)} />}
    </Resource><HubReview/>
  </>
}
