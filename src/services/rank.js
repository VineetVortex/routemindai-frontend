export function rank(paths, objective, weights) {
  const keys = ['cost', 'hours', 'km', 'risk']
  const w = keys.map((k) =>
    objective === 'balanced'
      ? weights[k] === ''
        ? NaN
        : Number(weights[k])
      : Number(k === objective) * 100,
  )
  if (w.some((n) => !Number.isFinite(n) || n < 0) || Math.abs(w.reduce((a, b) => a + b, 0) - 100) > 1e-8)
    return []
  const rows = paths.map((p, i) => ({ ...p, index: i + 1, risk: p.junctions?.length }))
  if (
    !rows.length ||
    rows.some(
      (p) =>
        p.codes[0] !== rows[0].codes[0] ||
        p.codes.at(-1) !== rows[0].codes.at(-1) ||
        keys.some((k, i) => w[i] && !Number.isFinite(p[k])),
    )
  )
    return []
  for (const r of rows) {
    r.score = keys.reduce((score, k, i) => {
      if (!w[i]) return score
      const values = rows.map((x) => x[k]),
        min = Math.min(...values),
        span = Math.max(...values) - min
      return score + ((span ? (r[k] - min) / span : 0) * w[i]) / 100
    }, 0)
  }
  return rows.sort((a, b) => a.score - b.score)
}
