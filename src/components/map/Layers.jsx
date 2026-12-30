import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { divIcon } from 'leaflet'
import { Marker, Polyline, Popup, Tooltip, useMap } from 'react-leaflet'
import { Navigation2 } from 'lucide-react'
import { PortIcon, Mode, Active } from '../common/NetworkDetails'
import { connected, coordinates, label, linePoints, routeName } from '../../utils/network'

function activateWithKeyboard(event, activate) {
  const key = event.originalEvent.key
  if (key === 'Enter' || key === ' ') {
    event.originalEvent.preventDefault()
    activate()
  }
}

function useIcon(className, size) {
  return useMemo(() => {
    const node = document.createElement('span')
    const icon = divIcon({ html: node, className, iconSize: [size, size], popupAnchor: [0, -16] })
    return { node, icon }
  }, [className, size])
}

function resolveTooltipPlacement(map, lat, lon, preferLeft) {
  if (!map) return { direction: preferLeft ? 'left' : 'right', offset: [preferLeft ? -16 : 16, 0] }
  const size = map.getSize()
  if (size.x < 120 || size.y < 120) {
    return { direction: preferLeft ? 'left' : 'right', offset: [preferLeft ? -16 : 16, 0] }
  }
  const p = map.latLngToContainerPoint([lat, lon])
  const nearLeftCorner = p.x < 165
  const nearRightEdge = p.x > size.x - 165
  const nearTopEdge = p.y < 46
  const nearBottomEdge = p.y > size.y - 46

  if (preferLeft && nearLeftCorner) {
    return nearRightEdge
      ? { direction: nearTopEdge ? 'bottom' : 'top', offset: [0, nearTopEdge ? 16 : -16] }
      : { direction: 'right', offset: [16, 0] }
  }
  if (!preferLeft && nearRightEdge) {
    return nearLeftCorner
      ? { direction: nearTopEdge ? 'bottom' : 'top', offset: [0, nearTopEdge ? 16 : -16] }
      : { direction: 'left', offset: [-16, 0] }
  }
  if (nearBottomEdge && p.x > size.x - 240) {
    return { direction: 'top', offset: [0, -16] }
  }
  return { direction: preferLeft ? 'left' : 'right', offset: [preferLeft ? -16 : 16, 0] }
}

export function PortMarker({ port, activity, routes, selected, onSelect, onDetails, left, hideLabel }) {
  const map = useMap()
  const [placement, setPlacement] = useState(() =>
    resolveTooltipPlacement(map, port.latitude, port.longitude, left),
  )

  useEffect(() => {
    const update = () => {
      const next = resolveTooltipPlacement(map, port.latitude, port.longitude, left)
      setPlacement((prev) =>
        prev.direction === next.direction &&
        prev.offset[0] === next.offset[0] &&
        prev.offset[1] === next.offset[1]
          ? prev
          : next,
      )
    }
    update()
    map.on('moveend zoomend resize', update)
    return () => {
      map.off('moveend zoomend resize', update)
    }
  }, [map, port.latitude, port.longitude, left])

  const markerClass =
    'hub-marker ' +
    port.portType +
    (activity?.stock ? ' op-stock' : '') +
    (activity?.jobs ? ' op-jobs' : '') +
    (selected ? ' selected' : '') +
    (hideLabel ? ' dimmed' : '')
  const { node, icon } = useIcon(markerClass, 32)
  const tooltipClass = hideLabel
    ? 'hub-label secondary-label'
    : selected
      ? 'hub-label endpoint-label'
      : 'hub-label'

  return (
    <>
      {createPortal(<PortIcon type={port.portType} size={18} />, node)}
      <Marker
        icon={icon}
        position={[port.latitude, port.longitude]}
        title={port.portName}
        alt={port.portName}
        eventHandlers={{
          click: onSelect,
          keydown: (event) =>
            activateWithKeyboard(event, () => {
              onSelect()
              event.target.openPopup()
            }),
        }}
        zIndexOffset={selected ? 1000 : hideLabel ? 40 : 250}
      >
        <Tooltip
          key={placement.direction}
          permanent
          direction={placement.direction}
          offset={placement.offset}
          className={tooltipClass}
        >
          <span>{port.portName}</span>
          <b>{port.portCode}</b>
        </Tooltip>
        <Popup minWidth={195} maxWidth={235} autoPanPadding={[28, 32]}>
          <strong>{port.portName}</strong>
          <p>
            {port.portCode} · {label(port.portType)}
          </p>
          <p>{[port.city, port.state, port.country].filter(Boolean).join(', ')}</p>
          <p>{coordinates(port)}</p>
          {activity?.stock > 0 && <p>Warehouse items · {activity.stock}</p>}
          {activity?.jobs > 0 && <p>Active shipment origins · {activity.jobs}</p>}
          <p>Connected routes · {routes ? connected(routes, port.portCode).length : 'Unavailable'}</p>
          <button className="text-link" onClick={onDetails}>
            View details →
          </button>
        </Popup>
      </Marker>
    </>
  )
}

