import { haversine } from '../utils/distance.js'
export function distances(line) {
  const sums = [0]
  for (let i = 1; i < line.length; i++) sums.push(sums[i - 1] + haversine(line[i - 1], line[i]))
  return sums
}
export function position(line, sums, d) {
  let i = 1
  while (i < line.length - 1 && sums[i] < d) i++
  const f = Math.max(0, Math.min(1, (d - sums[i - 1]) / (sums[i] - sums[i - 1] || 1)))
  return { i, point: line[i].map((x, j) => line[i - 1][j] + (x - line[i - 1][j]) * f) }
}
export function intersects(nodes, closed) {
  if (!Array.isArray(nodes) || !Array.isArray(closed) || !closed.length) return false
  const blocked = closed.map(String)
  return nodes.some((raw, i) => {
    const n = String(raw)
    if (blocked.length === 1) return n === blocked[0]
    const next = i + 1 < nodes.length ? String(nodes[i + 1]) : null
    return (n === blocked[0] && next === blocked[1]) || (n === blocked[1] && next === blocked[0])
  })
}
