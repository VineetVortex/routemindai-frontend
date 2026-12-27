import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { railGraph } from '../src/algorithms/rail.js'
import { outcome, references } from '../src/algorithms/outcome.js'
import { Heap, search } from '../src/algorithms/search.js'
import { haversine } from '../src/utils/distance.js'
import { preset } from '../src/utils/estimate.js'

const graphData = JSON.parse(fs.readFileSync('public/graph.json', 'utf8'))
const track = JSON.parse(fs.readFileSync('src/rail.json', 'utf8')).features[0].properties
const run = railGraph(graphData)

const ports = track.ends.map(([longitude, latitude], i) => ({
  longitude,
  latitude,
  portCode: i ? track.destination : track.source,
}))
const baseArgs = { ...preset(), from: track.source, to: track.destination, priority: 'km' }
const routes = [
  {
    track,
    km: 1123,
    routeId: 1,
    sourceCode: baseArgs.from,
    destinationCode: baseArgs.to,
    isActive: true,
    distanceSource: 'RAIL_NETWORK',
  },
]

test('Heap maintains min-heap invariant across random inserts and empty take', () => {
  const h = new Heap()
  assert.equal(h.take(), undefined)
  const values = [42, 7, 19, 3, 100, 7, 0, -5, 18, 2, 99, 1, 50, 12]
  for (const v of values) h.add([v, v])
  const out = []
  while (h.length) out.push(h.take()[0])
  assert.deepEqual(
    out,
    [...values].sort((a, b) => a - b),
  )
  assert.equal(h.take(), undefined)
})

test('A* heuristic is admissible and agrees with Dijkstra on synthetic graphs', () => {
  const pts = new Map([
    ['S', [77.0, 28.0]],
    ['A', [76.5, 27.5]],
    ['B', [76.0, 26.5]],
    ['C', [75.0, 26.0]],
    ['D', [74.0, 25.0]],
    ['T', [73.0, 24.0]],
  ])
  const pairs = [
    ['S', 'A', 1.1],
    ['A', 'B', 1.05],
    ['B', 'C', 1.3],
    ['C', 'T', 1.2],
    ['S', 'B', 1.4],
    ['A', 'D', 1.0],
    ['D', 'T', 1.15],
    ['B', 'D', 1.08],
  ]
  const edges = pairs.map(([from, to, factor]) => ({
    from,
    to,
    weight: haversine(pts.get(from), pts.get(to)) * factor,
    active: true,
  }))
  const astar = search(edges, pts, 'S', 'T', 'A*')
  const dijkstra = search(edges, pts, 'S', 'T', 'Dijkstra')
  assert.ok(astar && dijkstra)
  assert.ok(Math.abs(astar.score - dijkstra.score) < 1e-9)
})

test('All 6 disruption types behave accurately and never mutate baseline', () => {
  const baseline = run(ports, routes, { ...baseArgs, algorithm: 'A*' })
  const baseFirst = baseline[0]
  const snapshotNodeIds = [...baseFirst.nodeIds]
  const baseKm = baseFirst.km
  const baseCost = baseFirst.cost
  const baseHours = baseFirst.hours
  assert.equal(outcome(baseline, false, null), 'success')

  // Alternative paths must be genuinely distinct
  assert.ok(baseline.length >= 2)
  const pathKeys = baseline.map((p) => p.nodeIds.join(','))
  assert.equal(new Set(pathKeys).size, baseline.length)

  // 1. Segment closure (forward and reverse)
  const forwardSeg = [12749995446, 12749995151]
  const reverseSeg = [12749995151, 12749995446]
  const segFwd = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: forwardSeg })
  const segRev = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: reverseSeg })
  const segDijk = run(ports, routes, { ...baseArgs, algorithm: 'Dijkstra' }, { closed: forwardSeg })
  assert.equal(outcome(segFwd, true, forwardSeg), 'success')
  assert.equal(outcome(segRev, true, reverseSeg), 'success')
  assert.equal(outcome(segFwd, true, reverseSeg), 'success')
  assert.equal(outcome(segRev, true, forwardSeg), 'success')
  assert.ok(Math.abs(segFwd[0].km - segRev[0].km) < 1e-9)
  assert.ok(Math.abs(segFwd[0].km - segDijk[0].km) < 1e-9)
  assert.ok(segFwd[0].km > baseKm)

  // 2. Junction disruption (interior junction & anchor junction)
  const interiorJunction = baseFirst.junctions.find(
    (nid) => nid !== baseFirst.nodeIds[0] && nid !== baseFirst.nodeIds.at(-1),
  )
  assert.ok(interiorJunction != null)
  const jResA = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: [interiorJunction] })
  const jResD = run(ports, routes, { ...baseArgs, algorithm: 'Dijkstra' }, { closed: [interiorJunction] })
  assert.equal(outcome(jResA, true, [interiorJunction]), jResA.length ? 'success' : 'no_path')
  if (jResA.length) {
    assert.ok(Math.abs(jResA[0].km - jResD[0].km) < 1e-9)
    assert.ok(!jResA[0].nodeIds.includes(interiorJunction))
  } else {
    assert.equal(jResD.length, 0)
  }
  const startBlocked = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: [baseFirst.nodeIds[0]] })
  const endBlocked = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: [baseFirst.nodeIds.at(-1)] })
  assert.equal(outcome(startBlocked, true, [baseFirst.nodeIds[0]]), 'no_path')
  assert.equal(outcome(endBlocked, true, [baseFirst.nodeIds.at(-1)]), 'no_path')

  // 3. Terminal closure
  const termRes = run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { terminal: true })
  assert.deepEqual(termRes, [])
  assert.equal(outcome(termRes, true, null), 'no_path')

  // 4. Port congestion (+6 h stops) & 5. Additional waiting (+4 h stops)
  for (const added of [6, 4]) {
    const waitArgs = { ...baseArgs, algorithm: 'A*', stops: baseArgs.stops + added }
    const waitRes = run(ports, routes, waitArgs, { terminal: false })
    assert.equal(outcome(waitRes, true, null), 'success')
    assert.ok(Math.abs(waitRes[0].km - baseKm) < 1e-9)
    assert.ok(Math.abs(waitRes[0].cost - baseCost) < 1e-9)
    assert.ok(Math.abs(waitRes[0].hours - (baseHours + added)) < 1e-9)
    assert.deepEqual(waitRes[0].nodeIds, snapshotNodeIds)
  }

  // 6. Cost increase (+1000 extra)
  const costArgs = { ...baseArgs, algorithm: 'A*', extra: baseArgs.extra + 1000 }
  const costRes = run(ports, routes, costArgs, { terminal: false })
  assert.equal(outcome(costRes, true, null), 'success')
  assert.ok(Math.abs(costRes[0].km - baseKm) < 1e-9)
  assert.ok(Math.abs(costRes[0].hours - baseHours) < 1e-9)
  assert.ok(Math.abs(costRes[0].cost - (baseCost + 1000)) < 1e-9)
  assert.deepEqual(costRes[0].nodeIds, snapshotNodeIds)

  // Reset / baseline immutability check
  const afterReset = run(ports, routes, { ...baseArgs, algorithm: 'A*' })
  assert.equal(afterReset[0].km, baseKm)
  assert.equal(afterReset[0].cost, baseCost)
  assert.equal(afterReset[0].hours, baseHours)
  assert.deepEqual(afterReset[0].nodeIds, snapshotNodeIds)
})

