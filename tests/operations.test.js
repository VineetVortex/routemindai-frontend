import test from 'node:test'
import assert from 'node:assert/strict'
import { rank } from '../src/services/rank.js'
import { position, distances, intersects } from '../src/algorithms/playback.js'
test('distance playback follows the bend and checks adjacent edges', () => {
  const line = [
      [0, 0],
      [0, 1],
      [3, 1],
    ],
    sums = distances(line)
  const { point } = position(line, sums, sums.at(-1) / 2)
  assert.equal(point[1], 1)
  assert.ok(Math.abs(point[0] - 1) < 0.01)
  assert.equal(intersects([1, 2, 3], [1, 3]), false)
  assert.equal(intersects([1, 2, 3], [3, 2]), true)
  assert.equal(intersects([1, 2, 3], ['3', '2']), true)
  assert.equal(intersects(['1', '2', '3'], [2]), true)
  assert.equal(intersects([], [2]), false)
})
test('rank only equivalent complete objectives with valid weights', () => {
  const a = { codes: ['A', 'B'], cost: 4, hours: 1, km: 20, junctions: [1] },
    b = { ...a, cost: 1, junctions: [1, 2] },
    w = { cost: 40, hours: 30, km: 20, risk: 10 }
  assert.equal(rank([a, b], 'balanced', w)[0].index, 2)
  assert.equal(rank([a, b], 'risk', w)[0].index, 1)
  assert.deepEqual(rank([a, b], 'balanced', { ...w, cost: 50 }), [])
  assert.deepEqual(rank([a, { ...b, cost: null }], 'cost', w), [])
  assert.deepEqual(rank([a, { ...b, codes: ['A', 'C'] }], 'km', w), [])
})
