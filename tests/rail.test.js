import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { railGraph } from '../src/algorithms/rail.js'
import { preset } from '../src/utils/estimate.js'
test('real network, alternative, closure, reset and simulation', () => {
  const run = railGraph(JSON.parse(fs.readFileSync('public/graph.json')))
  const track = JSON.parse(fs.readFileSync('src/rail.json')).features[0].properties
  const ports = track.ends.map(([longitude, latitude], i) => ({
    longitude,
    latitude,
    portCode: i ? track.destination : track.source,
  }))
  const a = { ...preset(), from: track.source, to: track.destination, priority: 'km' }
  const routes = [
    {
      track,
      km: 1123,
      routeId: 1,
      sourceCode: a.from,
      destinationCode: a.to,
      isActive: true,
      distanceSource: 'RAIL_NETWORK',
    },
  ]
  const find = (algorithm, incident) => run(ports, routes, { ...a, algorithm }, incident)
  const results = find('A*'),
    best = results[0]
  console.log(results.map((r) => [r.km, r.stats]))
  assert.ok(results.length > 1)
  assert.equal(best.km.toFixed(2), '1123.16')
  assert.equal(best.cost, best.km * 40 + 5000)
  assert.equal(best.hours, best.km / 40 + 6)
  assert.equal(best.km, find('Dijkstra')[0].km)
  const closed = [12749995446, 12749995151]
  const detour = find('A*', { closed })[0]
  assert.equal(best.cost.toFixed(2),'49926.36')
  assert.equal(detour.cost.toFixed(2),'52506.31')
  assert.equal((detour.cost-best.cost).toFixed(2),'2579.95')
  assert.equal((detour.km-best.km).toFixed(2),'64.50')
  assert.equal(detour.km.toFixed(2), '1187.66')
  assert.equal(detour.km, find('Dijkstra', { closed })[0].km)
  assert.deepEqual(find('A*', { terminal: true }), [])
  assert.deepEqual(find('A*', { closed: [best.nodeIds[0]] }), [])
  for (const r of find('A*', { closed }))
    assert.ok(!r.nodeIds.some((n, i) => closed.includes(n) && closed.includes(r.nodeIds[i + 1])))
  assert.equal(find('A*')[0].km, best.km)
})
