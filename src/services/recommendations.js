// A Java recommendation endpoint can later implement the same interface.
export function recommendations(routes, affected) {
  const blocked = new Set(affected.map(r => r.routeId))
  return affected.map(original => ({
    original,
    alternatives: routes.filter(r => r.isActive && !blocked.has(r.routeId) &&
      r.sourceCode === original.sourceCode && r.destinationCode !== original.destinationCode &&
      r.destinationCode !== original.sourceCode),
  }))
}
