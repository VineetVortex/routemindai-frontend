import { useState, useEffect, useCallback, useRef } from 'react'
import { api, requestError, readOperations } from '../services/api'

export const refCode = (s) => (s.demo ? 'DEMO-' : 'RMAI-') + String(s.id).padStart(6, '0')
export const stamp = (v) =>
  v ? new Date(v).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST' : 'Unavailable'
export function useOperations(profile, logout) {
  const [dataset] = useState(() => {
    try {
      return sessionStorage.getItem('dataset') === 'demo'
    } catch {
      return false
    }
  })
  const [data, set] = useState({ stock: [], jobs: [] }),
    [error, warn] = useState(''),
    [busy, wait] = useState(false)
  const [alerts, notify] = useState([]),
    [seenByUser, mark] = useState(() => {
      try {
        return JSON.parse(localStorage.getItem('ops.read.v2')) || {}
      } catch {
        return {}
      }
    })
  const reads = useRef(null)
  const seq = useRef(0),
    lock = useRef(false)
  const demo = dataset && profile.role !== 'CUSTOMER'
  const suffix = demo ? '?demo=true' : ''
  const reload = useCallback(async () => {
    reads.current?.abort()
    const controller = new AbortController()
    reads.current = controller
    const current = ++seq.current
    try {
      const customer = profile.role === 'CUSTOMER'
      const [jobs, stock] = await Promise.all(
        ['shipments', 'inventory'].map((k) =>
          customer && k === 'inventory'
            ? []
            : readOperations(k,customer ? '' : suffix,controller.signal),
        ),
      )
      if (![jobs, stock].every((rows) => Array.isArray(rows) && rows.every((r) => r?.id != null)))
        throw Error('Invalid operation records.')
      if (!controller.signal.aborted && seq.current === current) {
        set({ jobs, stock, ready: true })
        warn('')
      }
    } catch (e) {
      if (!controller.signal.aborted && seq.current === current) {
        set({ jobs: [], stock: [] })
        warn('Operations unavailable. ' + requestError(e))
      }
    }
  }, [suffix, profile.role])
  useEffect(() => {
    const timer = setTimeout(reload, 0)
    window.addEventListener('focus', reload)
    return () => {
      clearTimeout(timer)
      reads.current?.abort()
      window.removeEventListener('focus', reload)
    }
  }, [reload])
  async function save(path, body, method = 'put') {
    if (lock.current) return
    lock.current = true
    wait(true)
    warn('')
    try {
      const r = await api[method]('/' + path + suffix, body, { headers: { 'X-CSRF-Token': profile.csrf } })
      if (method === 'post' && !r.data?.id) throw Error('Missing record ID')
      await reload()
      return r.data ?? true
    } catch (e) {
      if (e.response?.status === 401) return
      warn(
        typeof e.response?.data?.error === 'string'
          ? e.response.data.error
          : 'Save failed. Refresh to verify before retrying.',
      )
    } finally {
      lock.current = false
      wait(false)
    }
  }
  const viewer = profile.username || 'local'
  const seen = Array.isArray(seenByUser[viewer]) ? seenByUser[viewer] : []
  const notices = [
    ...alerts,
    ...data.jobs.flatMap((s) =>
      (s.events || []).map((e) => ({
        id: 's' + s.id + '/' + e.version,
        to: '/track/' + s.id,
        severity: e.status === 'Delayed' ? 'Warning' : 'Info',
        text: refCode(s) + ' · ' + e.status + ' · ' + e.note,
        date: e.recorded_at,
      })),
    ),
    ...data.stock
      .filter((i) => i.stock <= i.reorder)
      .map((i) => ({
        id: i.id + '/' + i.version,
        severity: 'Warning',
        text: 'Low inventory · ' + i.product + ' · ' + i.warehouse,
        to: '/inventory',
        date: i.movements?.[0]?.recorded_at,
      })),
  ].sort((a, b) => Date.parse(b.date) - Date.parse(a.date))
  function read(ids) {
    const next = { ...seenByUser, [viewer]: [...new Set([...seen, ...ids])] }
    mark(next)
    try {
      localStorage.setItem('ops.read.v2', JSON.stringify(next))
    } catch {
      /* session only */
    }
  }
  function alert(text, to) {
    notify((old) => [{ id: crypto.randomUUID(), date: new Date().toISOString(), text, to }, ...old])
  }
  const ship = ['ADMIN', 'LOGISTICS_MANAGER'].includes(profile.role)
  const inventory = ['ADMIN', 'WAREHOUSE_MANAGER'].includes(profile.role)
  return {
    ...data,
    profile,
    ship,
    inventory,
    logout,
    demo,
    reload,
    save,
    busy,
    error,
    notices,
    seen,
    read,
    alert,
  }
}
