import test from 'node:test'
import assert from 'node:assert/strict'
import { coordinates, distance, distribution, drawable, duration, mapped, money } from '../src/utils/network.js'
import { analyze, scoreRisk } from '../src/utils/riskEngine.js'
import { recommendations } from '../src/services/recommendations.js'

const link = (routeId, sourceCode, destinationCode, isActive = true) =>
  ({ routeId, sourceCode, sourcePort: sourceCode, destinationCode, destinationPort: destinationCode, isActive })
const routes = [link(1, 'A', 'B'), link(2, 'A', 'C'), link(3, 'A', 'D', false), link(4, 'D', 'B'), link(5, 'B', 'A')]
const ports = ['A', 'B', 'C', 'D'].map(portCode => ({ portCode, portName: portCode }))

test('missing and invalid locations cannot become map markers or links', () => {
  for (const latitude of [null, undefined, '', '10', NaN, -91, 91, Infinity]) {
    assert.equal(mapped({ latitude, longitude: 70 }), false)
    assert.equal(coordinates({ latitude, longitude: 70 }), 'Location pending')
  }
  assert.equal(mapped({ latitude: 0, longitude: 0 }), true)
  assert.equal(mapped({ latitude: 28, longitude: 181 }), false)
  assert.equal(drawable({ sourceLatitude: 1, sourceLongitude: 2, destinationLatitude: 3, destinationLongitude: null }), false)
})

test('cost, time and distance preserve actual zero values', () => {
  assert.equal(money(null), 'Not available')
  assert.equal(money(0), '₹0')
  assert.equal(money(123456), '₹1,23,456')
  assert.equal(distance({ distanceKm: null }), 'Not available')
  assert.equal(distance({ distanceKm: 0 }), '0 km')
  assert.equal(duration({ estimatedHours: null }), 'Not available')
  assert.equal(duration({ estimatedHours: 0 }), '0 h')
})

test('distributions count records and preserve an empty response', () => {
  assert.deepEqual(distribution([], r => r.sourceCode), [])
  assert.deepEqual(distribution(routes, r => r.sourceCode)[0], { name: 'A', value: 3 })
})

test('risk score caps the delay and cost contributions and uses inclusive thresholds', () => {
  for (const [severity, delay, cost, score, level] of [
    [2, 0, 0, 24, 'Low'], [2, 2, 0, 25, 'Moderate'], [4, 4, 0, 50, 'High'],
    [5, 30, 0, 75, 'Critical'], [5, 500, 700000, 100, 'Critical'],
  ]) {
    const result = scoreRisk({ severity, delay, cost })
    assert.equal(result.level, level)
    assert.equal(result.score, score)
  }
})

test('port impact includes inbound and outbound links and excludes affected or inactive alternatives', () => {
  const scenario = { kind: 'Port', target: 'B', severity: 4, delay: 24, cost: 100000 }
  const result = analyze(scenario, ports, routes)
  assert.equal(result.score, 70)
  assert.deepEqual(result.affected.map(r => r.routeId), [1, 4, 5])
  const choices = recommendations(routes, result.affected)
  assert.deepEqual(choices.map(c => c.alternatives.map(r => r.routeId)), [[2], [], []])
  assert.equal(analyze(scenario, [], routes), null)
})

test('a single route scenario cannot suggest a different origin or the same destination', () => {
  const result = analyze({ kind: 'Route', target: '1', severity: 1, delay: 0, cost: 0 }, ports, routes)
  assert.deepEqual(result.affected, [routes[0]])
  assert.deepEqual(recommendations([...routes, link(6, 'A', 'B')], result.affected)[0].alternatives, [routes[1]])
})
