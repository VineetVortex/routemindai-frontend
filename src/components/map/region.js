export const bounds = [
  [0, 53],
  [45, 108],
]

export const indiaBounds = [
  [6, 67],
  [37.5, 98],
]

export const INDIA_BBOX = {
  minLon: 67,
  maxLon: 98,
  minLat: 6,
  maxLat: 37.5,
}

// Curated English-only water body labels for geographic context (no external tiles required).
export const WATER_LABELS = [
  { name: 'ARABIAN SEA', lon: 65.5, lat: 15.8, minZoom: 3, maxZoom: 7.75 },
  { name: 'BAY OF BENGAL', lon: 88.2, lat: 14.8, minZoom: 3, maxZoom: 7.75 },
  { name: 'INDIAN OCEAN', lon: 77.5, lat: 4.5, minZoom: 3, maxZoom: 6.75 },
  { name: 'ANDAMAN SEA', lon: 95.3, lat: 11.2, minZoom: 5, maxZoom: 8.5 },
  { name: 'LACCADIVE SEA', lon: 74.2, lat: 9.0, minZoom: 5.5, maxZoom: 8.5 },
]

// Major Indian metros shown cleanly at overview zooms (4 - 5.5).
export const TOP_METROS = new Set([
  'Delhi',
  'Mumbai',
  'Kolkata',
  'Chennai',
  'Bengaluru',
  'Hyderabad',
  'Ahmedabad',
  'Pune',
  'Jaipur',
])

// Secondary major Indian cities promoted cleanly at zoom 5 - 6.
export const REGIONAL_HUBS = new Set([
  'Surat',
  'Lucknow',
  'Kanpur',
  'Nagpur',
  'Patna',
  'Indore',
  'Bhopal',
  'Kochi',
  'Guwahati',
  'Coimbatore',
  'Vishakhapatnam',
  'Vadodara',
  'Ludhiana',
  'Amaravati',
  'Bhubaneswar',
  'Ranchi',
  'Raipur',
  'Thiruvananthapuram',
])

// Excluded from low-zoom "large state" labels because multi-enclave bbox span exaggerates area.
export const SMALL_ENCLAVE_STATES = new Set([
  'Puducherry',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Lakshadweep',
  'Chandigarh',
  'Delhi',
  'Goa',
  'Sikkim',
])

export function pointInRing(lon, lat, ring) {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]
    const [xj, yj] = ring[j]
    const intersects = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi
    if (intersects) inside = !inside
  }
  return inside
}

export function pointToSegmentDistance(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1
  const dy = y2 - y1
  const len2 = dx * dx + dy * dy
  const t = len2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy))
}

export function computeFeatureBounds(geometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates
  let minLon = 180
  let maxLon = -180
  let minLat = 90
  let maxLat = -90
  for (const polygon of polygons) {
    for (const [lon, lat] of polygon[0]) {
      if (lon < minLon) minLon = lon
      if (lon > maxLon) maxLon = lon
      if (lat < minLat) minLat = lat
      if (lat > maxLat) maxLat = lat
    }
  }
  const span = Math.sqrt(Math.max(0, maxLon - minLon) * Math.max(0, maxLat - minLat))
  return { minLon, maxLon, minLat, maxLat, span }
}

export function createIndiaLandMatcher(stateFeatures, toleranceDeg = 0.02) {
  const indexed = stateFeatures.map((feature) => ({
    bounds: computeFeatureBounds(feature.geometry),
    polygons:
      feature.geometry.type === 'Polygon' ? [feature.geometry.coordinates] : feature.geometry.coordinates,
  }))

  return function isInsideIndia(lon, lat) {
    if (
      lon < INDIA_BBOX.minLon - toleranceDeg ||
      lon > INDIA_BBOX.maxLon + toleranceDeg ||
      lat < INDIA_BBOX.minLat - toleranceDeg ||
      lat > INDIA_BBOX.maxLat + toleranceDeg
    ) {
      return false
    }
    for (const entry of indexed) {
      const b = entry.bounds
      if (
        lon < b.minLon - toleranceDeg ||
        lon > b.maxLon + toleranceDeg ||
        lat < b.minLat - toleranceDeg ||
        lat > b.maxLat + toleranceDeg
      ) {
        continue
      }
      for (const polygon of entry.polygons) {
        if (pointInRing(lon, lat, polygon[0])) {
          let inHole = false
          for (let h = 1; h < polygon.length; h++) {
            if (pointInRing(lon, lat, polygon[h])) {
              inHole = true
              break
            }
          }
          if (!inHole) return true
        }
        // Small coastal tolerance (e.g. Kochi & Kozhikode lie ~0.004 deg offshore of simplified polygons).
        const outer = polygon[0]
        for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
          if (pointToSegmentDistance(lon, lat, outer[j][0], outer[j][1], outer[i][0], outer[i][1]) <= toleranceDeg) {
            return true
          }
        }
      }
    }
    return false
  }
}

export function geometryTouchesIndia(geometry) {
  const coords =
    geometry.type === 'LineString'
      ? geometry.coordinates
      : geometry.type === 'MultiLineString'
        ? geometry.coordinates.flat()
        : []
  return coords.some(
    ([lon, lat]) =>
      lon >= INDIA_BBOX.minLon &&
      lon <= INDIA_BBOX.maxLon &&
      lat >= INDIA_BBOX.minLat &&
      lat <= INDIA_BBOX.maxLat,
  )
}
