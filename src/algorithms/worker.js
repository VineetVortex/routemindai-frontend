import { plan } from './planner.js'
import { railGraph } from './rail.js'
let graph
self.onmessage = async ({ data }) => {
  try {
    if (!Array.isArray(data) || data.length < 3) throw Error('Invalid worker payload.')
    const [ports, routes, a, rawIncident] = data
    const incident =
      rawIncident && typeof rawIncident === 'object'
        ? {
            terminal: Boolean(rawIncident.terminal),
            ...(Array.isArray(rawIncident.closed) ? { closed: rawIncident.closed } : {}),
          }
        : null
    const [best] = plan(ports, routes, a)
    if (!best) throw Error('No feasible route found for baseline request.')
    if (best.ids.length === 1 && best.sources[0] === 'RAIL_NETWORK') {
      if (!graph) {
        const res = await fetch('/graph.json')
        if (!res.ok) throw Error('Unable to load track graph (HTTP ' + res.status + ').')
        graph = railGraph(await res.json())
      }
      self.postMessage({ results: graph(ports, routes, a, incident) })
    } else {
      self.postMessage({ results: plan(ports, routes, a) })
    }
  } catch (error) {
    self.postMessage({ error: error?.message || String(error) })
  }
}
