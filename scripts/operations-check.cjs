const { chromium } = require('playwright-core'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({ channel: 'chrome' })
  const p = await browser.newPage()
  const base = 'http://localhost:5173',
    sku = 'DEMO-' + Date.now(),
    button = (name) => p.getByRole('button', { name, exact: true }).first().click(),
    field = (k) => p.locator('[name="' + k + '"]').first(),
    check = (t) => p.getByText(t, { exact: false }).first().waitFor()
  p.setDefaultTimeout(25000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('response', async (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url(), (await r.text().catch(() => '')).slice(0, 140))
  })
  p.on('dialog', (d) => d.accept())
  try {
    await p.goto(base)
    await check('Supply Chain Overview')
    await p.evaluate(() => sessionStorage.setItem('dataset', 'demo'))
    await p.goto(base + '/inventory')
    await check('DEMO · PostgreSQL')
    for (const [k, v] of Object.entries({
      product: 'Fictional grain ' + sku,
      sku,
      warehouse: 'INTKD6',
      stock: '100',
      reorder: '85',
    }))
      await field(k).fill(v)
    await button('Add inventory item')
    await check(sku + ' · Available 100')
    console.log('inventory', sku)
    await p.goto(base + '/route-planner?from=INTKD6&to=INMUN1')
    await button('Apply fictional 20 t preset')
    await button('Find Optimal Route')
    await p
      .getByRole('link', { name: /Create shipment/i })
      .first()
      .click()
    await p
      .locator('select')
      .filter({ hasText: sku })
      .selectOption({
        index: await p
          .locator('select')
          .filter({ hasText: sku })
          .evaluate((s, needle) => Array.from(s.options).findIndex((o) => o.text.includes(needle)), sku),
      })
    await button('Save shipment')
    await check('Created DEMO-')
    await p.reload()
    await check('Created DEMO-')
    const rows = async (k) => (await p.request.get(base + '/api/' + k + '?demo=true')).json()
    const stock = async (place) =>
      (await rows('inventory')).find((i) => i.sku === sku && i.warehouse === 'DEMO/' + place)
    const state = async () => (await rows('shipments')).find((s) => s.cargo.endsWith(sku))
    const job = await state()
    assert.equal(job.plan.km.toFixed(2), '1123.16')
    assert.equal(job.plan.cost.toFixed(2), '49926.36')
    assert.equal((await stock('INTKD6')).reserved, 20)
    assert.equal((await stock('INTKD6')).stock, 80)
    console.log('reserved', job.id)
    await p.getByRole('link', { name: 'Track shipment' }).first().click()
    await check('Railway playback')
    await field('note').fill('Demo dispatch')
    await button('Record event')
    await check('Demo dispatch')
    assert.equal((await stock('INTKD6')).reserved, 0)
    await button('Start simulation')
    await p.waitForTimeout(550)
    await button('Pause')
    await button('Calculate alternative')
    await check('1187.66 km')
    await button('Approve rerouting')
    await check('Rerouting approved')
    const changed = await state()
    assert.equal(changed.plan.cost.toFixed(2), '52506.31')
    await field('status').selectOption('Delivered')
    await field('note').fill('Demo receipt')
    await button('Record event')
    await check('Demo receipt')
    assert.equal((await stock('INMUN1')).stock, 20)
    await p.reload()
    await check('Demo receipt')
    assert.equal((await state()).events.length, 4)
    const download = p.waitForEvent('download')
    await button('Shipment CSV')
    console.log((await download).suggestedFilename())
    await button('Notifications')
    await check('Mark all as read')
    await p.getByRole('button', { name: /Mark all as read/ }).click()
    await check('Mark all as read (0)')
    await p.goto(base + '/analytics')
    await check('Delivered')
    await p.getByLabel('Shipment dates').selectOption('7')
    await check('Transportation cost CSV')
    await p.getByLabel('Shipment dates').selectOption('custom')
    await check('Shipment status')
    await p.route('**/api/**', (r) => r.abort())
    await p.goto(base + '/demo')
    await check('Offline API snapshot')
    await p.unroute('**/api/**')
    await p.route('**/api/health', (r) =>
      r.fulfill({
        status: 503,
        json: { application: 'RouteMindAI', backend: 'UP', database: 'DISCONNECTED', status: 'DEGRADED' },
      }),
    )
    await p.goto(base)
    await check('Some services are unavailable')
    await p.unroute('**/api/health')
    assert.deepEqual(errors, [])
    console.log('PASS')
  } catch (e) {
    console.log((await p.locator('body').innerText()).slice(0, 1600))
    throw e
  } finally {
    await browser.close()
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
