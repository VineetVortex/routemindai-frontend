import { severity } from '../../utils/severity'
import { useCallback, useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import { GeoJSON, CircleMarker, Tooltip } from 'react-leaflet'
import { RouteFacts } from '../common/NetworkDetails'
import { routeName } from '../../utils/network'
import { MapContainer } from 'react-leaflet'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Crosshair,
  Layers,
  Map as MapIcon,
  Maximize,
  Minimize,
  Minus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react'
import { useApp } from '../../context/useApp'
import { drawable, label, linePoints, mapped, matches, unique } from '../../utils/network'
import { IconButton, Modal, Panel, SearchBar, Select } from '../common/UI'
import { PortDetails, RouteDetails } from '../common/NetworkDetails'
import { PortMarker, RoutePolyline } from './Layers'

import Scenario from '../common/Scenario'
import English from './English'
import Simulation from './Simulation'
import { bounds, indiaBounds } from './region'
const india = [22.9734, 78.6569]
const defaults = {
  source: '',
  destination: '',
  risk: '',
  type: '',
  mode: '',
  active: false,
  routes: true,
  ports: true,
}

export default function LogisticsMap({ expanded = false, focusPort, focusRoute, legs, searchId }) {
  const { requests, ports, routes, history, ops } = useApp()
  const activity = useMemo(() => {
    const hubs = new Map(ports.map((p) => [p.portCode, { stock: 0, jobs: 0 }]))
    const origins = new Map(routes.map((r) => [r.routeId, r.sourceCode]))
    for (const item of ops.stock) {
      const hub = hubs.get(ops.demo ? item.warehouse?.replace(/^DEMO\//, '') : item.warehouse)
      if (hub) hub.stock++
    }
    for (const shipment of ops.jobs) {
      const hub = hubs.get(origins.get(shipment.route_id))
      if (hub && ['Planned', 'Dispatched', 'In transit', 'Delayed'].includes(shipment.status)) hub.jobs++
    }
    return hubs
  }, [ports, routes, ops.stock, ops.jobs, ops.demo])
  const [networkMode, setNetworkMode] = useState('')
  const [base, setBase] = useState('')
  const [overlay, setOverlay] = useState('')
  const [layer, setLayer] = useState(null)
  const [layerError, setLayerError] = useState(false)
  const [landmark, setLandmark] = useState(null)
  useEffect(() => {
    if (!overlay) return
    const controller = new AbortController()
    fetch('/' + overlay + '.geojson', { signal: controller.signal, cache: 'force-cache' })
      .then((r) => r.json())
      .then((data) => {
        if (!controller.signal.aborted) setLayer({ overlay, data })
      })
      .catch(() => {
        if (!controller.signal.aborted) setLayerError(true)
      })
    return () => controller.abort()
  }, [overlay])
  const [map, setMap] = useState(null)
  const [full, setFull] = useState(false)
  const [modal, setModal] = useState('')
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(focusPort ? 'p' + focusPort : focusRoute ? 'r' + focusRoute : '')
  const [filters, setFilters] = useState(defaults)
  const frame = useRef(null)
  const [compact, setCompact] = useState(false)
  const validPorts = useMemo(() => ports.filter(p => mapped(p) && !p.portCode?.startsWith('Z9EX')), [ports])
  const validRoutes = useMemo(() => routes.filter(r => drawable(r) && !r.sourceCode?.startsWith('Z9EX')), [routes])
  const byType = (p) => !filters.type || p.portType === filters.type
  const byMode = (r) =>
    (!filters.source || r.sourceCode === filters.source) &&
    (!filters.destination || r.destinationCode === filters.destination) &&
    (!filters.risk || severity(r) === filters.risk) &&
    (!networkMode || networkMode === r.transportMode) &&
    (!filters.mode || filters.mode === r.transportMode) &&
    (!filters.active || r.isActive)
  const codes = new Set(ports.filter(byType).map((p) => p.portCode))
  const lines = validRoutes.filter(
    (r) => byMode(r) && (!filters.type || codes.has(r.sourceCode) || codes.has(r.destinationCode)),
  )
  const hubs = validPorts.filter(
    (p) =>
      byType(p) &&
      ((!filters.source && !filters.destination && !filters.risk && !filters.active && !filters.mode) ||
        routes.some((r) => byMode(r) && [r.sourceCode, r.destinationCode].includes(p.portCode))),
  )
  const visiblePorts = filters.ports ? hubs : []
  const trip = legs?.split(',') || []
  const tripRecords = trip.map((id) => routes.find((r) => String(r.routeId) === id))
  const validTrip =
    trip[0] === focusRoute &&
    tripRecords.every((r, i) => r?.isActive && (!i || tripRecords[i - 1].destinationCode === r.sourceCode))
  const highlight = (r) =>
    selected === 'r' + r.routeId ||
    (validTrip && selected === 'r' + focusRoute && trip.includes(String(r.routeId)))
  const visibleRoutes = filters.routes ? lines.filter((r) => !filters.only || highlight(r)) : []
  const stations = [
    ...new Map(validRoutes.flatMap((r) => r.track?.stops || []).map((s) => [s.id, s])).values(),
  ]
  const west = Math.min(...visiblePorts.map((p) => p.longitude))
  const types = unique(validPorts.map((p) => p.portType))
  const change = (patch) => {
    map?.closePopup()
    setFilters((old) => ({ ...old, ...patch }))
    setLandmark(null)
  }
  const fit = useCallback(
    (ps, rs) => {
      if (!map) return
      const points = [...ps.map((p) => [p.latitude, p.longitude]), ...rs.flatMap(linePoints)]
      frame.current = () => {
        if (map.getSize().x < 150 || map.getSize().y < 110) return
        if (points.length)
          map.fitBounds(points, {
            padding: [map.getSize().x < 500 ? 81 : 152, 50],
            maxZoom: 9,
            reset: true,
            animate: false,
          })
        else map.fitBounds(indiaBounds, { padding: [18, 24], animate: false, reset: true })
      }
      frame.current()
    },
    [map],
  )

  const ready = !requests.ports.loading && !requests.routes.loading
  const previousGeometry = useRef(null)
  const signature = JSON.stringify([
    validPorts.map((p) => [p.latitude, p.longitude]),
    validRoutes.map(linePoints),
  ])
  useEffect(() => {
    if (!map || !ready || previousGeometry.current === signature) return
    previousGeometry.current = signature
    const port = validPorts.find((p) => String(p.portId) === focusPort)
    const route = validRoutes.find((r) => String(r.routeId) === focusRoute)
    if (port) fit([port], [])
    else if (route)
      fit(
        [],
        validRoutes.filter(
          (r) =>
            String(r.routeId) === focusRoute || (validTrip && legs?.split(',').includes(String(r.routeId))),
        ),
      )
    else fit([], [])
    // Reframe only on new geometry or a navigation request. Preserve manual pans on refresh.
  }, [map, ready, signature, validPorts, validRoutes, focusPort, focusRoute, legs, validTrip, fit])

  useLayoutEffect(() => {
    if (!map) return
    const observer = new ResizeObserver(() => {
      if (!map.getContainer().clientWidth || !map.getContainer().clientHeight) return
      setCompact(map.getContainer().clientWidth < 500)
      // Prevent a resize from starting a second bounds pan during animation cleanup.
      map.setMaxBounds([])
      map.stop()
      map.invalidateSize({ pan: true, animate: false })
      frame.current?.()
      map.panInsideBounds(bounds, { animate: false })
      map.setMaxBounds(bounds)
    })
    observer.observe(map.getContainer())
    return () => {
      observer.disconnect()
      if (map.getPane('mapPane')) {
        map.setMaxBounds([])
        map.stop()
      }
    }
  }, [map])

  useEffect(() => {
    if (!full) return
    const escape = (e) => {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setFull(false)
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [full])

  const port = ports.find((p) => 'p' + p.portId === selected)
  const route = routes.find((r) => 'r' + r.routeId === selected && !r.sourceCode?.startsWith('Z9EX'))
  const entry = history.find((h) => h.id === searchId)
  const best = entry?.results?.[0]
  const scenario =
    route &&
    best &&
    ((best.ids.length === 1 &&
      String(best.ids[0]) === String(route.routeId) &&
      best.codes[0] === route.sourceCode &&
      best.codes.at(-1) === route.destinationCode) ||
      (validTrip &&
        selected === 'r' + focusRoute &&
        best.ids.length === trip.length &&
        best.ids.every((id, i) => String(id) === trip[i])))
      ? entry
      : null
  const choose = (r) => {
    map?.closePopup()
    setSelected(r ? 'r' + r.routeId : '')
    setFilters((old) => ({ ...old, routes: true, only: !!r && old.only }))
    setLandmark(null)
    if (r && drawable(r) && map)
      requestAnimationFrame(() => {
        if (!map.getPane('mapPane')) return
        map.invalidateSize({ animate: false })
        fit([], [r])
      })
    else fit(hubs, lines)
  }
  const close = () => setModal('')
  const routeUnavailable = ready && focusRoute && !routes.some((r) => String(r.routeId) === focusRoute)
  const controls = (
    <div className="actions map-tools">
      <IconButton label="Find a port" icon={Search} onClick={() => setModal('search')} />
      <button
        className={
          'btn small ' + (Object.keys(defaults).some((k) => defaults[k] !== filters[k]) ? 'chosen' : '')
        }
        onClick={() => setModal('layers')}
        aria-label="Map layers"
      >
        <Layers />
        <span>Layers</span>
      </button>
      <IconButton
        label={full ? 'Exit fullscreen' : 'Fullscreen map'}
        icon={full ? Minimize : Maximize}
        onClick={() => setFull(!full)}
      />
    </div>
  )
  return (
    <Panel
      title="Logistics Network"
      icon={MapIcon}
      action={controls}
      className={'map-panel' + (expanded ? ' expanded' : '') + (full ? ' fullscreen' : '')}
    >
      {expanded && ((route && drawable(route)) || routeUnavailable) && (
        <div className="map-select">
          {route && drawable(route) && (
            <button className="text-link" onClick={() => fit([], validRoutes.filter(highlight))}>
              Fit selected route
            </button>
          )}
          {routeUnavailable && (
            <span role="alert" className="amber">
              Route ID unavailable
            </span>
          )}
        </div>
      )}
      <div className={'map-area ' + base}>
        {!ready && !visibleRoutes.length && <div className="skeleton map-message">Loading geometry…</div>}
        {overlay && layer?.overlay !== overlay && (
          <div className="map-message">
            {layerError ? 'Layer unavailable. Choose another layer.' : 'Loading railway layer…'}
          </div>
        )}
        <svg aria-hidden="true" width="0" height="0" className="absolute">
          <filter id="night-map" colorInterpolationFilters="sRGB">
            <feColorMatrix
              type="matrix"
              values="
            .38 -.55 -.38 0 .594
            .45 -.65 -.45 0 .73
            .50 -.73 -.50 0 .88
            0 0 0 1 0"
            />
          </filter>
        </svg>
        <MapContainer
          ref={setMap}
          center={india}
          zoom={4}
          zoomSnap={0.25}
          zoomControl={false}
          minZoom={3}
          trackResize={false}
          maxBoundsViscosity={1}
          worldCopyJump={false}
          maxZoom={18}
          scrollWheelZoom={expanded || full}
          attributionControl
        >
          <English track={route?.track} />
          {overlay && layer?.overlay === overlay && (
            <GeoJSON
              key={overlay}
              data={layer.data}
              interactive={false}
              style={{ color: overlay === 'tracks' ? '#999999' : '#ffac66', weight: 1.5, opacity: 0.72 }}
            />
          )}
          {(filters.junctions ? stations.filter((s) => s.junction && s.id !== landmark?.id) : [])
            .concat(landmark ? [landmark] : [])
            .map((s) => (
              <CircleMarker
                key={s.id}
                center={[s.point[1], s.point[0]]}
                radius={landmark === s ? 7 : 4}
                pathOptions={{ color: '#ff953a', fillOpacity: 1 }}
              >
                <Tooltip permanent={landmark === s}>{s.name} · OSM</Tooltip>
              </CircleMarker>
            ))}
          {visibleRoutes.map((r) => (
            <RoutePolyline
              key={r.routeId}
              route={r}
              dim={!!route && !highlight(r)}
              selected={highlight(r)}
              onSelect={() => choose(r)}
              onDetails={() => setModal('route')}
            />
          ))}
          {visiblePorts.map((p) => (
            <PortMarker
              key={p.portId + '-' + (route?.routeId ?? 'network') + compact}
              port={p}
              activity={activity.get(p.portCode)}
              routes={requests.routes.data}
              hideLabel={!!route && ![route.sourceCode, route.destinationCode].includes(p.portCode)}
              left={compact ? p.longitude !== west : visiblePorts.length > 1 && p.longitude === west}
              selected={selected === 'p' + p.portId}
              onSelect={() => {
                setFilters((old) => ({ ...old, only: false }))
                setSelected('p' + p.portId)
              }}
              onDetails={() => setModal('port')}
            />
          ))}
        </MapContainer>
        {map && (
          <Simulation
            map={map}
            routes={routes}
            ops={ops}
            filters={filters}
            mode={networkMode}
            setMode={setNetworkMode}
            full={full}
            setFull={setFull}
            focus={selected.startsWith('r') ? selected.slice(1) : ''}
            onPick={setSelected}
            reset={() => {
              setFilters(defaults)
              setSelected('')
              setNetworkMode('')
              fit([], [])
            }}
          />
        )}
        <div className="zoom-tools">
          <IconButton icon={Plus} label="Zoom in" onClick={() => map?.zoomIn()} />
          <IconButton icon={Minus} label="Zoom out" onClick={() => map?.zoomOut()} />
          <IconButton
            icon={Crosshair}
            label="Fit network"
            onClick={() => {
              setFilters(defaults)
              fit(validPorts, validRoutes)
            }}
          />
          <IconButton
            icon={RotateCcw}
            label="Reset India view"
            onClick={() => {
              setFilters(defaults)
              setSelected('')
              setNetworkMode('')
              fit([], [])
            }}
          />
        </div>
        {!filters.routes && !visiblePorts.length && !visibleRoutes.length && (
          <div className="map-message center">
            {ready ? 'No mapped records in this view' : 'Loading network…'}
          </div>
        )}
      </div>
      {expanded && route && (
        <div className="rail-panel">
          <div className="flex justify-between">
            <h3>{routeName(route)}</h3>
            <button className="text-link" onClick={() => choose(null)}>
              Clear selection
            </button>
          </div>
          {scenario ? (
            <Scenario entry={scenario} />
          ) : (
            <div className="actions">
              <Link
                className="btn small primary"
                to={
                  '/route-planner?from=' +
                  encodeURIComponent(route.sourceCode) +
                  '&to=' +
                  encodeURIComponent(route.destinationCode) +
                  '&mode=' +
                  encodeURIComponent(route.transportMode || '')
                }
              >
                Calculate estimates
              </Link>
            </div>
          )}
          <RouteFacts
            r={
              scenario
                ? {
                    ...route,
                    estimatedHours: best.hours,
                    estimatedCostINR: best.cost,
                  }
                : route
            }
            scenario={scenario}
          />
        </div>
      )}
      <div className="map-footer">
        <div className="map-legend">
          {ops.ready && (
            <>
              <span>
                <i style={{ background: '#f0f0f0', borderRadius: 2 }} />
                Warehouse stock records
              </span>
              <span>
                <i style={{ background: '#ff8a32' }} />
                Active shipment origin · no GPS
              </span>
              <b>{ops.demo ? 'Demo' : 'Operations'}</b>
            </>
          )}
          {types.map((t) => (
            <span key={t} className={t}>
              <i />
              {label(t)}
            </span>
          ))}
          {validRoutes.some((r) => r.geometry) && (
            <span>
              <i className="line-key" />
              Mapped geometry
            </span>
          )}
          <span>··· Schematic / terminal gap</span>
          {route && <span className="amber">Selected</span>}
          {filters.junctions && <span className="orange">Junction</span>}
        </div>
        {!expanded && !full && (
          <Link to="/map" className="text-link">
            Open map <ArrowUpRight size={15} />
          </Link>
        )}
      </div>
      {modal === 'layers' && (
        <Modal title="Map layers" close={close} variant="compact">
          <label>
            Base map
            <select value={base} onChange={(e) => setBase(e.target.value)}>
              <option value="">Match theme</option>
              <option value="night">English Dark Map</option>
              <option value="day">English Light Map</option>
            </select>
          </label>
          <label>
            Rail overlay
            <select
              value={overlay}
              onChange={(e) => {
                setLayerError(false)
                setOverlay(e.target.value)
              }}
            >
              <option value="">Off</option>
              <option value="tracks">Railway Network · regional</option>
              <option value="freight">Freight Corridors · OSM tags</option>
            </select>
          </label>
          {stations.length > 0 && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!filters.junctions}
                onChange={(e) => change({ junctions: e.target.checked })}
              />
              Nearby junctions
            </label>
          )}
          {route && (
            <label className="check">
              <input
                type="checkbox"
                checked={!!filters.only}
                onChange={(e) => change({ only: e.target.checked })}
              />
              Selected routes only
            </label>
          )}
          <label>
            Port type
            <Select
              label="All types"
              value={filters.type}
              options={types.map((t) => ({ label: label(t), value: t }))}
              onChange={(type) => change({ type })}
            />
          </label>
          <label>
            Transport mode
            <Select
              label="All modes"
              value={filters.mode}
              options={unique(routes.map((r) => r.transportMode))}
              onChange={(mode) => change({ mode })}
            />
          </label>
          {[
            ['active', 'Active routes only'],
            ['ports', 'Show port markers'],
            ['routes', 'Show route connections'],
          ].map(([key, text]) => (
            <label className="check" key={key}>
              <input
                type="checkbox"
                checked={filters[key]}
                onChange={(e) => change({ [key]: e.target.checked })}
              />
              {text}
            </label>
          ))}
          <div className="actions">
            <button
              className="btn"
              onClick={() => {
                setFilters(defaults)
                setOverlay('')
                setBase('')
              }}
            >
              Reset filters
            </button>
            <button
              className="btn primary"
              onClick={() => {
                fit(visiblePorts, visibleRoutes)
                close()
              }}
            >
              Apply view
            </button>
          </div>
        </Modal>
      )}
      {modal === 'search' && (
        <Modal title="Ports and nearby rail stations" close={close}>
          <SearchBar value={query} onChange={setQuery} placeholder="Port name, code or city" autoFocus />
          <div className="results">
            {ports
              .filter((p) => matches(query, p.portName, p.portCode, p.city))
              .map((p) => (
                <button
                  key={p.portId}
                  onClick={() => {
                    setFilters(defaults)
                    setSelected('p' + p.portId)
                    if (mapped(p)) {
                      fit([p], [])
                      close()
                    } else setModal('port')
                  }}
                >
                  {p.portName}
                  <small>{mapped(p) ? p.portCode : 'Location pending'}</small>
                </button>
              ))}
            {stations
              .filter((s) => matches(query, s.name, s.code))
              .map((s) => (
                <button
                  key={s.id}
                  onClick={() => {
                    setLandmark(s)
                    frame.current = () => map.setView([s.point[1], s.point[0]], 12, { animate: false })
                    frame.current()
                    close()
                  }}
                >
                  {s.name} · {s.code} <small>Rail landmark</small>
                </button>
              ))}
            {!stations.some((s) => matches(query, s.name, s.code)) &&
              !ports.some((p) => matches(query, p.portName, p.portCode, p.city)) && <p>No matching ports.</p>}
          </div>
        </Modal>
      )}
      {modal === 'port' && port && <PortDetails port={port} close={close} />}
      {modal === 'route' && route && <RouteDetails route={route} close={close} />}
    </Panel>
  )
}
