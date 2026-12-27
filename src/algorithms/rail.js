import { Heap } from './search.js'
import { haversine } from '../utils/distance.js'
import { plan } from './planner.js'

const normId = (id) => (id == null || id === '' ? null : String(id))

// Index by the import's compact node numbers. No snapping at crossings.
export function railGraph({ nodes, links }) {
  const ids = new Map(nodes.map(([id], i) => [normId(id), i])),
    pts = nodes.map(([, x, y]) => [x, y]),
    adj = nodes.map(() => [])
  for (const [i, j] of links) {
    const w = haversine(pts[i], pts[j])
    if (Number.isFinite(w) && w >= 0) adj[i].push([j, w])
  }
  function solve(start, end, algorithm, closed, avoid) {
    const began = performance.now(),
      q = new Heap(),
      dist = new Float64Array(nodes.length).fill(Infinity),
      prev = new Int32Array(nodes.length).fill(-1)
    if (start == null || end == null) throw Error('Graph and terminal anchors do not match.')
    const closedLen = closed?.length || 0
    const closedSet = closedLen > 2 ? new Set(closed) : null
    const c0 = closedLen ? closed[0] : -1
    const c1 = closedLen > 1 ? closed[1] : -1
    if (closedLen === 1 && (c0 === start || c0 === end)) return null
    let visited = 0,
      explored = 0
    const trace = []
    dist[start] = 0
    q.add([0, start, 0])
    while (q.length) {
      const [, u, d] = q.take()
      if (d !== dist[u]) continue
      if (visited++ % 150 === 0 && prev[u] >= 0) trace.push([pts[prev[u]], pts[u]])
      if (u === end) {
        const path = []
        for (let i = u; i >= 0; i = prev[i]) path.push(i)
        return {
          path: path.reverse(),
          km: d,
          stats: {
            totalNodes: nodes.length,
            totalEdges: links.length,
            visited,
            explored,
            ms: performance.now() - began,
          },
          trace,
        }
      }
      for (const [v, w] of adj[u]) {
        explored++
        if (closedLen === 1) {
          if (v === c0) continue
        } else if (closedLen === 2) {
          if ((u === c0 && v === c1) || (u === c1 && v === c0)) continue
        } else if (closedSet && closedSet.has(u) && closedSet.has(v)) {
          continue
        }
        if (d + w >= dist[v] || (avoid && haversine(pts[v], avoid) < 15)) continue
        dist[v] = d + w
        prev[v] = u
        const h = algorithm === 'Dijkstra' ? 0 : haversine(pts[v], pts[end]) ?? 0
        q.add([d + w + h, v, d + w])
      }
    }
    return null
  }
  return function route(ports, routes, a, incident) {
    const [primary] = plan(ports, routes, a)
    const r = routes.find((x) => String(x.routeId) === String(primary.ids[0]))
    if (primary.ids.length !== 1 || r?.distanceSource !== 'RAIL_NETWORK' || !r.track)
      return plan(ports, routes, a)
    const [start, end] = r.track.anchors.map((x) => ids.get(normId(x.id)))
    if (incident?.terminal) return []
    const closedInput = incident?.closed
    let closedIndices
    if (closedInput != null) {
      if (!Array.isArray(closedInput) || !closedInput.length) throw Error('Unknown restriction')
      closedIndices = closedInput.map((n) => {
        const key = normId(n)
        if (key === null || !ids.has(key)) throw Error('Unknown restriction')
        return ids.get(key)
      })
    }
    const run = (avoid) => solve(start, end, primary.algorithm, closedIndices, avoid)
    const first = run()
    if (!first && !incident) throw Error('No feasible alternative route is available.')
    if (!first) return []
    const paths = [first]
    const cells = (p) => new Set(p.path.map((i) => pts[i].map((n) => Math.floor(n * 10)).join(',')))
    const seen = [cells(first)]
    for (const f of [0.5, 0.25, 0.75, 0.4, 0.6, 0.15, 0.85]) {
      const next = run(pts[first.path[Math.floor(f * first.path.length)]])
      if (!next) continue
      const s = cells(next)
      if (seen.some((old) => [...s].filter((x) => !old.has(x)).length < s.size * 0.1)) continue
      paths.push(next)
      seen.push(s)
    }
    const candidates = paths.sort((x, y) => x.km - y.km).slice(0, 3)
    const variants = candidates.map((p, i) => ({
      ...r,
      routeId: i,
      km: p.km,
      ...(i || incident?.closed ? { estimatedHours: null, estimatedCostINR: null } : {}),
    }))
    return plan(ports, variants, a).map((result) => {
      const p = candidates[result.ids[0]]
      return {
        ...result,
        ids: [r.routeId],
        stats: p.stats,
        trace: p.trace,
        line: p.path.map((i) => pts[i]),
        nodeIds: p.path.map((i) => nodes[i][0]),
        junctions: p.path.filter((i) => adj[i].length > 2).map((i) => nodes[i][0]),
      }
    })
  }
}
