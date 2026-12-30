import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
  p.setDefaultTimeout(8000)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.stack))
  const base = 'http://localhost:5173'
  await p.goto(base + '/shipments', { waitUntil: 'domcontentloaded' })
  await p.locator('.startup').waitFor()
  await p.waitForURL('**/login')
  assert.ok(await p.evaluate(() => performance.now() >= 2000))
  await p.getByLabel('Show password').click()
  assert.equal(await p.locator('[name=password]').getAttribute('type'), 'text')
  await p.getByRole('button', { name: 'Sign in', exact: true }).click()
  assert.ok(await p.locator('input:invalid').count())
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  console.log(await p.getByRole('alert').innerText())
  await p.route('**/api/session', (r) => r.abort())
  await p.reload()
  await p.getByText('Cannot reach the server').waitFor()
  console.log('Startup, login, protected route and offline checks passed')
  await p.unroute('**/api/session')
  // Isolated component checks only on an account-free local server. Never submit forms.
  if ((await (await p.request.get(base + '/api/session')).json()).role !== 'LOCAL')
    throw Error('LOCAL-only component checks require an account-free test environment')
  await p.route('**/api/**', (r) => (r.request().method() === 'GET' ? r.continue() : r.abort()))
  await p.setViewportSize({ width: 1366, height: 900 })
  await p.evaluate(async () => {
    const urls = performance.getEntriesByType('resource').map((r) => r.name)
    const load = (path) => import(urls.find((u) => u.includes('/deps/' + path + '.js?')))
    const { default: React } = await load('react'),
      { default: dom } = await load('react-dom_client'),
      { MemoryRouter, useNavigate } = await load('react-router-dom')
    const { default: Provider } = await import('/src/context/AppProvider.jsx'),
      { default: App } = await import('/src/App.jsx')
    const user = await (await fetch('/api/session')).json()
    const div = document.createElement('div')
    document.getElementById('root').hidden = true
    document.body.append(div)
    function Host() {
      window.visit = useNavigate()
      return React.createElement(App)
    }
    dom
      .createRoot(div)
      .render(
        React.createElement(
          MemoryRouter,
          null,
          React.createElement(Provider, { user }, React.createElement(Host)),
        ),
      )
  })
  await p.locator('.leaflet-marker-icon').first().waitFor()
  await p.getByLabel('Use light theme').click()
  await p.getByLabel('Use dark theme').click()
  for (const path of [
    '/',
    '/map',
    '/ports',
    '/routes',
    '/route-planner',
    '/compare',
    '/shipments',
    '/inventory',
    '/risk',
    '/command',
    '/assistant',
    '/recommendations',
    '/analytics',
    '/settings',
    '/local/shipments',
    '/local/inventory',
    '/track/1',
    '/demo',
  ]) {
    await p.evaluate((path) => window.visit(path), path)
    await p.waitForTimeout(650)
    console.log(path, (await p.locator('body').innerText()).slice(-65))
    assert.equal(errors.length, 0, errors.join(','))
    if (path === '/map') {
      await p.getByLabel('Select route', { exact: true }).selectOption('1')
      await p.getByLabel('Fullscreen map').click()
      await p.getByLabel('Exit fullscreen').click()
      await p.getByLabel('Reset India view').click()
    }
    if (path === '/shipments') await p.getByLabel('Filter status').selectOption('Delivered')
    if (path === '/assistant') await p.getByText('Compare available routes.', { exact: true }).click()
    await p.setViewportSize({ width: 390, height: 844 })
    await p.waitForTimeout(180)
    if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth))
      console.log('overflow', path)
    await p.setViewportSize({ width: 1366, height: 900 })
  }
} finally {
  await browser.close()
}
