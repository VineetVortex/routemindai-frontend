export const label = value => String(value || 'Unknown').toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase())
export const unique = values => [...new Set(values.filter(Boolean))].sort()
export const matches = (query, ...values) => values.join(' ').toLowerCase().includes(query.trim().toLowerCase())
export const connected = (routes, code) => routes.filter(r => r.sourceCode === code || r.destinationCode === code)
export const routeName = r => r.sourcePort + ' → ' + r.destinationPort
export const modeName = r => label(r.transportMode)
export const hasPoint = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180
export const mapped = p => hasPoint(p.latitude, p.longitude)
export const drawable = r => hasPoint(r.sourceLatitude, r.sourceLongitude) && hasPoint(r.destinationLatitude, r.destinationLongitude)
export const linePoints = r => r.geometry ? (r.geometry.type==='LineString'?r.geometry.coordinates:r.geometry.coordinates.flat()).map(([x,y])=>[y,x]) : [[r.sourceLatitude, r.sourceLongitude], [r.destinationLatitude, r.destinationLongitude]]
export const coordinates = p => mapped(p) ? p.latitude.toFixed(6) + ', ' + p.longitude.toFixed(6) : 'Location pending'
export const distance = r => r.distanceKm == null ? 'Not available' : Number(r.distanceKm).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' km'
export const duration = r => r.estimatedHours == null ? 'Not available' : Number(r.estimatedHours).toLocaleString('en-IN', { maximumFractionDigits: 2 }) + ' h'
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
export const money = amount => amount == null || !Number.isFinite(Number(amount)) ? 'Not available' : rupees.format(Number(amount))
export const timestamp = date => date ? date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' IST' : 'No successful refresh'
export const healthy = h => h?.status === 'HEALTHY' && h.backend === 'UP' && h.database === 'CONNECTED'

export function distribution(items, key) {
  const counts = new Map()
  for (const item of items) {
    const name = key(item) || 'Unknown'
    counts.set(name, (counts.get(name) || 0) + 1)
  }
  return [...counts].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
}
