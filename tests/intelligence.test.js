import test from 'node:test'
import assert from 'node:assert/strict'
import { results, contextFor } from '../src/utils/aiContext.js'

test('mixed results preserve actual agents and do not invent a summary', () => {
  const response = results({
    status: 'PARTIAL',
    agents: [
      { agent: 'Risk', model: 'a', status: 'SUCCESS', analysis: 'Test response' },
      { agent: 'Cost', model: 'b', status: 'ERROR' },
    ],
  })
  assert.equal(response.status, 'PARTIAL')
  assert.equal(response.successfulAgents, 1)
  assert.equal(response.failedAgents, 1)
  assert.equal(response.agents[1].ok, false)
  assert.equal(response.summary, undefined)
})
test('missing or malformed output never becomes a successful reply', () => {
  assert.equal(
    results({ status: 'SUCCESS', agents: [{ status: 'SUCCESS', model: 'a', analysis: 42 }] }).status,
    'ERROR',
  )
  assert.equal(results({ status: 'ERROR', agents: [] }).status, 'ERROR')
  assert.throws(() => results({ status: 'OTHER' }))
})
test('shipment scope excludes unrelated stock, personal fields and auth data', () => {
  const ops = {
    ready: true,
    profile: { role: 'ADMIN', csrf: 'private' },
    jobs: [{ id: 1, route_id: 2, item_id: 3, customer: 'private' }, { id: 4 }],
    stock: [{ id: 3, warehouse: 'W', product: 'private' }, { id: 5 }],
  }
  const result = contextFor(ops, [{ routeId: 2 }, { routeId: 4 }], '1', [])
  assert.equal(result.shipments.length, 1)
  assert.equal(result.services.length, 1)
  assert.equal(result.inventory.length, 1)
  assert.ok(!JSON.stringify(result).includes('private'))
  ops.profile.role = 'CUSTOMER'
  assert.equal(contextFor(ops, [], '1', []).inventory, undefined)
})
test('unknown risks are not counted as confirmed low risk', () => {
  const result = contextFor(
    { ready: true, profile: { role: 'ADMIN' }, jobs: [{ id: 1 }], stock: [], demo: true },
    [],
    '',
    [],
  )
  assert.equal(result.totals.highRisk, 'Unavailable')
  assert.match(result.dataset, /demo/)
})
