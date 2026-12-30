import { useEffect, useMemo, useRef, useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Link } from 'react-router-dom'
import L from 'leaflet'
import {
  Anchor,
  Warehouse,
  MapPin,
  Truck,
  TrainFront,
  Ship,
  Pause,
  Play,
  RotateCcw,
  Maximize,
  Minimize,
  X,
} from 'lucide-react'
import { refCode, stamp } from '../../context/operations'
import { linePoints, drawable } from '../../utils/network'
import data from './ex26.json'
import './simulation.css'

const colors = { ROAD: '#ff8a32', RAIL: '#398dff', SEA: '#16cbb9' }
const labels = { ROAD: 'Road', RAIL: 'Rail', SEA: 'Maritime' }
const vehicles = { ROAD: Truck, RAIL: TrainFront, SEA: Ship }
const modes = ['', 'RAIL', 'ROAD', 'SEA', 'risk']
const hubs = new Map(data.hubs.map((h) => [h.id, h]))
const moving = (s) => ['Dispatched', 'In transit'].includes(s.status)
const risky = (s) =>
  s.status !== 'Delivered' && (s.status === 'Delayed' || s.priority === 'Urgent' || s.priority === 'High')
const risk = '#ff5353',
  done = '#80b393'
const price = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })
const icon = (Icon, color, size) =>
  L.divIcon({
    className: 'ex-icon',
    iconSize: [size, size],
    html: renderToStaticMarkup(<Icon size={size - 4} color={color} aria-hidden="true" />),
  })
const point = (h) => [h.lat, h.lng]
const name = (e) => e.from.name + ' → ' + e.to.name
const edgeKey = (e) => (e.path ? 'route-' + e.route.routeId : e.a + '-' + e.b)

// Project once per edge. Binary search keeps long rail paths out of the frame loop.
function sampler(map, path) {
  const pts = path.map((p) => map.project(p, 12))
  const lengths = [0]
  for (let i = 1; i < pts.length; i++) lengths.push(lengths[i - 1] + pts[i].distanceTo(pts[i - 1]))
  return (fraction) => {
    const d = fraction * lengths.at(-1)
    let lo = 0,
      hi = pts.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (lengths[mid] < d) lo = mid
      else hi = mid
    }
    const t = (d - lengths[lo]) / (lengths[hi] - lengths[lo] || 1)
    return map.unproject(pts[lo].add(pts[hi].subtract(pts[lo]).multiplyBy(t)), 12)
  }
}

