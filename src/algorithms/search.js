import { haversine } from '../utils/distance.js'
export class Heap extends Array {
  add(item) {
    let i = this.length
    while (i && this[(i - 1) >> 1][0] > item[0]) {
      this[i] = this[(i - 1) >> 1]
      i = (i - 1) >> 1
    }
    this[i] = item
  }
  take() {
    const first = this[0],
      last = this.pop()
    if (this.length) {
      let i = 0
      while (2 * i + 1 < this.length) {
        let j = 2 * i + 1
        if (this[j + 1]?.[0] < this[j][0]) j++
        if (this[j][0] >= last[0]) break
        this[i] = this[j]
        i = j
      }
      this[i] = last
    }
    return first
  }
}
// Directed edges. Bound is the smallest weight per great-circle km.
export function search(edges, points, start, end, algorithm = 'A*', blocked = new Set()) {
  if (!points.has(start) || !points.has(end) || start === end) return null
  const adj = new Map(),
    best = new Map([[start, 0]]),
    prev = new Map(),
    q = new Heap()
  let bound = algorithm === 'A*' ? Infinity : 0
  for (const e of edges) {
    if (
      blocked.has(e) ||
      !Number.isFinite(e.weight) ||
      e.weight < 0 ||
      e.active === false ||
      !points.has(e.from) ||
      !points.has(e.to)
    )
      continue
    if (!adj.has(e.from)) adj.set(e.from, [])
    adj.get(e.from).push(e)
    if (bound) {
      const d = haversine(points.get(e.from), points.get(e.to))
      if (d == null) bound = 0
      else if (d > 0) bound = Math.min(bound, e.weight / d)
    }
  }
  if (!Number.isFinite(bound)) bound = 0
  q.add([0, start, 0])
  while (q.length) {
    const [, u, c] = q.take()
    if (best.get(u) !== c) continue
    if (u === end) {
      const path = []
      for (let v = end; v !== start; v = prev.get(v).from) path.push(prev.get(v))
      return { path: path.reverse(), score: c }
    }
    for (const e of adj.get(u) || []) {
      const cost = c + e.weight
      if (cost < (best.get(e.to) ?? Infinity)) {
        best.set(e.to, cost)
        prev.set(e.to, e)
        q.add([cost + bound * (haversine(points.get(e.to), points.get(end)) ?? 0), e.to, cost])
      }
    }
  }
  return null
}
