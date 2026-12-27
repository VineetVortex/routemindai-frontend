import test from 'node:test'
import assert from 'node:assert/strict'
import { haversine, lengthKm } from '../src/utils/distance.js'
import { estimate, eta } from '../src/utils/estimate.js'
import { plan } from '../src/algorithms/planner.js'
import { search } from '../src/algorithms/search.js'
test('spherical distance and geometry accumulate without bridging gaps', () => {
  const d = haversine([0, 0], [1, 0])
  assert.ok(Math.abs(d - 111.195) < 0.001)
  assert.equal(
    lengthKm({
      type: 'MultiLineString',
      coordinates: [
        [
          [0, 0],
          [1, 0],
        ],
        [
          [4, 0],
          [5, 0],
        ],
      ],
    }),
    2 * d,
  )
  assert.equal(
    lengthKm({
      type: 'LineString',
      coordinates: [
        [0, 0],
        [null, 0],
      ],
    }),
    null,
  )
  assert.equal(haversine([10, 91], [1, 1]), null)
})
const a = {
  tonnes: 10,
  rate: 2,
  base: 5,
  handling: 10,
  loading: 20,
  unloading: 0,
  extra: 0,
  speed: 50,
  terminal: 1,
  stops: 0,
  load: 1,
  unload: 1,
  transfer: 0,
}
test('pricing models and required inputs', () => {
  assert.equal(estimate(100, a).cost, 2035)
  assert.equal(estimate(100, { ...a, model: 'container', count: 3 }).cost, 41)
  for (const change of [{ rate: '' }, { rate: null }, { tonnes: -1 }, { handling: undefined }])
    assert.equal(estimate(100, { ...a, ...change }).cost, null)
})
test('duration and IST calendar rollover', () => {
  assert.equal(estimate(100, a).hours, 5)
  assert.equal(estimate(100, { ...a, speed: 0 }).hours, null)
  assert.equal(estimate(null, a).hours, null)
  assert.match(eta(2, '2026-12-31T23:00'), /2027.*IST/)
})
const ports = ['A', 'B', 'C', 'D'].map((portCode, i) => ({ portCode, latitude: 20, longitude: 70 + i }))
const routes = [
  [0, 1, 10, 2, 1],
  [1, 2, 20, 3, 2],
  [0, 2, 40, 1, 4],
].map(([i, j, km, estimatedCostINR, estimatedHours], routeId) => ({
  routeId,
  sourceCode: ports[i].portCode,
  destinationCode: ports[j].portCode,
  isActive: true,
  km,
  estimatedCostINR,
  estimatedHours,
}))
const args = { from: 'A', to: 'C', km: 1, cost: 1, hours: 1 }
for (const [priority, score] of [
  ['km', 30],
  ['cost', 1],
  ['hours', 3],
  ['balanced', 7 / 9],
])
  test(priority + ' agrees for A* and Dijkstra', () => {
    const results = ['A*', 'Dijkstra'].map((algorithm) =>
      plan(ports, routes, { ...args, priority, algorithm }),
    )
    assert.equal(results[0].length, 2)
    assert.equal(results[0][0].score, results[1][0].score)
    assert.ok(Math.abs(results[0][0].score - score) < 1e-9)
  })
test('no path, invalid, missing and negative metrics', () => {
  for (const to of ['A', 'D', 'X'])
    assert.throws(() => plan(ports, routes, { ...args, to, priority: 'km' }))
  assert.throws(() =>
    plan(
      ports,
      routes.map((r) => ({ ...r, km: null })),
      { ...args, priority: 'km' },
    ),
  )
  assert.equal(
    search(
      [{ from: 'A', to: 'B', weight: -1 }],
      new Map([
        ['A', null],
        ['B', null],
      ]),
      'A',
      'B',
    ),
    null,
  )
})
import { enrich } from '../src/utils/geometry.js'
test('fallback when geometry missing, disconnected or invalid', () => {
  const r = { sourceLatitude: 20, sourceLongitude: 70, destinationLatitude: 21, destinationLongitude: 72 }
  assert.equal(enrich(r).distanceSource, 'HAVERSINE')
  assert.equal(enrich({ ...r, sourceLatitude: null }).distanceSource, 'UNAVAILABLE')
  const reviewed = {
    ...r,
    geometrySource: 'test',
    geometryVerified: true,
    geometry: {
      type: 'MultiLineString',
      coordinates: [
        [
          [70, 20],
          [71, 20],
        ],
        [
          [72, 20],
          [72, 21],
        ],
      ],
    },
  }
  assert.equal(enrich(reviewed).geometryVerified, false)
  assert.equal(
    enrich({
      ...reviewed,
      geometry: {
        type: 'LineString',
        coordinates: [
          [70, 20],
          [72, 21],
        ],
      },
    }).distanceSource,
    'GEOMETRY',
  )
  assert.throws(() => plan(ports, routes, { ...args, priority: 'km', tonnes: 0 }))
})

test('Yen expands a second spur and ignores loops', () => {
  const links = [
    ['A', 'B', 1],
    ['B', 'D', 1],
    ['B', 'C', 1],
    ['C', 'D', 1],
    ['C', 'B', 1],
    ['A', 'C', 4],
    ['A', 'D', 7],
  ].map(([sourceCode, destinationCode, km], routeId) => ({
    sourceCode,
    destinationCode,
    km,
    routeId,
    isActive: true,
  }))
  for (const algorithm of ['A*', 'Dijkstra']) {
    const found = plan(ports, links, { from: 'A', to: 'D', priority: 'km', algorithm })
    assert.deepEqual(
      found.map((p) => p.score),
      [2, 3, 5],
    )
    for (const p of found) assert.equal(new Set(p.codes).size, p.codes.length)
  }
})
