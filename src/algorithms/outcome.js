const normId = (id) => (id == null || id === '' ? null : String(id))

export function outcome(results, event, closed) {
  if (!Array.isArray(results) || (!event && !results.length)) {
    throw Error('Invalid search response')
  }
  let closedIds = null
  let closedSet = null
  if (closed != null) {
    if (!Array.isArray(closed) || !closed.length) throw Error('Invalid restriction')
    closedIds = closed.map(normId)
    if (closedIds.some((id) => id === null)) throw Error('Invalid restriction node ID')
    closedSet = new Set(closedIds)
  }
  for (const p of results) {
    if (
      !p?.stats ||
      !Array.isArray(p.nodeIds) ||
      p.nodeIds.length < 2 ||
      p.line?.length !== p.nodeIds.length ||
      ![p.km, p.cost, p.hours, p.stats.ms].every((v) => Number.isFinite(v) && v >= 0) ||
      !p.arrival
    ) {
      throw Error('Incomplete path metrics')
    }
    if (closedIds) {
      const nodes = p.nodeIds.map(normId)
      if (closedIds.length === 1) {
        if (nodes.includes(closedIds[0])) throw Error('Restriction violated')
      } else if (closedIds.length === 2) {
        const [a, b] = closedIds
        for (let i = 0; i < nodes.length - 1; i++) {
          const u = nodes[i]
          const v = nodes[i + 1]
          if ((u === a && v === b) || (u === b && v === a)) throw Error('Restriction violated')
        }
      } else {
        for (let i = 0; i < nodes.length - 1; i++) {
          if (closedSet.has(nodes[i]) && closedSet.has(nodes[i + 1])) throw Error('Restriction violated')
        }
      }
    }
  }
  return results.length ? 'success' : 'no_path'
}

export function references(items, ids) {
  if (!Array.isArray(items)) return 'unavailable'
  const idSet = new Set(
    (Array.isArray(ids) ? ids : []).map((id) => Number(id)).filter(Number.isFinite),
  )
  return (
    items
      .filter(
        (x) =>
          x &&
          idSet.has(Number(x.route_id ?? x.routeId)) &&
          !['Cancelled', 'Delivered'].includes(x.status),
      )
      .map((x) => x.reference || x.id)
      .filter(Boolean)
      .join(', ') || 'none'
  )
}
