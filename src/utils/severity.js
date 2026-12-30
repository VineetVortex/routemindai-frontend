export const levels = ['High', 'Medium', 'Low', 'Unavailable']
export function severity(row) {
  const score = row.riskScore
  if (!Number.isFinite(score) || score < 0 || score > 100) return 'Unavailable'
  return score >= 70 ? 'High' : score >= 40 ? 'Medium' : 'Low'
}
