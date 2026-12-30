import {stamp} from '../../context/operations'
import {Bot,LogOut} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  Waypoints, GitCompareArrows, Bell, Boxes, ChevronDown, ChevronRight, CircleAlert, ClipboardList, LayoutDashboard,
  Map, Menu, Moon, Network, Package, PanelLeft, RefreshCw, Route, Search, Settings,
  ShieldAlert, Sparkles, Sun, Warehouse, ChartNoAxesCombined,
} from 'lucide-react'
import { useApp } from '../../context/useApp'
import { healthy, mapped, matches, routeName, timestamp } from '../../utils/network'
import { Badge, IconButton, Modal, SearchBar } from '../common/UI'
import ErrorBoundary from '../common/ErrorBoundary'

const groups = [
  ['Workspace', [
    ['/', 'Overview', LayoutDashboard], ['/map', 'Network Map', Map],
    ['/route-planner','Route Planner',Waypoints], ['/compare','Route Comparison',GitCompareArrows],
    ['/ports', 'Ports', Warehouse], ['/routes', 'Routes', Route],
  ]],
  ['Operations', [['/shipments', 'Shipments', Package], ['/inventory', 'Inventory', Boxes]]],
  ['Intelligence', [['/command','AI Intelligence Center',Bot],
    ['/risk', 'Risk Intelligence', ShieldAlert], ['/recommendations', 'Recommendations', Sparkles],
    ['/analytics', 'Analytics', ChartNoAxesCombined],
  ]],
  ['', [['/demo','Presentation',Network],['/settings', 'Settings', Settings]]],
]
const links = groups.flatMap(([, items]) => items)