test('String vs numeric node IDs are normalized in railGraph and outcome', () => {
  const stringTrack = {
    ...track,
    anchors: track.anchors.map((a) => ({ ...a, id: String(a.id) })),
  }
  const stringRoutes = [{ ...routes[0], track: stringTrack }]
  const segStr = ['12749995446', '12749995151']
  const res = run(ports, stringRoutes, { ...baseArgs, algorithm: 'A*' }, { closed: segStr })
  assert.equal(outcome(res, true, segStr), 'success')
  assert.equal(outcome(res, true, [12749995446, 12749995151]), 'success')

  // Violation detection must catch mismatched string vs numeric IDs
  const mockPath = {
    km: 10,
    cost: 100,
    hours: 2,
    arrival: '28 Dec 2026, 12:00 pm IST',
    nodeIds: [100, 200, 300],
    line: [
      [70, 20],
      [71, 20],
      [72, 20],
    ],
    stats: { ms: 1.2 },
  }
  assert.throws(() => outcome([mockPath], true, ['200']), /Restriction violated/)
  assert.throws(() => outcome([mockPath], true, ['200', '100']), /Restriction violated/)
  assert.throws(() => outcome([mockPath], true, ['200', '300']), /Restriction violated/)
  assert.equal(outcome([mockPath], true, ['100', '300']), 'success')
})

test('outcome rejects malformed responses and incomplete metrics', () => {
  assert.throws(() => outcome(null, false, null), /Invalid search response/)
  assert.throws(() => outcome([], false, null), /Invalid search response/)
  assert.throws(() => outcome([{ km: 1 }], true, null), /Incomplete path metrics/)
  assert.throws(
    () =>
      outcome(
        [
          {
            km: -1,
            cost: 10,
            hours: 1,
            arrival: 'ok',
            nodeIds: [1, 2],
            line: [
              [0, 0],
              [1, 1],
            ],
            stats: { ms: 1 },
          },
        ],
        true,
        null,
      ),
    /Incomplete path metrics/,
  )
  assert.throws(
    () =>
      outcome(
        [
          {
            km: 1,
            cost: 10,
            hours: 1,
            arrival: 'ok',
            nodeIds: [1, 2],
            line: [
              [0, 0],
              [1, 1],
            ],
            stats: { ms: 1 },
          },
        ],
        true,
        [],
      ),
    /Invalid restriction/,
  )
  assert.throws(
    () => run(ports, routes, { ...baseArgs, algorithm: 'A*' }, { closed: ['999999999999'] }),
    /Unknown restriction/,
  )
})

test('references handles invalid, null, mixed-type, and inactive records safely', () => {
  assert.equal(references(null, [1]), 'unavailable')
  assert.equal(references(undefined, [1]), 'unavailable')
  assert.equal(references('bad', [1]), 'unavailable')
  assert.equal(
    references(
      [
        null,
        { route_id: '1', status: 'In Transit', reference: 'SHP-101' },
        { routeId: 1, status: 'Pending', id: 'SHP-102' },
        { route_id: 1, status: 'Delivered', reference: 'SHP-103' },
        { route_id: 1, status: 'Cancelled', reference: 'SHP-104' },
        { route_id: 2, status: 'Active', reference: 'SHP-201' },
      ],
      ['1'],
    ),
    'SHP-101, SHP-102',
  )
  assert.equal(references([{ route_id: 9, status: 'Active', reference: 'X' }], [1]), 'none')
})
