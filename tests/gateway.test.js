import test from 'node:test'
import assert from 'node:assert/strict'
import gateway from '../api/gateway.js'

test('hosted demo restricts proxy routes, origin, cookies and dataset', async (t) => {
  const previous = { ...process.env }
  t.after(() => {
    for (const key of ['PROXY_SECRET', 'RAILWAY_ORIGIN']) {
      if (previous[key] === undefined) delete process.env[key]
      else process.env[key] = previous[key]
    }
  })
  process.env.RAILWAY_ORIGIN = 'https://example.invalid'
  process.env.PROXY_SECRET = 'x'.repeat(40)
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    Response.json([], { headers: { 'Set-Cookie': 'JSESSIONID=test; Path=/' } }),
  )
  const res = {
    headers: {},
    setHeader(key, value) { this.headers[key] = value },
    status(code) { this.code = code; return this },
    json() {},
  }
  const req = { query: { route: '../private' }, method: 'GET', headers: { cookie: 'unrelated=1; JSESSIONID=test' } }
  await gateway(req, res)
  assert.equal(res.code, 404)
  req.query.route = 'shipments'
  req.method = 'POST'
  await gateway(req, res)
  assert.equal(res.code, 403)
  assert.equal(fetch.mock.callCount(), 0)
  req.method = 'GET'
  for (const route of ['shipments', 'inventory', 'shipments/1/events']) {
    req.query = { route, demo: 'false' }
    await gateway(req, res)
    const [url, options] = fetch.mock.calls.at(-1).arguments
    assert.equal(url, 'https://example.invalid/api/' + route + '?demo=true')
    assert.equal(options.headers.Cookie, 'JSESSIONID=test')
    assert.match(res.headers['Set-Cookie'], /Secure; HttpOnly; SameSite=Strict/)
  }
})