export default function Simulation({
  map,
  routes,
  ops,
  mode,
  setMode,
  full,
  setFull,
  reset,
  focus,
  onPick,
  filters,
}) {
  const [paused, pause] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [speed, rate] = useState(1)
  const [pick, select] = useState(null)
  const elapsed = useRef(0)
  const [epoch] = useState(Date.now)
  const progress = useRef(null)
  const controls = useRef(null)
  const edges = useMemo(() => {
    const byRoute = new Map()
    for (const s of ops.jobs) {
      if (Boolean(s.demo) !== Boolean(ops.demo) || s.status === 'Cancelled') continue
      if (!byRoute.has(s.route_id)) byRoute.set(s.route_id, [])
      byRoute.get(s.route_id).push(s)
    }
    const mapped = routes
      .filter(
        (r) =>
          r.geometry &&
          drawable(r) &&
          colors[r.transportMode] &&
          byRoute.has(r.routeId) &&
          !r.sourceCode.startsWith('Z9EX'),
      )
      .map((route) => {
        const jobs = byRoute.get(route.routeId)
        return {
          route,
          jobs,
          from: { name: route.sourcePort },
          to: { name: route.destinationPort },
          mode: route.transportMode,
          path: linePoints(route),
          high: jobs.some(risky),
        }
      })
      .filter((e) => e.path.length > 1)
    return mapped.concat(
      data.edges.map((e) => {
        const from = hubs.get(e.a),
          to = hubs.get(e.b)
        // Operations uses only geographic reference points and transport modes.
        if (!ops.demo) return { from, to, a: e.a, b: e.b, mode: e.mode, jobs: [], high: false }
        const route = routes.find(
          (r) => r.sourceCode === from.code && r.destinationCode === to.code && r.transportMode === e.mode,
        )
        const jobs = byRoute.get(route?.routeId) || []
        return { ...e, from, to, route, jobs, high: jobs.some(risky) }
      }),
    )
  }, [routes, ops.jobs, ops.demo])
  const shown = useMemo(
    () =>
      edges.filter(
        (e) =>
          (!mode || (mode === 'risk' ? e.high : e.mode === mode)) &&
          (!filters.mode || filters.mode === e.mode) &&
          (!filters.active || e.route?.isActive) &&
          filters.routes,
      ),
    [edges, mode, filters],
  )
  const current = shown.find(
    (e) => edgeKey(e) === pick?.key || (!pick && focus && String(e.route?.routeId) === focus),
  )
  const job =
    current?.jobs.find((s) => s.id === pick?.id) ||
    (mode === 'risk' && current?.jobs.find(risky)) ||
    current?.jobs.find(moving) ||
    current?.jobs[0]
  const active = shown.some((e) => e.jobs.some((s) => moving(s) && (mode !== 'risk' || risky(s))))
  const close = () => {
    select(null)
    onPick('')
  }
  const change = (m) => {
    close()
    setMode(m)
  }
  const rewind = () => {
    elapsed.current = 0
    select(null)
    setMode('')
    reset()
  }

  useEffect(() => {
    const area = controls.current.closest('.map-area')
    function key(e) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector('dialog[open]') ||
        e.target.closest?.('input,textarea,select,[contenteditable],[role=textbox]')
      )
        return
      if (!full && !area.matches(':hover') && !area.contains(document.activeElement)) return
      const k = e.key.toLowerCase()
      if (k === ' ' && e.target.closest?.('button,a,[role=button]')) return
      if (['1', '2', '3', '4'].includes(k)) change(modes[Number(k) - 1])
      else if (k === 'f') setFull((v) => !v)
      else if (k === 'r') rewind()
      else if (k === ' ' && active) pause((v) => !v)
      else if (k === 'escape' && current) close()
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })

  useEffect(() => {
    const layer = L.layerGroup().addTo(map)
    const points = new Set(),
      runners = []
    const show = (e, s) => {
      onPick('')
      select({ key: edgeKey(e), id: s?.id })
    }
    for (const e of shown) {
      const path = e.path || [point(e.from), point(e.to)]
      const selected = current === e
      const finished =
        selected && job
          ? job.status === 'Delivered'
          : e.jobs.length && e.jobs.every((s) => s.status === 'Delivered')
      const high = selected && job ? risky(job) : e.high
      const base = colors[e.mode]
      const shade = finished ? done : high ? risk : base
      const opacity = current && !selected ? 0.35 : 0.94
      if (!e.path) {
        points.add(e.from)
        points.add(e.to)
      }
      if (selected || high)
        L.polyline(path, {
          interactive: false,
          color: shade,
          weight: selected ? 10 : 7,
          opacity: opacity * 0.35,
        }).addTo(layer)
      const line = L.polyline(path, {
        color: shade,
        opacity,
        weight: selected ? 4 : 2.6,
        dashArray: '7 6',
        className: 'ex-line',
        interactive: !e.path || mode === 'risk',
      })
        .bindTooltip(name(e) + ' · ' + labels[e.mode] + (e.path ? ' · Mapped' : ' · Schematic'))
        .on('click', () => show(e, mode === 'risk' ? e.jobs.find(risky) : undefined))
        .addTo(layer)
      const sample = sampler(map, path)
      for (const s of e.jobs.filter(moving)) {
        if ((mode === 'risk' && !risky(s)) || (selected && job !== s)) continue
        const marker = L.marker(path[0], {
          icon: icon(vehicles[e.mode], base, 20),
          opacity,
          title: refCode(s) + ' · ' + name(e),
          zIndexOffset: 500,
        })
          .on('click', () => show(e, s))
          .addTo(layer)
        const start = Date.parse(s.departure),
          duration = Date.parse(s.eta) - start
        const initial = duration > 0 ? Math.max(0, Math.min(0.96, (epoch - start) / duration)) : 0
        runners.push({ marker, line, sample, initial, s })
      }
    }
    if (filters.ports)
      for (const h of points) {
        const count = ops.demo && ops.stock.filter((i) => i.warehouse === 'DEMO/' + h.code).length
        const text = !ops.demo
          ? h.name + ' · City reference'
          : h.name +
            ' · ' +
            (h.sea ? 'Port' : 'Hub') +
            (h.warehouse ? ' · Warehouse (' + count + ' stock lines)' : '')
        L.marker(point(h), {
          icon: icon(!ops.demo ? MapPin : h.sea ? Anchor : h.warehouse ? Warehouse : MapPin, '#ffbc79', 17),
          title: text,
        })
          .bindTooltip(text)
          .on('click', () => map.setView(point(h), Math.max(6, map.getZoom())))
          .addTo(layer)
      }
    let frame, last
    function draw(now) {
      if (last !== undefined) elapsed.current += Math.min(100, now - last) * speed
      last = now
      for (const { marker, line, sample, initial, s } of runners) {
        const f = (initial + elapsed.current / 60000) % 1
        marker.setLatLng(sample(f))
        line.getElement()?.setAttribute('stroke-dashoffset', String(-elapsed.current / 75))
        if (job === s && progress.current) progress.current.textContent = Math.floor(f * 100) + '%'
      }
      if (!paused && runners.length) frame = requestAnimationFrame(draw)
    }
    draw(performance.now())
    return () => {
      cancelAnimationFrame(frame)
      map.removeLayer(layer)
    }
  }, [map, shown, current, job, ops.stock, ops.demo, paused, speed, filters.ports, mode, onPick, epoch])

  const button = (text, tip, fn, pressed, disabled = false) => (
    <button
      key={tip}
      type="button"
      title={tip}
      aria-label={tip}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={fn}
    >
      {text}
    </button>
  )
  return (
    <>
      <div className="ex-tools" ref={controls} role="group" aria-label="Network map controls">
        {modes.map((m, i) => {
          const label = labels[m] || (m ? 'High risk' : 'All')
          return button(
            <>
              <i style={{ background: colors[m] || (m ? risk : '#bbb') }} />
              {label}
            </>,
            label + ' routes' + (i < 4 ? ' (' + (i + 1) + ')' : ' · delayed or elevated priority'),
            () => change(m),
            mode === m,
          )
        })}
        <button type="button" title="Reset India view (R)" aria-label="Reset India view (R)" onClick={rewind}>
          <RotateCcw />
        </button>
        {button(full ? <Minimize /> : <Maximize />, 'Toggle fullscreen (F)', () => setFull((v) => !v))}
        {(ops.demo || active) &&
          button(
            paused ? <Play /> : <Pause />,
            (paused ? 'Resume' : 'Pause') + ' simulation (Space)',
            () => pause((v) => !v),
            paused,
            !active,
          )}
        {(ops.demo || active) &&
          [1, 2, 5].map((n) => button(n + '×', 'Simulation speed ' + n + '×', () => rate(n), speed === n))}
      </div>
      {current && (
        <section className="ex-card" aria-label="Route details">
          {button(<X />, 'Close details (Escape)', close)}
          <strong>{name(current)}</strong>
          <div>
            {labels[current.mode]} · {current.path ? current.route.quality : 'Schematic'}
            {Number.isFinite(job?.plan?.hours ?? current.hours) && (
              <div>{job?.plan?.hours ?? current.hours} h</div>
            )}
            {Number.isFinite(job?.plan?.cost ?? current.cost) && (
              <div>{price.format(job?.plan?.cost ?? current.cost)} est.</div>
            )}
          </div>
          {job ? (
            <>
              <div>
                {current.jobs.map((s) =>
                  button(
                    refCode(s),
                    refCode(s) + ' ' + s.status,
                    () => select({ key: edgeKey(current), id: s.id }),
                    job === s,
                  ),
                )}
              </div>
              <p>
                {job.cargo} · {job.tonnes} t · {job.status}
              </p>
              <p>ETA {stamp(job.eta)}</p>
              <p>{risky(job) ? 'High risk · ' + job.priority : 'Priority · ' + job.priority}</p>
              {job.events?.[0]?.note?.startsWith('EX26 synthetic demo |') && (
                <p>{job.events[0].note.split('|')[1]}</p>
              )}
              {moving(job) && (
                <p>
                  Simulated progress <b ref={progress} />
                </p>
              )}
              <Link to={'/track/' + job.id}>Shipment details →</Link>
            </>
          ) : (
            <p>{ops.demo ? 'No demo shipment loaded' : 'City connection only · Not a scheduled service'}</p>
          )}
        </section>
      )}
    </>
  )
}
