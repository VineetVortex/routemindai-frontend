import { severity } from './severity.js'
export function results(data) {
  if (!['SUCCESS', 'PARTIAL', 'ERROR'].includes(data?.status)) throw Error('Unexpected analysis response.')
  const agents = Array.isArray(data.agents)
    ? data.agents
        .filter((a) => typeof a?.model === 'string' && typeof a?.status === 'string')
        .map((a) => ({
          model: a.model,
          attemptedModels: Array.isArray(a.attemptedModels)
            ? a.attemptedModels.filter((id) => typeof id === 'string').slice(0, 4)
            : [a.model],
          agent: typeof a.agent === 'string' ? a.agent : 'Agent',
          status: a.status,
          errorCode: typeof a.errorCode === 'string' ? a.errorCode : undefined,
          analysis: typeof a.analysis === 'string' ? a.analysis : '',
          responseTimeMs: a.responseTimeMs,
          ok: a.status === 'SUCCESS' && typeof a.analysis === 'string' && !!a.analysis.trim(),
        }))
    : []
  const passed = agents.filter((a) => a.ok).length
  return {
    ...data,
    agents,
    status: !passed || data.status === 'ERROR' ? 'ERROR' : passed < agents.length ? 'PARTIAL' : data.status,
    successfulAgents: data.successfulAgents ?? passed,
    failedAgents: data.failedAgents ?? agents.length - passed,
  }
}
export function contextFor(ops, routes, id, legs) {
  const jobs = ops.jobs.filter((s) => !id || String(s.id) === id)
  const ids = id ? jobs.flatMap((s) => s.plan?.ids || [s.route_id]).map(String) : legs
  const relevant = routes.filter((r) => !ids.length || ids.includes(String(r.routeId)))
  const stock = ops.stock.filter((i) => !id || jobs.some((s) => s.item_id === i.id))
  return {
    dataset: ops.demo ? 'PostgreSQL demo' : 'Operations',
    totals:
      ops.ready && !id && !legs.length
        ? {
            shipments: jobs.length,
            delayed: jobs.filter((s) => s.status === 'Delayed').length,
            highRisk: jobs.some((s) => severity(s) === 'Unavailable')
              ? 'Unavailable'
              : jobs.filter((s) => severity(s) === 'High').length,
          }
        : undefined,
    shipments:
      ops.ready && !legs.length
        ? jobs.slice(0, 15).map((s) => ({
            ref: s.id,
            route: s.route_id,
            status: s.status,
            eta: s.eta,
            tonnes: s.tonnes,
            risk: severity(s),
          }))
        : undefined,
    services: relevant.slice(0, 12).map((r) => ({
      id: r.routeId,
      origin: r.sourceCode,
      destination: r.destinationCode,
      mode: r.transportMode,
      km: r.km,
      hours: r.estimatedHours,
      costINR: r.estimatedCostINR,
      active: r.isActive,
      risk: severity(r),
    })),
    inventory:
      ops.ready && !legs.length && ops.profile.role !== 'CUSTOMER'
        ? stock.slice(0, 10).map((i) => ({
            warehouse: i.warehouse,
            available: i.stock,
            reserved: i.reserved,
            reorder: i.reorder,
            unit: i.unit,
          }))
        : undefined,
  }
}
