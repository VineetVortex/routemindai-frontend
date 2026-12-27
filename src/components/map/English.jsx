import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import data from '../../india.json'
import rail from '../../rail.json'
import {
  computeFeatureBounds,
  createIndiaLandMatcher,
  geometryTouchesIndia,
  REGIONAL_HUBS,
  SMALL_ENCLAVE_STATES,
  TOP_METROS,
  WATER_LABELS,
} from './region'
import './map.css'

// Module-level promise cache so navigating across /demo, /map, /route-planner, /compare
// never re-fetches multi-MB local GeoJSON layers repeatedly.
const jsonCache = new Map()

function fetchGeoJsonCached(url) {
  if (!jsonCache.has(url)) {
    const promise = fetch(url, { cache: 'force-cache' })
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status + ' loading ' + url)
        return res.json()
      })
      .catch((err) => {
        jsonCache.delete(url)
        throw err
      })
    jsonCache.set(url, promise)
  }
  return jsonCache.get(url)
}

// Pre-split rivers once at module scope: Indian-region rivers vs muted surrounding rivers.
const INDIA_RIVERS = {
  type: 'GeometryCollection',
  geometries: data.rivers_lake_centerlines.geometries.filter(geometryTouchesIndia),
}
const OUTER_RIVERS = {
  type: 'GeometryCollection',
  geometries: data.rivers_lake_centerlines.geometries.filter((g) => !geometryTouchesIndia(g)),
}

// Pre-collect unique major junctions from local rail.json so non-selected views also show rail context.
const DEFAULT_JUNCTIONS = [
  ...new Map(
    rail.features
      .flatMap((f) => f.properties?.stops || [])
      .filter((s) => s.junction && Array.isArray(s.point))
      .map((s) => [s.id || s.name, s]),
  ).values(),
]

function isLightMode(container) {
  const mapArea = container.closest('.map-area')
  if (mapArea?.classList.contains('day')) return true
  if (mapArea?.classList.contains('night')) return false
  return document.documentElement.getAttribute('data-theme') === 'light'
}

function estimateLabelBox(point, text, kind) {
  let charWidth = 6.2
  let height = 16
  let extraWidth = 8
  let padX = 6
  let padY = 3

  if (kind === 'water') {
    charWidth = 7.4
    height = 16
    padX = 8
    padY = 4
  } else if (kind === 'state') {
    charWidth = 6.9
    height = 15
    padX = 6
    padY = 3
  } else if (kind === 'metro') {
    charWidth = 6.8
    height = 18
    extraWidth = 14
    padX = 7
    padY = 4
  } else if (kind === 'station') {
    charWidth = 6.0
    height = 19
    extraWidth = 14
    padX = 5
    padY = 3
  } else if (kind === 'station-minor') {
    charWidth = 5.6
    height = 16
    extraWidth = 12
    padX = 4
    padY = 2
  }

  const width = Math.ceil(text.length * charWidth + extraWidth)
  return {
    left: point.x - width / 2 - padX,
    right: point.x + width / 2 + padX,
    top: point.y - height / 2 - padY,
    bottom: point.y + height / 2 + padY,
    width,
    height,
  }
}

function boxesOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
}

function buildReservedZones(size, showRailLegend) {
  const zones = [
    // Top-left zoom controls (.zoom-tools)
    { left: 0, right: size.x < 500 ? 60 : 72, top: 0, bottom: size.x < 500 ? 168 : 182 },
    // Bottom-left scale bar
    { left: 0, right: 145, top: size.y - 42, bottom: size.y },
    // Bottom-right attribution
    { left: Math.max(0, size.x - 270), right: size.x, top: size.y - 34, bottom: size.y },
  ]
  if (showRailLegend) {
    zones.push({ left: Math.max(0, size.x - 185), right: size.x, top: 0, bottom: 52 })
  }
  return zones
}

function ensurePane(map, name, zIndex) {
  const pane = map.getPane(name) || map.createPane(name)
  pane.style.zIndex = zIndex
  pane.style.pointerEvents = 'none'
  return pane
}

function createFreightLegendControl() {
  const control = L.control({ position: 'topright' })
  control.onAdd = () => {
    const el = L.DomUtil.create('div', 'map-freight-key')
    el.setAttribute('aria-label', 'Overlay rail legend')
    el.innerHTML =
      '<span><i class="swatch-rail"></i>Rail network (OSM)</span>' +
      '<span><i class="swatch-freight"></i>Freight corridor (OSM)</span>'
    return el
  }
  return control
}

