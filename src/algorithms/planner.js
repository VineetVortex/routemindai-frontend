import { search } from './search.js'
import { estimate, eta } from '../utils/estimate.js'
export function plan(ports, routes, a) {
  const points = new Map(ports.map((p) => [p.portCode, [p.longitude, p.latitude]]))
  if (!points.has(a.from) || !points.has(a.to) || a.from === a.to) throw Error('Choose two distinct ports.')
  if (a.tonnes != null && (!Number.isFinite(Number(a.tonnes)) || Number(a.tonnes) <= 0))
    throw Error('Enter a positive weight.')
  const algorithm = a.algorithm === 'Auto' ? 'A*' : a.algorithm
  const metrics = ['km', 'cost', 'hours']
  const weights = metrics.map((k) => (a.priority === 'balanced' ? Number(a[k]) : Number(k === a.priority)))
  const total = weights.reduce((x, y) => x + y, 0)
  if (weights.some((n) => !Number.isFinite(n) || n < 0) || !(total > 0))
    throw Error('Choose positive preference weights.')
  const edges = routes
    .filter((r) => r.isActive && (!a.mode || a.mode === r.transportMode))
    .map((r) => {
      const sim = estimate(r.km, a)
      return {
        from: r.sourceCode,
        to: r.destinationCode,
        id: r.routeId,
        mode: r.transportMode,
        source: r.distanceSource,
        km: r.km,
        cost: a.pricing ? sim.cost : r.estimatedCostINR,
        hours: a.timing ? sim.hours : r.estimatedHours,
        parts: a.pricing ? sim.parts : null,
      }
    })
  const scales = metrics.map(
    (k) => edges.reduce((m, e) => Math.max(m, Number.isFinite(e[k]) ? e[k] : 0), 0) || 1,
  )
  for (const e of edges) {
    if (metrics.some((k, i) => weights[i] && (!Number.isFinite(e[k]) || e[k] < 0))) continue
    e.weight =
      a.priority === 'balanced'
        ? weights.reduce((s, w, i) => (w ? s + ((w / total) * e[metrics[i]]) / scales[i] : s), 0)
        : e[a.priority]
  }
  const run = (blocked) => search(edges, points, a.from, a.to, algorithm, blocked)
  const first = run()
  if (!first) {
    const possible = search(
      edges.map((e) => ({ ...e, weight: 1 })),
      points,
      a.from,
      a.to,
    )
    throw Error(
      possible
        ? 'Required metric unavailable. Supply rates or speed, or choose another priority.'
        : 'No active directed connection for this selection.',
    )
  }
  // Yen's loopless paths on the smaller service graph.
  const accepted = [first],
    queue = new Map()
  const key = (p) => p.map((e) => e.id).join(',')
  while (accepted.length < 3) {
    const previous = accepted.at(-1).path
    for (let i = 0; i < previous.length; i++) {
      const root = previous.slice(0, i)
      const seen = new Set(root.map((e) => e.from))
      const blocked = new Set(edges.filter((e) => seen.has(e.to)))
      for (const item of accepted) if (root.every((e, j) => item.path[j] === e)) blocked.add(item.path[i])
      const spur = search(edges, points, previous[i].from, a.to, algorithm, blocked)
      if (!spur) continue
      const path = root.concat(spur.path)
      queue.set(key(path), { path, score: path.reduce((s, e) => s + e.weight, 0) })
    }
    const next = [...queue.values()].sort((a, b) => a.score - b.score)[0]
    if (!next) break
    queue.delete(key(next.path))
    accepted.push(next)
  }
  return accepted.map(({ path, score }) => {
    const sums = Object.fromEntries(
      metrics.map((k) => [
        k,
        path.every((e) => Number.isFinite(e[k]) && e[k] >= 0) ? path.reduce((s, e) => s + e[k], 0) : null,
      ]),
    )
    const parts =
      a.pricing && sums.cost != null
        ? Object.fromEntries(
            Object.keys(path[0].parts).map((k) => [k, path.reduce((s, e) => s + e.parts[k], 0)]),
          )
        : null
    const arrival = eta(sums.hours, a.departure)
    return {
      ...sums,
      parts,
      arrival,
      algorithm,
      score,
      scales,
      ids: path.map((e) => e.id),
      codes: [a.from, ...path.map((e) => e.to)],
      mode: path.map((e) => e.mode).join(' → '),
      sources: path.map((e) => e.source),
      changes: path.filter((e, i) => i && path[i - 1].mode !== e.mode).length,
    }
  })
}
