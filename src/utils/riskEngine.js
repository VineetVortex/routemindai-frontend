import { connected, routeName } from './network.js'

export const categories = [
  'Severe weather','Customs delay','Severe rainfall', 'Cyclone', 'Flood', 'Port congestion', 'Railway disruption', 'Road closure',
  'Transportation delay', 'Inventory shortage', 'Route availability',
]

export function scoreRisk({ severity, delay, cost }) {
  const score = Math.round(12 * severity + Math.min(delay / 2, 25) + Math.min(cost / 10000, 15))
  const [level, tone] = score < 25 ? ['Low', 'green'] : score < 50 ? ['Moderate', 'amber'] :
    score < 75 ? ['High', 'orange'] : ['Critical', 'red']
  return { score, level, tone }
}

export function analyze(scenario, ports, routes) {
  if (!scenario) return null
  const { kind, target } = scenario
  const port = kind === 'Port' && ports.find(p => p.portCode === target)
  const route = kind === 'Route' && routes.find(r => String(r.routeId) === target)
  if (!port && !route) return null
  return {
    ...scoreRisk(scenario),
    name: port ? port.portName : routeName(route),
    affected: port ? connected(routes, target) : [route],
  }
}