export function RoutePolyline({ route, dim, selected, onSelect, onDetails }) {
  const map = useMap()
  const points = linePoints(route)
  const validMid = points.length >= 2
  const i = validMid ? Math.max(1, Math.floor(points.length / 2)) : 0
  const [a, b] = validMid
    ? points.slice(i - 1, i + 1).map((point) => map.project(point))
    : [map.project(points[0] || [0, 0]), map.project(points[0] || [0, 0])]
  const midpoint = map.unproject(a.add(b).divideBy(2))
  const angle = validMid ? (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI + 90 : 0

  const arrowClass = 'flow-arrow' + (selected ? ' selected' : '') + (dim ? ' dimmed' : '')
  const { node, icon } = useIcon(arrowClass, selected ? 21 : 18)

  const color = selected ? '#ff8a32' : dim ? '#a8a5a2' : route.isActive ? '#ff994e' : '#888888'
  const casingColor = selected ? '#261709' : '#181411'

  return (
    <>
      {route.track && points.length > 0 && (
        <Polyline
          positions={[
            [[route.sourceLatitude, route.sourceLongitude], points[0]],
            [points.at(-1), [route.destinationLatitude, route.destinationLongitude]],
          ]}
          interactive={false}
          pathOptions={{
            color: selected ? '#ffb978' : '#aaaaaa',
            weight: selected ? 2 : 1.5,
            opacity: dim ? 0.2 : 0.78,
            dashArray: '3 4',
          }}
        />
      )}
      {selected && (
        <Polyline
          positions={points}
          interactive={false}
          className="route-glow"
          pathOptions={{ color: '#ff8a32', opacity: 0.26, weight: 13, lineCap: 'round', lineJoin: 'round' }}
        />
      )}
      <Polyline
        positions={points}
        interactive={false}
        pathOptions={{
          color: casingColor,
          opacity: dim ? 0.14 : selected ? 0.92 : 0.72,
          weight: selected ? 8 : dim ? 3.5 : 5,
          lineCap: 'round',
          lineJoin: 'round',
        }}
      />
      <Polyline
        key={String(route.isActive) + '-' + String(selected) + '-' + String(dim)}
        positions={points}
        interactive={false}
        className={route.isActive && !route.geometry && !dim ? 'flow-line' : ''}
        pathOptions={{
          color,
          weight: selected ? 4.2 : dim ? 1.8 : 2.6,
          opacity: dim ? 0.3 : 1,
          dashArray: route.geometry ? null : '7 6',
          lineCap: 'round',
          lineJoin: 'round',
        }}
      />
      <Polyline
        positions={points}
        pathOptions={{ opacity: 0, weight: 16 }}
        eventHandlers={{ click: onSelect }}
      >
        <Tooltip>
          {routeName(route)} · {route.quality}
        </Tooltip>
        <Popup>
          <strong>{routeName(route)}</strong>
          <div className="flex gap-3 my-3">
            <Mode route={route} />
            <Active route={route} />
          </div>
          <button className="text-link" onClick={onDetails}>
            View route details →
          </button>
        </Popup>
      </Polyline>
      {validMid &&
        createPortal(
          <Navigation2
            size={selected ? 21 : 18}
            style={{ transform: 'rotate(' + angle + 'deg)', color }}
            fill="currentColor"
          />,
          node,
        )}
      {validMid && (
        <Marker
          position={midpoint}
          icon={icon}
          zIndexOffset={selected ? 600 : dim ? 10 : 120}
          title={routeName(route)}
          alt={routeName(route)}
          eventHandlers={{
            click: () => {
              onSelect()
              onDetails()
            },
            keydown: (event) =>
              activateWithKeyboard(event, () => {
                onSelect()
                onDetails()
              }),
          }}
        />
      )}
    </>
  )
}
