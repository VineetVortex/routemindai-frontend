// Local tests and optional seed always target the explicitly separated demo dataset.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { enrich } from '../src/utils/geometry.js'
import { railGraph } from '../src/algorithms/rail.js'
import { preset } from '../src/utils/estimate.js'
const base = 'http://localhost:8080/routemindai-backend/api/'
async function call(path, body, method = body ? 'POST' : 'GET', expected = method === 'POST' ? 201 : 200) {
  const r = await fetch(base + path + '?demo=true', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  const data = await r.json()
  if (expected) assert.equal(r.status, expected, path + ' ' + JSON.stringify(data).slice(0, 120))
  return expected ? data : r.status
}
const ports = await call('ports'),
  routes = (await call('routes')).map(enrich)
const route = routes.find((r) => r.sourceCode === 'INTKD6' && r.destinationCode === 'INMUN1' && r.isActive)
assert.ok(route)
const item = (sku) => ({
  product: 'Fictional ' + sku,
  warehouse: route.sourceCode,
  sku,
  unit: 't',
  stock: 100,
  reorder: 15,
  price: 0,
})
const shipment = (i) => ({
  itemId: i.id,
  routeId: route.routeId,
  cargo: i.product,
  tonnes: 20,
  requestId: crypto.randomUUID(),
  departure: new Date().toISOString(),
  hours: 35,
})
const event = (s, status, expected = 200) =>
  call(
    'shipments/' + s.id,
    { status, version: s.version, note: 'Fictional demo · ' + status },
    'PUT',
    expected,
  )
if (process.argv[2] === 'seed') {
  const stock = await call('inventory'),
    jobs = await call('shipments')
  const a = {
    ...preset(),
    priority: 'km',
    algorithm: 'A*',
    from: route.sourceCode,
    to: route.destinationCode,
  }
  const [plan] = railGraph(JSON.parse(fs.readFileSync('public/graph.json')))(ports, [route], a)
  const stages = [
    [],
    ['Dispatched'],
    ['Dispatched', 'In transit'],
    ['Dispatched', 'Delayed'],
    ['Dispatched', 'Delivered'],
  ]
  for (const [j, name] of ['Tea', 'Paper', 'Grain', 'Cotton', 'Tools'].entries()) {
    const sku = 'DEMO-SEED-' + name
    const requestId = '00000000-0000-4000-8000-00000000000' + j
    if (jobs.some((x) => x.request_id === requestId)) continue
    const i = item(sku)
    i.id =
      stock.find((x) => x.sku === sku && x.warehouse === 'DEMO/' + route.sourceCode)?.id ||
      (await call('inventory', i)).id
    let s = await call('shipments', {
      ...shipment(i),
      requestId,
      departure: a.departure + '+05:30',
      plan: { ...plan, trace: undefined, a },
      hours: plan.hours,
    })
    for (const status of stages[j]) s = await event(s, status)
  }
  console.log('Demo seed complete')
} else if (process.argv[2] === 'check') {
  const i = item('DEMO-QA-' + Date.now())
  i.id = (await call('inventory', i)).id
  const current = async () => (await call('inventory')).find((x) => x.id === i.id)
  const req = shipment(i)
  await call('shipments', { ...req, tonnes: -1 }, 'POST', 400)
  await call('shipments', { ...req, tonnes: 101 }, 'POST', 409)
  await call('shipments', { ...req, cargo: 'Wrong product' }, 'POST', 409)
  assert.equal((await current()).stock, 100)
  const s = await call('shipments', req)
  await call('shipments', req, 'POST', 409)
  await event(s, 'Delivered', 409)
  const cancelled = await event(s, 'Cancelled')
  await event(cancelled, 'Cancelled', 409)
  assert.equal((await current()).stock, 100)
  assert.equal((await current()).reserved, 0)
  const v = await current()
  const concurrent = await Promise.all([1, 2].map((price) => call('inventory', { ...v, price }, 'PUT', 0)))
  assert.deepEqual(concurrent.sort(), [200, 409])
  const results = await Promise.all(
    [1, 2].map(() => call('shipments', { ...shipment(i), tonnes: 75 }, 'POST', 0)),
  )
  assert.deepEqual(results.sort(), [201, 409])
  assert.equal((await current()).stock, 25)
  const pending = (await call('shipments')).find((x) => x.item_id === i.id && x.status === 'Planned')
  const dispatched = await event(pending, 'Dispatched')
  const delivered = await event(dispatched, 'Delivered')
  await event(delivered, 'Delivered', 409)
  assert.equal((await call('inventory')).find((x) => x.sku === i.sku && x.id !== i.id).stock, 75)
  await call('shipments/invalid', undefined, 'GET', 404)
  assert.equal((await fetch(base + 'shipments/' + s.id)).status, 404)
  console.log(
    'PASS · validation, rollback, duplicate requests, cancellation, concurrency, delivery, dataset separation',
  )
} else throw Error('Choose seed or check')
