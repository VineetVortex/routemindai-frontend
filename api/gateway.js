// Vercel server function. Only allow the application's JSON endpoints.
const endpoints = /^(health|network|ports|routes|session|inventory|shipments(\/[1-9]\d*(\/events)?)?|ai\/(models|analyze))$/

export default async function gateway(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  const fail = (status, error) => res.status(status).json({ error })
  const { route } = req.query
  if (typeof route !== 'string' || !endpoints.test(route)) return fail(404, 'Unknown API route')
  if (!['GET', 'PUT', 'POST', 'DELETE'].includes(req.method)) return fail(405, 'Invalid method')
  const { RAILWAY_ORIGIN: origin, PROXY_SECRET: secret } = process.env
  if (!/^https:\/\/[a-z0-9.-]+$/i.test(origin || '') || !secret || secret.length < 32)
    return fail(503, 'API proxy is not configured')
  const h = req.headers
  if (h['sec-fetch-site'] === 'cross-site' ||
      (req.method !== 'GET' && (!h.host || h.origin !== 'https://' + h.host)))
    return fail(403, 'Invalid request origin')
  const headers = { Accept: 'application/json', 'X-RouteMind-Proxy': secret }
  for (const key of ['x-csrf-token', 'x-routemind']) {
    if (typeof h[key] === 'string') headers[key] = h[key]
  }
  const session = h.cookie?.match(/(?:^|;\s*)(JSESSIONID=[\w.-]+)(?:;|$)/)
  if (session) headers.Cookie = session[1]
  let body
  if (['POST', 'PUT'].includes(req.method)) {
    if (!/^application\/json\b/i.test(h['content-type'] || '')) return fail(415, 'Expected JSON')
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(req.body)
  }
  const demo = /^(inventory|shipments)(\/|$)/.test(route) ? '?demo=true' : ''
  try {
    const upstream = await fetch(origin + '/api/' + route + demo, {
      method: req.method, headers, body, redirect: 'error', signal: AbortSignal.timeout(170000),
    })
    const cookie = upstream.headers.get('set-cookie')?.match(/^JSESSIONID=([\w.-]+)/)
    const flags = '; Path=/api; Secure; HttpOnly; SameSite=Strict'
    if (route === 'session' && upstream.ok && req.method === 'DELETE')
      res.setHeader('Set-Cookie', 'JSESSIONID=; Max-Age=0' + flags)
    else if (cookie) res.setHeader('Set-Cookie', 'JSESSIONID=' + cookie[1] + flags)
    if (upstream.status === 204) return res.status(204).end()
    if (!upstream.headers.get('content-type')?.includes('application/json'))
      return fail(502, 'Unexpected response from application server')
    const data = await upstream.json()
    return res.status(upstream.status).json(data)
  } catch {
    return fail(502, 'Application server unavailable')
  }
}
