export const charges = {
  base: 'Base charge',
  handling: 'Terminal handling',
  loading: 'Loading',
  unloading: 'Unloading',
  extra: 'Other charges',
}
export const waits = {
  terminal: 'Handling',
  stops: 'Waiting / stoppages',
  load: 'Loading',
  unload: 'Unloading',
  transfer: 'Interchange',
}
export const numeric = (v) =>
  typeof v === 'number' || (typeof v === 'string' && v.trim()) ? Number(v) : NaN
const valid = (n) => Number.isFinite(n) && n >= 0
export function eta(hours, departure) {
  if (!valid(hours) || !departure) return null
  const normalized = /([+-]\d\d:\d\d|Z)$/i.test(String(departure).trim())
    ? String(departure).trim()
    : String(departure).trim() + '+05:30'
  const date = new Date(Date.parse(normalized) + hours * 3600000)
  return Number.isFinite(date.getTime())
    ? date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' }) +
        ' IST'
    : null
}
export function estimate(d, a) {
  const tonnes = numeric(a.tonnes),
    count = numeric(a.count),
    rate = numeric(a.rate),
    speed = numeric(a.speed)
  const distance = valid(d) && d > 0
  const units = !(valid(tonnes) && tonnes > 0)
    ? NaN
    : a.model === 'container'
      ? Number.isInteger(count) && count > 0
        ? count
        : NaN
      : distance && tonnes > 0
        ? d * tonnes
        : NaN
  const parts = { freight: valid(rate) ? units * rate : NaN }
  for (const k of Object.keys(charges)) parts[k] = numeric(a[k])
  const sum = (values) =>
    values.every(valid) && valid(values.reduce((x, y) => x + y, 0))
      ? values.reduce((x, y) => x + y, 0)
      : null
  const cost = sum(Object.values(parts))
  const travel = distance && valid(speed) && speed > 0 ? d / speed : null
  const hours = sum([travel, ...Object.keys(waits).map((k) => numeric(a[k]))])
  return { cost, parts, travel, hours, arrival: eta(hours, a.departure) }
}

export function preset() {
  return {
    pricing: true,
    timing: true,
    model: 'tonne',
    tonnes: 20,
    rate: 2,
    speed: 40,
    terminal: 6,
    base: 0,
    handling: 0,
    loading: 0,
    unloading: 0,
    extra: 5000,
    stops: 0,
    load: 0,
    unload: 0,
    transfer: 0,
    departure: new Date(Date.now() + 19800000).toISOString().slice(0, 16),
  }
}
