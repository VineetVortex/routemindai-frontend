import fs from 'node:fs'
import { search } from '../src/algorithms/search.js'
import { haversine } from '../src/utils/distance.js'
const data = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'))
if (data.remark) throw Error(data.remark)
const points = new Map(),
  edges = [],
  used = new Set(),
  stations = new Map()
for (const e of data.elements)
  if (e.type === 'node') {
    points.set(e.id, [e.lon, e.lat])
    if (e.tags?.name) stations.set(e.id, e.tags)
  }
for (const w of data.elements)
  if (w.type === 'way') {
    const t = w.tags
    if (
      t.railway !== 'rail' ||
      (t.gauge && t.gauge !== '1676') ||
      t.usage === 'tourism' ||
      t.access === 'no' ||
      t.freight === 'no' ||
      (t.service === 'crossover' && t.disused === 'yes') ||
      t.disused === 'yes' ||
      t.passenger === 'only'
    )
      continue
    for (let i = 1; i < w.nodes.length; i++) {
      const from = w.nodes[i - 1],
        to = w.nodes[i],
        weight = haversine(points.get(from), points.get(to))
      if (!weight) continue
      used.add(from)
      used.add(to)
      if (t.oneway !== '-1') edges.push({ from, to, weight, w: w.id })
      if (t.oneway !== 'yes') edges.push({ from: to, to: from, weight, w: w.id })
    }
  }
const tracks = data.elements.filter(
  (w) =>
    w.type === 'way' &&
    w.tags.railway === 'rail' &&
    !w.tags.service &&
    (!w.tags.gauge || w.tags.gauge === '1676'),
)
const lines = tracks.filter((w) => w.tags.usage === 'main' || w.tags.usage === 'branch')
const freight = tracks.filter(
  (w) =>
    w.tags.railway_traffic_mode === 'freight' ||
    w.tags['railway:traffic_mode'] === 'freight' ||
    /dedicated freight corridor|WDFC/i.test(w.tags.name || ''),
)
console.log('main / freight', lines.length, freight.length)
for (const [name, list] of [
  ['tracks', lines],
  ['freight', freight],
])
  if (list.length) {
    const coordinates = list
      .map((w) => w.nodes.map((id) => points.get(id)))
      .filter((line) => line.every(Boolean))
    fs.writeFileSync(
      'public/' + name + '.geojson',
      JSON.stringify({ type: 'MultiLineString', coordinates }),
    )
  }
const terminals = JSON.parse(fs.readFileSync(process.argv[3], 'utf8').replace(/^\uFEFF/, ''))
const nearby = new Map()
const cell = ([x, y]) => Math.floor(x * 100) * 10000 + Math.floor(y * 100)
for (const [id, t] of stations) {
  const key = cell(points.get(id))
  if (!nearby.has(key)) nearby.set(key, [])
  nearby.get(key).push({ id, t })
}
const features = []
for (const r of terminals) {
  if (r.transportMode !== 'RAIL') continue
  const ends = ['source', 'destination'].map((k) => [r[k + 'Longitude'], r[k + 'Latitude']])
  const anchors = ends.map((p) => {
    let id,
      dist = 3
    for (const n of used) {
      const d = haversine(p, points.get(n))
      if (d != null && d < dist) {
        dist = d
        id = n
      }
    }
    return { id, dist }
  })
  const result = search(edges, points, anchors[0].id, anchors[1].id)
  console.log(r.destinationCode, anchors, result?.score)
  if (!result) continue
  const ids = [anchors[0].id, ...result.path.map((e) => e.to)]
  const found = new Map()
  for (const n of ids) {
    const k = cell(points.get(n))
    for (const delta of [-10000, 0, 10000])
      for (const j of [-1, 0, 1])
        for (const { id, t } of nearby.get(k + delta + j) || []) {
          const point = points.get(id),
            offset = haversine(point, points.get(n)),
            name = t['name:en'] || t.name
          if (offset < 0.25 && offset < (found.get(id)?.offset ?? Infinity))
            found.set(id, {
              id,
              name,
              code: t.ref,
              point,
              offset,
              junction: t.railway === 'junction' || /junction/i.test(name),
            })
        }
  }
  const stops = [...found.values()]
  console.log(ids.length, stops.length, stops.map((s) => s.code).join(' '))
  features.push({
    type: 'Feature',
    properties: {
      source: r.sourceCode,
      destination: r.destinationCode,
      ends,
      anchors,
      stops,
      ways: [...new Set(result.path.map((e) => e.w))],
      updated: data.osm3s.timestamp_osm_base,
    },
    geometry: { type: 'LineString', coordinates: ids.map((n) => points.get(n)) },
  })
}
if (features.length)
  fs.writeFileSync(
    'src/rail.json',
    JSON.stringify({
      type: 'FeatureCollection',
      features,
      license: '© OpenStreetMap contributors, ODbL 1.0',
    }),
  )

const index=new Map([...used].map((id,i)=>[id,i]))
fs.writeFileSync('public/graph.json', JSON.stringify({nodes:[...used].map(id=>[id,...points.get(id)]),links:edges.map(e=>[index.get(e.from),index.get(e.to)])}))
console.log(used.size,edges.length)
