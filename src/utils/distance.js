export function haversine(a, b) {
  const valid = (p) =>
    Array.isArray(p) &&
    Number.isFinite(p[0]) &&
    Number.isFinite(p[1]) &&
    Math.abs(p[0]) <= 180 &&
    Math.abs(p[1]) <= 90
  if (!valid(a) || !valid(b)) return null
  const k = Math.PI / 180
  return (
    12742.0176 *
    Math.asin(
      Math.sqrt(
        Math.min(
          1,
          Math.sin(((b[1] - a[1]) * k) / 2) ** 2 +
            Math.cos(a[1] * k) * Math.cos(b[1] * k) * Math.sin(((b[0] - a[0]) * k) / 2) ** 2,
        ),
      ),
    )
  )
}
export function lengthKm(g) {
  const lines =
    g?.type === 'LineString' ? [g.coordinates] : g?.type === 'MultiLineString' ? g.coordinates : null
  if (!Array.isArray(lines) || !lines.length) return null
  let sum = 0
  for (const line of lines) {
    if (!Array.isArray(line) || line.length < 2) return null
    for (let i = 1; i < line.length; i++) {
      const d = haversine(line[i - 1], line[i])
      if (d == null) return null
      sum += d
    }
  }
  return sum
}
export const km = (n) => (Number.isFinite(n) ? n.toFixed(2) + ' km' : 'Unavailable')
