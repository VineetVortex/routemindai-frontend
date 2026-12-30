import { method } from '../../utils/geometry'
import { km } from '../../utils/distance'
import { Anchor, BusFront, MapPin, Plane, Ship, TrainFront, Truck, Warehouse } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useApp } from '../../context/useApp'
import { connected, drawable, duration, label, mapped, money, routeName } from '../../utils/network'
import { Badge, Details, Modal } from './UI'

export function PortIcon({ type, size = 17 }) {
  const Icon =
    { DRY_PORT: Warehouse, SEAPORT: Anchor, SEA_PORT: Anchor, AIR_CARGO: Plane, RIVER_PORT: Ship }[type] ||
    MapPin
  return <Icon size={size} />
}

export function PortType({ port }) {
  return (
    <span className={'port-type ' + port.portType}>
      <PortIcon type={port.portType} />
      {label(port.portType)}
    </span>
  )
}

export function Mode({ route }) {
  const Icon = { RAIL: TrainFront, ROAD: Truck, SEA: Ship, AIR: Plane }[route.transportMode] || BusFront
  return (
    <span className="mode">
      <Icon size={15} />
      {label(route.transportMode)}
    </span>
  )
}

export function Active({ route }) {
  return (
    <Badge tone={route.isActive ? 'green' : 'neutral'}>
      <i className="dot" />
      {route.isActive ? 'Active' : 'Inactive'}
    </Badge>
  )
}

export function MapLink({ port, route, onClick }) {
  if (port ? !mapped(port) : !drawable(route)) return <span className="amber">Location pending</span>
  return (
    <Link
      className="text-link"
      onClick={onClick}
      to={'/map?' + (port ? 'port=' + port.portId : 'route=' + route.routeId)}
    >
      <MapPin size={15} />
      View on map
    </Link>
  )
}

export function PortDetails({ port, close }) {
  const { routes, requests } = useApp()
  const links = connected(routes, port.portCode)
  return (
    <Modal title={port.portName} close={close} variant="drawer">
      <PortType port={port} />
      <Details
        entries={[
          ['Port ID', port.portId],
          ['Official code', port.portCode],
          ['City', port.city],
          ['State', port.state],
          ['Country', port.country],
          ['Latitude', mapped(port) ? port.latitude.toFixed(6) : 'Location pending'],
          ['Longitude', mapped(port) ? port.longitude.toFixed(6) : 'Location pending'],
        ]}
      />
      <p>
        Coordinate source ·{' '}
        {port.coordinateSource ||
          (mapped(port) ? 'Port API · verification unknown' : 'Awaiting verified coordinates')}
      </p>
      <MapLink port={port} onClick={close} />
      <h2>Connected routes {requests.routes.data && '· ' + links.length}</h2>
      {!requests.routes.data ? (
        <p>Route data unavailable</p>
      ) : links.length ? (
        links.map((r) => (
          <Link className="record" key={r.routeId} to={'/routes?id=' + r.routeId}>
            {routeName(r)}
            <Mode route={r} />
          </Link>
        ))
      ) : (
        <p>No connections recorded.</p>
      )}
    </Modal>
  )
}

export function RouteDetails({ route: r, close }) {
  return (
    <Modal title={'Route #' + r.routeId} close={close} variant="drawer">
      <div className="flex items-center justify-between">
        <Mode route={r} />
        <Active route={r} />
      </div>
      <h2>{routeName(r)}</h2>
      <RouteFacts r={r} />
      <MapLink route={r} onClick={close} />
      <p>
        The active flag reflects the stored route record. Check current service and capacity with the
        operator.
      </p>
      <Link className="btn" to={'/risk?route=' + r.routeId}>
        Simulate disruption
      </Link>
    </Modal>
  )
}

export function RouteFacts({ r, scenario }) {
  const best = scenario?.results?.[0]
  const simulated = !!(scenario?.a?.pricing || scenario?.a?.timing)
  return (
    <div className="facts">
      <div className="actions">
        <Mode route={r} />
        <Badge tone={r.geometry ? 'cyan' : 'amber'}>{r.quality}</Badge>
        {scenario && (
          <Badge tone={simulated ? 'amber' : 'cyan'}>
            {simulated ? 'Active simulation' : 'Active search'}
          </Badge>
        )}
      </div>
      <Details
        entries={[
          ['Terminals', r.sourceCode + ' → ' + r.destinationCode],
          ['Reported distance',r.distanceKm==null?'Not available':km(r.distanceKm)],['Planning distance', km(r.km)],['Risk score',r.riskScore??'Not available'],
          ['Method', method[r.distanceSource]],
          ['Duration', duration(r)],
          ['Cost', money(r.estimatedCostINR)],
          ...(best
            ? [
                ['Estimated arrival', best.arrival || 'Unavailable'],
                ['Cargo weight', scenario.a?.tonnes != null ? scenario.a.tonnes + ' t' : 'Not specified'],
                ['Algorithm', best.algorithm],
              ]
            : []),
          ['Source', r.track ? 'Java API + OpenStreetMap' : r.geometrySource || 'Java API'],
          ['Geometry updated', r.track?.updated?.slice(0, 10) || r.updatedAt || 'Unavailable'],
          ['Scheduled stops', r.stops?.map((s) => s.name).join(', ') || 'Unavailable'],
        ]}
      />
      {r.track && (
        <>
          <p>
            Combined straight-line gap {km(r.track.anchors.reduce((s, a) => s + a.dist, 0))} · Unverified
            terminal gaps excluded · {r.track.anchors.map((a) => km(a.dist)).join(' / ')}. Freight access
            unknown.
          </p>
          <details>
            <summary>Nearby stations ({r.track.stops.length})</summary>
            <p>Within 250 m of track nodes. No stop schedule implied.</p>
            {r.track.stops.map((s) => (
              <div key={s.id}>
                {s.name} · {s.code}
              </div>
            ))}
          </details>
        </>
      )}
    </div>
  )
}
