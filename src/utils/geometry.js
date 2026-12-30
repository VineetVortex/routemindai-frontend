import data from '../rail.json' with { type: 'json' }
import { haversine, lengthKm } from './distance.js'

const tracks = data.features.map((f) => ({ ...f, length: lengthKm(f.geometry) }))
export function enrich(r) {
  const ends = ['source', 'destination'].map((k) => [r[k + 'Longitude'], r[k + 'Latitude']])
  const direct = haversine(...ends)
  const f =
    r.transportMode === 'RAIL' &&
    tracks.find(
      ({ properties: p }) =>
        p.source === r.sourceCode &&
        p.destination === r.destinationCode &&
        p.ends.every((a, i) => haversine(a, ends[i]) === 0),
    )
  const candidate = r.geometry
  const reviewed = !!(
    r.geometryVerified === true &&
    r.geometrySource &&
    lengthKm(candidate) > 0 &&
    (candidate.type === 'LineString' ||
      candidate.coordinates.every((line, i, lines) => !i || haversine(lines[i - 1].at(-1), line[0]) === 0))
  )
  const geometry = reviewed ? r.geometry : f?.geometry
  const length = reviewed ? lengthKm(geometry) : f?.length
  const supplied = Number.isFinite(r.distanceKm) && r.distanceKm > 0
  const distanceSource = supplied
    ? r.distanceVerified
      ? 'VERIFIED'
      : 'REPORTED'
    : length
      ? reviewed
        ? 'GEOMETRY'
        : 'RAIL_NETWORK'
      : direct > 0
        ? 'HAVERSINE'
        : 'UNAVAILABLE'
  return {
    ...r,
    geometryVerified: reviewed,
    geometry,
    track: reviewed ? null : f?.properties,
    distanceSource,
    km: supplied ? r.distanceKm : length || (direct > 0 ? direct : null),
    quality: reviewed
      ? 'Verified freight route'
      : f
        ? 'Computed railway network path'
        : direct != null
          ? 'Schematic connection · no verified path'
          : 'Geometry unavailable',
  }
}
export const method = {
  VERIFIED: 'Verified',
  REPORTED: 'Reported by API',
  RAIL_NETWORK: 'OSM track length',
  GEOMETRY: 'Geometry length',
  HAVERSINE: 'Straight-line (Haversine)',
  UNAVAILABLE: 'Unavailable',
}