export default function English({ track, destination }) {
  const selected = track || rail.features.find((f) => f.properties.destination === destination)?.properties
  const selectedRef = useRef(selected)
  const drawRef = useRef(null)
  const map = useMap()

  useEffect(() => {
    selectedRef.current = selected
    drawRef.current?.()
  }, [selected])

  useEffect(() => {
    ensurePane(map, 'terrain', 210)
    ensurePane(map, 'india-focus', 220)
    ensurePane(map, 'rivers', 225)
    ensurePane(map, 'state-borders', 228)
    ensurePane(map, 'rail-context', 235)
    ensurePane(map, 'map-labels', 250)

    let active = true
    let statesMeta = []
    let insideIndia = null
    let stateHaloLayer = null
    let stateFillLayer = null
    let stateCasingLayer = null
    let stateLineLayer = null
    let tracksLayer = null
    let freightLayer = null
    let tracksLoading = false
    let freightLoading = false
    let legendShown = false

    const contextGroup = L.layerGroup().addTo(map)
    const railGroup = L.layerGroup().addTo(map)
    const labelsGroup = L.layerGroup().addTo(map)
    const scale = L.control.scale({ imperial: false }).addTo(map)
    const freightLegend = createFreightLegendControl()
    const railCanvas = L.canvas({ pane: 'rail-context', padding: 0.4 })

    const land = L.geoJSON(data.land, {
      pane: 'terrain',
      interactive: false,
      style: { className: 'shore', weight: 0.9, fillOpacity: 1 },
      attribution:
        '<a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://projects.datameet.org/maps/states/">DataMeet</a> <a href="https://creativecommons.org/licenses/by/2.5/in/">CC BY 2.5 IN</a> · © <a href="https://www.openstreetmap.org/copyright">OSM contributors</a>',
    }).addTo(map)

    const outerRivers = L.geoJSON(OUTER_RIVERS, {
      pane: 'rivers',
      interactive: false,
      style: { className: 'river-outer', weight: 0.8 },
    }).addTo(map)

    const indiaRivers = L.geoJSON(INDIA_RIVERS, {
      pane: 'rivers',
      interactive: false,
      style: { className: 'river', weight: 1.15 },
    }).addTo(map)

    function applyZoomStyles() {
      const zoom = map.getZoom()
      const light = isLightMode(map.getContainer())

      indiaRivers.setStyle({ weight: zoom < 5.5 ? 0.9 : zoom < 8 ? 1.3 : 1.75 })
      outerRivers.setStyle({ weight: zoom < 5.5 ? 0.6 : 0.85 })
      stateHaloLayer?.setStyle({ weight: zoom < 5.5 ? 4.5 : zoom < 8 ? 6 : 7.5 })
      stateFillLayer?.setStyle({ weight: zoom < 5.5 ? 1.1 : 1.45 })
      stateCasingLayer?.setStyle({ weight: zoom < 5.5 ? 1.9 : zoom < 8 ? 2.4 : 2.9 })
      stateLineLayer?.setStyle({
        weight: zoom < 5.5 ? 0.8 : zoom < 8 ? 1.1 : 1.45,
        dashArray: zoom >= 8 ? '5 4' : '4 3',
      })
      tracksLayer?.setStyle({
        color: light ? '#647d94' : '#7f9cb5',
        weight: zoom >= 11 ? 1.35 : 0.95,
        opacity: light ? 0.56 : 0.52,
      })
      freightLayer?.setStyle({
        color: light ? '#b832d1' : '#e278ff',
        weight: zoom >= 11 ? 2.3 : 1.7,
        opacity: light ? 0.78 : 0.82,
        dashArray: zoom >= 11 ? '7 5' : '5 4',
      })
    }

    function ensureRegionalRail(zoom) {
      if (zoom >= 8.5) {
        if (!tracksLayer && !tracksLoading) {
          tracksLoading = true
          fetchGeoJsonCached('/tracks.geojson')
            .then((geojson) => {
              if (!active) return
              tracksLayer = L.geoJSON(geojson, {
                interactive: false,
                renderer: railCanvas,
                style: { weight: 0.95, color: '#7f9cb5', opacity: 0.52 },
              })
              applyZoomStyles()
              draw()
            })
            .catch(() => {
              tracksLoading = false
            })
        }
        if (!freightLayer && !freightLoading) {
          freightLoading = true
          fetchGeoJsonCached('/freight.geojson')
            .then((geojson) => {
              if (!active) return
              freightLayer = L.geoJSON(geojson, {
                interactive: false,
                renderer: railCanvas,
                style: { weight: 1.7, color: '#e278ff', opacity: 0.82, dashArray: '5 4' },
              })
              applyZoomStyles()
              draw()
            })
            .catch(() => {
              freightLoading = false
            })
        }
      }

      if (tracksLayer) {
        if (zoom >= 8.5) railGroup.addLayer(tracksLayer)
        else railGroup.removeLayer(tracksLayer)
      }
      if (freightLayer) {
        if (zoom >= 8.5) {
          railGroup.addLayer(freightLayer)
          if (!legendShown) {
            freightLegend.addTo(map)
            legendShown = true
          }
        } else {
          railGroup.removeLayer(freightLayer)
          if (legendShown) {
            freightLegend.remove()
            legendShown = false
          }
        }
      }
    }

    function draw() {
      if (!active) return
      labelsGroup.clearLayers()
      const zoom = map.getZoom()
      const size = map.getSize()
      if (size.x < 100 || size.y < 100) return

      applyZoomStyles()
      ensureRegionalRail(zoom)

      const bounds = map.getBounds()
      const taken = buildReservedZones(size, legendShown)
      const current = selectedRef.current

      // Reserve route endpoints with generous padding so labels never collide with port pins/tooltips.
      for (const [lon, lat] of current?.ends || []) {
        if (!bounds.contains([lat, lon])) continue
        const p = map.latLngToContainerPoint([lat, lon])
        taken.push({
          left: p.x - 68,
          right: p.x + 68,
          top: p.y - 26,
          bottom: p.y + 26,
        })
      }

      function tryPlaceLabel(text, lon, lat, kind) {
        if (!text || !/^[\p{Script=Latin}0-9 .&'()-]+$/u.test(text)) return false
        if (!bounds.contains([lat, lon])) return false
        const p = map.latLngToContainerPoint([lat, lon])
        const box = estimateLabelBox(p, text, kind)
        if (box.left < 6 || box.right > size.x - 6 || box.top < 6 || box.bottom > size.y - 6) return false
        if (taken.some((existing) => boxesOverlap(box, existing))) return false
        taken.push(box)

        const el = document.createElement('span')
        el.textContent = text
        el.className = kind
        labelsGroup.addLayer(
          L.marker([lat, lon], {
            interactive: false,
            keyboard: false,
            pane: 'map-labels',
            icon: L.divIcon({
              className: 'town',
              html: el,
              iconSize: [box.width, box.height],
              iconAnchor: [box.width / 2, box.height / 2],
            }),
          }),
        )
        return true
      }

      // 1. Highest-priority dynamic labels: key junctions & stations on selected track (or rail.json).
      const stationPool = current?.stops || (zoom >= 6.5 ? DEFAULT_JUNCTIONS : [])
      const junctions = stationPool.filter((s) => s.junction && Array.isArray(s.point))
      const minorStops = current?.stops
        ? current.stops.filter((s) => !s.junction && Array.isArray(s.point))
        : []

      if (zoom >= 5.5) {
        for (const s of junctions) {
          const shortName = s.name.replace(/ Junction$/i, ' Jn')
          tryPlaceLabel(shortName, s.point[0], s.point[1], 'station')
        }
      }

      if (zoom >= 8.5) {
        for (const s of minorStops) {
          const shortName = s.name.replace(/ Junction$/i, ' Jn')
          tryPlaceLabel(shortName, s.point[0], s.point[1], 'station-minor')
        }
      }

      // 2. Cities strictly within India (point-in-polygon against verified DataMeet states.json).
      // Fallback bbox only briefly before states.json finishes loading.
      const indianCities = data.cities
        .filter(([name, lon, lat]) => {
          if (name === 'New Delhi') return false // Avoid colliding directly with Delhi.
          if (insideIndia) return insideIndia(lon, lat)
          return lon >= 68 && lon <= 97 && lat > 7.5 && lat < 35.5
        })
        .sort((a, b) => (b[3] || 0) - (a[3] || 0))

      const placedCities = new Set()

      // Top Indian metros (zoom >= 3)
      for (const [name, lon, lat] of indianCities) {
        if (!TOP_METROS.has(name)) continue
        if (tryPlaceLabel(name, lon, lat, 'metro')) placedCities.add(name)
      }

      // Regional Indian hubs (zoom 5 - 5.5+) and pop-scaled cities (zoom >= 5.5)
      if (zoom >= 5) {
        const popThreshold = zoom < 5.5 ? 2500000 : zoom < 8.5 ? 1600000 / 2 ** (zoom - 5.5) : 0
        for (const [name, lon, lat, pop] of indianCities) {
          if (placedCities.has(name) || TOP_METROS.has(name)) continue
          const allow =
            zoom < 5.5 ? REGIONAL_HUBS.has(name) && (pop || 0) >= 1500000 : (pop || 0) >= popThreshold
          if (!allow) continue
          const kind = REGIONAL_HUBS.has(name) && zoom < 7 ? 'metro' : 'city'
          tryPlaceLabel(name, lon, lat, kind)
        }
      }

      // 3. Verified DataMeet state names (scale-dependent, largest states first).
      if (statesMeta.length && zoom < 9) {
        const visibleStates = statesMeta.filter((s) => {
          if (zoom < 5.5) return !SMALL_ENCLAVE_STATES.has(s.name) && s.span >= 4.7
          if (zoom < 7.25) return !SMALL_ENCLAVE_STATES.has(s.name) || s.span >= 2.3
          return true
        })
        for (const s of visibleStates) {
          tryPlaceLabel(s.name, s.center[0], s.center[1], 'state')
        }
      }

      // 4. Subtle italicized water body labels for geographic context.
      for (const w of WATER_LABELS) {
        if (zoom < w.minZoom || zoom > w.maxZoom) continue
        tryPlaceLabel(w.name, w.lon, w.lat, 'water')
      }
    }

    function resize() {
      const { x, y } = map.getSize()
      if (x < 100 || y < 100) return
      const zoom = Math.log2(Math.min((x - 36) / 22.1, (y - 48) / 24.9))
      map.setMinZoom(Math.max(3, Math.min(5, Math.floor(zoom * 4) / 4 - 0.25)))
    }

    // Re-style canvas layers automatically when theme toggles between dark/light.
    const themeObserver = new MutationObserver(() => {
      if (active) applyZoomStyles()
    })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    const mapArea = map.getContainer().closest('.map-area')
    if (mapArea) {
      themeObserver.observe(mapArea, { attributes: true, attributeFilter: ['class'] })
    }

    fetchGeoJsonCached('/states.json')
      .then((geojson) => {
        if (!active) return
        insideIndia = createIndiaLandMatcher(geojson.features, 0.02)
        statesMeta = geojson.features
          .filter((f) => f.properties?.name && Array.isArray(f.properties?.center))
          .map((f) => ({
            name: f.properties.name,
            center: f.properties.center,
            span: computeFeatureBounds(f.geometry).span,
          }))
          .sort((a, b) => b.span - a.span)

        stateHaloLayer = L.geoJSON(geojson, {
          pane: 'india-focus',
          interactive: false,
          style: { className: 'india-halo', weight: 4.5, fill: false },
        }).addTo(contextGroup)

        stateFillLayer = L.geoJSON(geojson, {
          pane: 'india-focus',
          interactive: false,
          style: { className: 'india-fill', weight: 1.1, fillOpacity: 0.94 },
        }).addTo(contextGroup)

        stateCasingLayer = L.geoJSON(geojson, {
          pane: 'state-borders',
          interactive: false,
          style: { className: 'state-casing', weight: 2.1, fill: false },
        }).addTo(contextGroup)

        stateLineLayer = L.geoJSON(geojson, {
          pane: 'state-borders',
          interactive: false,
          style: { className: 'state-line', weight: 0.9, fill: false, dashArray: '4 3' },
        }).addTo(contextGroup)

        draw()
      })
      .catch(() => {
        if (active) console.warn('State layer unavailable')
      })

    drawRef.current = draw
    resize()
    draw()
    map.on('moveend zoomend', draw).on('resize', resize)

    return () => {
      active = false
      drawRef.current = null
      themeObserver.disconnect()
      if (legendShown) freightLegend.remove()
      map.off('moveend zoomend', draw).off('resize', resize)
      ;[contextGroup, railGroup, labelsGroup, land, outerRivers, indiaRivers, scale].forEach((layer) =>
        layer.remove(),
      )
    }
  }, [map])

  return null
}
