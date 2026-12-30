import { useState, useEffect, useMemo } from 'react'
import { useMap, MapContainer, Polyline, CircleMarker, Tooltip } from 'react-leaflet'
import English from './English'
import { bounds } from './region'

const flip = ([x, y]) => [y, x]
const validCoord = (p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1])

function ResizePaths({ lines }) {
  const map = useMap()
  useEffect(() => {
    const flat = lines.flat()
    if (!flat.length) return
    const observer = new ResizeObserver(() => {
      const el = map.getContainer()
      if (el.clientWidth < 120 || el.clientHeight < 120) return
      map.invalidateSize({ animate: false })
      map.fitBounds(flat, { padding: [42, 46], animate: false })
    })
    observer.observe(map.getContainer())
    return () => observer.disconnect()
  }, [map, lines])
  return null
}

function sameGeometry(a, b) {
  if (!a?.nodeIds?.length || !b?.nodeIds?.length) return false
  if (a.nodeIds.length !== b.nodeIds.length) return false
  for (let i = 0; i < a.nodeIds.length; i++) {
    if (String(a.nodeIds[i]) !== String(b.nodeIds[i])) return false
  }
  return true
}

export default function RailView({ paths, simulation, impact, affected }) {
  const [frame, set] = useState(0)
  const safePaths = useMemo(() => (Array.isArray(paths) ? paths.filter((p) => p?.line?.length) : []), [paths])
  const first = safePaths[0],
    revised = impact ? safePaths[1] : null,
    n = first?.trace?.length || 0
  useEffect(() => {
    if (impact || !frame || frame >= n) return
    const t = setTimeout(() => set((f) => Math.min(n, f + Math.ceil(n / 50))), 75)
    return () => clearTimeout(t)
  }, [frame, n, impact])
  const lines = useMemo(() => safePaths.map((r) => r.line.filter(validCoord).map(flip)), [safePaths])
  const safeAffected = useMemo(
    () => (Array.isArray(affected) ? affected.filter(validCoord) : []),
    [affected],
  )
  const isSameTrack = Boolean(impact && first && revised && sameGeometry(first, revised))
  const statPath = revised || first
  const mapKey = useMemo(
    () =>
      (impact ? 'impact:' : 'base:') +
      safePaths
        .map((p) =>
          [
            Number.isFinite(p.km) ? p.km.toFixed(3) : 'x',
            p.nodeIds?.length || 0,
            p.nodeIds?.[0] ?? '',
            p.nodeIds?.at(-1) ?? '',
          ].join('-'),
        )
        .join('|'),
    [impact, safePaths],
  )

  if (!first?.line || !lines[0]?.length) return simulation ? <strong>Simulation</strong> : null

  return (
    <section className="stack pad replay">
      <strong>{simulation ? 'SIMULATION · ' : ''}Computed OSM tracks · freight access unverified</strong>
      <div className="map-area">
        <MapContainer
          key={mapKey}
          bounds={lines.flat()}
          maxZoom={16}
          minZoom={3}
          maxBounds={bounds}
          maxBoundsViscosity={1}
          boundsOptions={{ padding: [40, 42] }}
          zoomSnap={0.25}
          scrollWheelZoom={false}
        >
          <English destination={first.codes?.at(-1)} />
          <ResizePaths lines={lines} />
          {!impact &&
            frame > 0 &&
            (first.trace || [])
              .slice(0, frame)
              .map(([a, b], i) => (
                <Polyline key={'trace' + i} positions={[flip(a), flip(b)]} color="#ffb06a" weight={4} />
              ))}
          {(impact || !frame || frame >= n) &&
            lines.map((line, i) => {
              const isOriginal = impact && i === 0
              const isRevised = impact && i > 0
              const color = impact
                ? isRevised
                  ? '#16c784'
                  : '#919191'
                : ['#ff8a32', '#d3b798', '#ad9075'][i] || '#ad9075'
              const weight = impact ? (isOriginal ? (isSameTrack ? 8 : 6) : 4) : i ? 3 : 5
              const dashArray = impact ? (isOriginal ? '8 6' : undefined) : i ? '9 7' : undefined
              const tipLabel = impact
                ? (isOriginal ? 'Original route' : 'Recalculated route') +
                  ' · ' +
                  safePaths[i].km.toFixed(2) +
                  ' km' +
                  (isSameTrack && isRevised ? ' (same track remains optimal)' : '')
                : (i === 0 ? 'Best path' : 'Alternative ' + i) + ' · ' + safePaths[i].km.toFixed(2) + ' km'
              return (
                <Polyline
                  key={i}
                  positions={line}
                  color={color}
                  weight={weight}
                  opacity={isOriginal ? 0.92 : 0.96}
                  dashArray={dashArray}
                >
                  <Tooltip sticky>{tipLabel}</Tooltip>
                </Polyline>
              )
            })}
          {safeAffected.length === 2 && (
            <Polyline positions={safeAffected.map(flip)} color="#ef4444" weight={7} opacity={0.95}>
              <Tooltip sticky>Affected segment (closed)</Tooltip>
            </Polyline>
          )}
          {safeAffected.map((p, idx) => (
            <CircleMarker
              key={p.join(',') + '-' + idx}
              center={flip(p)}
              color="#ef4444"
              fillColor="#ef4444"
              fillOpacity={safeAffected.length === 1 ? 0.45 : 0.8}
              weight={3}
              radius={safeAffected.length === 1 ? 10 : 8}
            >
              <Tooltip>
                {safeAffected.length === 1 ? 'Disrupted junction / terminal' : 'Closed segment endpoint'}
              </Tooltip>
            </CircleMarker>
          ))}
          {[lines[0][0], lines[0].at(-1)].map((p, i) => (
            <CircleMarker
              key={i}
              center={p}
              radius={7}
              fillColor={i ? '#ed942a' : '#b44900'}
              fillOpacity={1}
              color="#ffffff"
              weight={2}
            >
              <Tooltip permanent direction={i ? 'bottom' : 'top'}>
                {first.codes?.[i] || (i ? 'DST' : 'SRC')}
              </Tooltip>
            </CircleMarker>
          ))}
        </MapContainer>
      </div>
      <div className="rail-legend" aria-label="Map legend">
        {impact ? (
          <>
            <span>
              <i className="swatch swatch-original" />
              Original route
            </span>
            <span>
              <i className="swatch swatch-affected" />
              Affected {safeAffected.length === 2 ? 'segment' : 'location'}
            </span>
            <span>
              <i className="swatch swatch-revised" />
              {revised ? (isSameTrack ? 'Recalculated (same track)' : 'Alternative / recalculated') : 'No feasible detour'}
            </span>
          </>
        ) : (
          <>
            <span>
              <i className="swatch swatch-best" />
              Best route
            </span>
            {safePaths.length > 1 && (
              <span>
                <i className="swatch swatch-alt" />
                Alternatives
              </span>
            )}
          </>
        )}
        <span>
          <i className="swatch swatch-src" />
          Source ({first.codes?.[0] || 'Origin'})
        </span>
        <span>
          <i className="swatch swatch-dst" />
          Destination ({first.codes?.at(-1) || 'Dest'})
        </span>
      </div>
      <div className="actions rail-meta">
        {!impact && (
          <button className="btn small" onClick={() => set(1)}>
            Replay {first.algorithm}
          </button>
        )}
        {statPath?.stats && (
          <span className="rail-stats">
            {statPath.algorithm} · {statPath.stats.visited?.toLocaleString('en-IN')} visited /{' '}
            {statPath.stats.totalNodes?.toLocaleString('en-IN')} nodes ·{' '}
            {statPath.stats.explored?.toLocaleString('en-IN')} explored /{' '}
            {statPath.stats.totalEdges?.toLocaleString('en-IN')} directed edges ·{' '}
            {statPath.stats.ms?.toFixed(1)} ms
            {!impact ? ' · ' + (safePaths.length - 1) + ' alternatives' : ''}
          </span>
        )}
      </div>
      <p className="rail-caption">
        {impact
          ? isSameTrack
            ? 'Original dashed grey track sits beneath the green recalculated track because the same route remains optimal under this uniform penalty.'
            : 'Recomputed with temporary restrictions against the isolated disruption scenario.'
          : 'Amber best · cyan / violet alternatives. Replay shows every 150th settled node and its incoming edge in pink. Uniform charges and speed make shorter paths cheaper or tied and faster when simulated.'}
      </p>
    </section>
  )
}
