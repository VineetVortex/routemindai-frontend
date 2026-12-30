import { stamp, refCode } from '../context/operations'
import { money } from './network'
export function summary(s) {
  const p = s.plan
  return {
    reference: refCode(s),
    uuid: s.reference,
    cargo: s.cargo,
    tonnes: s.tonnes,
    status: s.status,
    priority: s.priority,
    route: s.route_id,
    path: p?.codes?.join(' → '),
    mode: p?.mode,
    algorithm: p?.algorithm,
    departure: stamp(s.departure),
    ETA: stamp(s.eta),
    km: p?.km?.toFixed(2),
    hours: p?.hours?.toFixed(2),
    estimate: money(p?.cost),
    charges: JSON.stringify(p?.parts),
    inputs: JSON.stringify(p?.a),
    history: s.events?.map((e) => stamp(e.recorded_at) + ' ' + e.status + ' ' + e.note).join(' / '),
  }
}