function Clock(){
 const [time,setTime]=useState(()=>new Date())
 useEffect(()=>{const timer=setInterval(()=>setTime(new Date()),30000);return ()=>clearInterval(timer)},[])
 return <time dateTime={time.toISOString()}>{time.toLocaleTimeString('en-IN',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Kolkata'})} IST · {time.toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'Asia/Kolkata'})}</time>
}
function Sidebar({ close }) {
 const {ops}=useApp()
  return <div className="side-content">
    <Link to="/" className="brand" onClick={close} aria-label="RouteMindAI overview">
      <img src="/favicon.svg" alt="" width="37" height="37" />
      <div>RouteMind<span>AI</span><small>Supply Chain Intelligence</small></div>
    </Link>
    <nav aria-label="Main navigation">
      {groups.map(([group, items]) => <div className="nav-group" key={group}>
        {group && <h3>{group}</h3>}
        {items.map(([path, name, Icon]) => <NavLink key={path} end to={path} title={name} aria-label={name} onClick={close}>
          <Icon size={19} /><span>{name}</span>
        </NavLink>)}
      </div>)}
    </nav>
    <button className="rail-exit" onClick={ops.logout} title="Logout" aria-label="Logout"><LogOut size={19}/><span>Logout</span></button>
  </div>
}

function GlobalSearch({ close }) {
  const [q, setQ] = useState('')
  const { ports, routes } = useApp()
  const results = [
    ...links.filter(([,name]) => matches(q, name)),
    ...ports.filter(p => matches(q, p.portName, p.city, p.portCode, p.state)).map(p => ['/ports?id=' + p.portId, p.portName + ' · ' + p.portCode, Warehouse]),
    ...routes.filter(r => matches(q, routeName(r), r.sourceCode, r.destinationCode, r.transportMode)).map(r => ['/routes?id=' + r.routeId, routeName(r), Route]),
  ]
  return <Modal title="Search workspace" close={close}>
    <SearchBar placeholder="Search pages, ports and routes" value={q} onChange={setQ} autoFocus />
    <div className="results">
      {results.map(([path, name, Icon]) => <Link key={path} to={path} onClick={close}><Icon size={17} />{name}<ChevronRight size={14} /></Link>)}
      {!results.length && <p>No matches in the current workspace.</p>}
    </div>
  </Modal>
}

export default function DashboardLayout() {
  const { pathname } = useLocation()
  const { prefs, update, storageError, requests, loading, health, ports, refresh, refreshed } = useApp()
  const [modal, setModal] = useState('')
  const close = () => setModal('')
  const title = pathname.startsWith('/track/') ? 'Shipment tracking' : links.find(([path]) => path === pathname.replace(/^\/local\//, '/'))?.[1] || 'Page unavailable'
  const {ops}=useApp()
  const unread=ops.notices.filter(n=>!ops.seen.includes(n.id))
  const pending = ports.filter(p => !mapped(p))
  const errors = Object.entries(requests).filter(([,r]) => r.error)
  const dark = prefs.theme === 'dark'
  const status = !health ? requests.health.loading ? 'Checking' : 'Offline' : healthy(health) ? 'Connected' : 'Degraded'
  const initials = (ops.profile.username||prefs.profile).split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase()

  useEffect(() => {
    document.title = title + ' | RouteMindAI'
    window.scrollTo(0, 0)
  }, [title])
  useEffect(() => {
    function keyboard(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!document.querySelector('dialog[open]')) setModal('search')
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  }, [])

  return <div className={'shell' + (prefs.collapsed ? ' collapsed' : '')}>
    <a href="#main" className="skip">Skip to content</a>
    <aside><Sidebar /></aside>
    <div className="workspace">
      <header className="topbar">
        <IconButton icon={PanelLeft} className="desktop-menu" label={prefs.collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => update({ collapsed: !prefs.collapsed })} />
        <IconButton icon={Menu} className="mobile-menu" label="Open navigation" onClick={() => setModal('nav')} />
        <div className="crumbs"><Link to="/">Workspace</Link><ChevronRight size={14} /><b>{title}</b></div>
        <button className="global-search" aria-label="Global search" onClick={() => setModal('search')}>
          <Search size={16} /><span>Search workspace...</span><kbd>Ctrl K</kbd>
        </button>
        <Clock/>
        <button className="connection" aria-label={'System status · ' + status} title={status} onClick={() => setModal('status')}>
          <Badge tone={healthy(health) ? 'green' : 'amber'}><i className="dot" />{status !== 'Connected' && <span>{status}</span>}</Badge>
        </button>
        <IconButton icon={RefreshCw} label="Refresh data" className={loading ? 'spin' : ''} disabled={loading} onClick={()=>{refresh();ops.reload()}} />
        <IconButton icon={dark ? Sun : Moon} label={dark ? 'Use light theme' : 'Use dark theme'} onClick={() => update({ theme: dark ? 'light' : 'dark' })} />
        <div className="bell">
          <IconButton icon={Bell} label="Notifications" onClick={() => setModal('alerts')} />
          {unread.length>0&&<sup>{unread.length}</sup>}
          {(pending.length > 0 || errors.length > 0 || (health && !healthy(health))) && <i />}
        </div>
        <button className="profile" title={ops.profile.username} aria-label="Profile menu" onClick={() => setModal('profile')}>
          <span className="avatar">{initials}</span><ChevronDown size={15} />
        </button>
      </header>
      <main id="main" tabIndex={-1}>
        {storageError && <p role="alert" className="notice">Browser storage is unavailable. Preferences will only last until reload.</p>}
        {errors.length > 0 && <div className="notice" role="alert"><CircleAlert size={18} />
          <div><strong>Some services are unavailable</strong>
            {errors.map(([name, r]) => <p key={name}>/api/{name} — {r.error}</p>)}
            <small>Last complete refresh · {timestamp(refreshed)}</small>
          </div><button className="btn ml-auto" disabled={loading} onClick={refresh}>Retry</button>
        </div>}
        <ErrorBoundary key={pathname}><Outlet /></ErrorBoundary>
      </main>
    </div>
    {modal === 'nav' && <Modal variant="mobile-drawer" title="Navigation" close={close}><Sidebar close={close} /></Modal>}
    {modal === 'search' && <GlobalSearch close={close} />}
    {modal === 'profile' && <Modal title="Profile" close={close} variant="compact">
      <h2><span className="avatar">{initials}</span>{ops.profile.username||prefs.profile}</h2>
      <p>{ops.profile.role||'Unavailable'}</p>{ops.profile.username?<button className="btn" onClick={ops.logout}>Logout</button>:<Link className="text-link" to="/" onClick={close}>Operations access</Link>}
      {ops.profile.role !== 'CUSTOMER' && (
          <button
            className="btn"
            onClick={() => {
              sessionStorage.setItem('dataset', ops.demo ? 'ops' : 'demo')
              location.assign(location.pathname)
            }}
          >
            Switch to {ops.demo ? 'operations' : 'demo dataset'}
          </button>
        )}
      <Link to="/settings" className="btn" onClick={close}><Settings />Profile settings</Link>
    </Modal>}
    {modal === 'status' && <Modal title="Connection status" close={close} variant="compact">
      <p>Java backend · {health?.backend ?? status}</p><p>PostgreSQL · {health?.database ?? 'Unknown'}</p>
      {Object.entries(requests).map(([name, result]) => <div key={name}>/api/{name} · {result.error || timestamp(result.updated)}</div>)}
      <button className="btn" onClick={refresh} disabled={loading}><RefreshCw />Refresh data</button>
    </Modal>}
    {modal === 'alerts' && <Modal title="Notifications" close={close} variant="compact inbox">
      <button className="btn" disabled={!unread.length} onClick={()=>ops.read(unread.map(n=>n.id))}>Mark all as read ({unread.length})</button>
      {ops.notices.map(n=><div key={n.id} className="stack"><div className="actions"><Badge tone={n.severity==='Warning'?'amber':'blue'}>{n.severity||'Info'}</Badge><small>{stamp(n.date)}</small></div><Link className="text-link" to={n.to} onClick={()=>{ops.read([n.id]);close()}}>{n.text}</Link>{!ops.seen.includes(n.id)&&<button className="btn" onClick={()=>ops.read([n.id])}>Mark as read</button>}</div>)}
      {errors.length > 0 && <p>Failed to load {errors.map(([key]) => key).join(', ')}.</p>}
      {health && !healthy(health) && <p>System health requires attention.</p>}
      {pending.length > 0 && <><h2><Network />Locations pending</h2><p>{pending.map(p => p.portName).join(', ')}</p>
        <Link className="btn" to="/ports?pending=1" onClick={close}><ClipboardList />Review ports</Link></>}
      {!ops.notices.length && !errors.length && !pending.length && healthy(health) && <p>No current alerts.</p>}
      {loading && <p>Checking services…</p>}
    </Modal>}
  </div>
}
