import fs from 'node:fs'
import assert from 'node:assert/strict'
const read = (name) => JSON.parse(fs.readFileSync('src/' + name + '.json'))
const cities = read('india').cities
const mundra = read('demo-ports').find((p) => p.portCode === 'INMUN1')
const hubs = [
  ['DEL', 'Delhi', 'Delhi'],
  ['BOM', 'Mumbai', 'Maharashtra'],
  ['MAA', 'Chennai', 'Tamil Nadu'],
  ['BLR', 'Bengaluru', 'Karnataka'],
  ['HYD', 'Hyderabad', 'Telangana'],
  ['AMD', 'Ahmedabad', 'Gujarat'],
  ['NGP', 'Nagpur', 'Maharashtra'],
  ['CCU', 'Kolkata', 'West Bengal'],
  ['PNQ', 'Pune', 'Maharashtra'],
  ['LKO', 'Lucknow', 'Uttar Pradesh'],
  ['JAI', 'Jaipur', 'Rajasthan'],
  ['STV', 'Surat', 'Gujarat'],
  ['PAT', 'Patna', 'Bihar'],
  ['GAU', 'Guwahati', 'Assam'],
  ['IDR', 'Indore', 'Madhya Pradesh'],
  ['MUN', 'Mundra', 'Gujarat'],
  ['KNP', 'Kanpur', 'Uttar Pradesh'],
  ['COK', 'Kochi', 'Kerala'],
  ['VTZ', 'Visakhapatnam', 'Andhra Pradesh'],
  ['LDH', 'Ludhiana', 'Punjab'],
  ['RPR', 'Raipur', 'Chhattisgarh'],
].map(([id, name, state], i) => {
  const [, lng, lat] =
    id === 'MUN'
      ? ['', mundra.longitude, mundra.latitude]
      : cities.find((c) => c[0] === (id === 'VTZ' ? 'Vishakhapatnam' : name))
  return {
    id,
    code: 'Z9EX' + id,
    name,
    state,
    lat,
    lng,
    warehouse: i < 15,
    sea: 'BOM MAA MUN COK VTZ CCU'.split(' ').includes(id),
  }
})
const edges = [
  'DEL JAI ROAD',
  'JAI AMD RAIL',
  'AMD MUN ROAD',
  'DEL KNP RAIL',
  'KNP PAT ROAD',
  'PAT CCU RAIL',
  'DEL NGP RAIL',
  'NGP HYD ROAD',
  'HYD MAA RAIL',
  'BOM PNQ ROAD',
  'PNQ BLR ROAD',
  'AMD STV RAIL',
  'STV BOM ROAD',
  'MAA BLR ROAD',
  'BLR COK RAIL',
  'CCU GAU RAIL',
  'HYD BLR ROAD',
  'MUN BOM SEA',
  'BOM COK SEA',
  'MAA VTZ SEA',
  'VTZ CCU SEA',
  'LDH DEL ROAD',
  'DEL LKO ROAD',
  'IDR NGP ROAD',
  'NGP RPR RAIL',
  'LKO PAT ROAD',
  'GAU PAT RAIL',
  'JAI IDR ROAD',
  'COK MAA SEA',
  'RPR CCU RAIL',
].map((row, i) => {
  const [a, b, mode] = row.split(' '),
    [s, d] = [a, b].map((k) => hubs.find((h) => h.id === k))
  const km = Math.hypot(
    (s.lat - d.lat) * 111,
    (s.lng - d.lng) * 111 * Math.cos(((s.lat + d.lat) * Math.PI) / 360),
  )
  const [speed, handling, rate] = { ROAD: [38, 4, 48], RAIL: [32, 12, 29], SEA: [20, 26, 19] }[mode]
  return {
    a,
    b,
    mode,
    hours: Math.ceil((km * 1.25) / speed + handling),
    cost: Math.round(((km * 1.25 * rate + handling * 850) * (i === 28 ? 1.65 : 1)) / 100) * 100,
  }
})
const goods = [
  ['Electronics', 3600000],
  ['Pharmaceuticals', 4900000],
  ['Auto components', 240000],
  ['Cotton textiles', 190000],
  ['Rice', 42000],
  ['FMCG', 115000],
  ['Machinery', 325000],
  ['Steel coils', 61000],
  ['Cement', 7600],
  ['Packaged foods', 92000],
]
const uuid = (type, n) => '9ee72b16-ea19-4db8-9f0' + type + '-' + String(n).padStart(12, '0')
const stock = hubs.slice(0, 15).flatMap((h, i) =>
  Array.from({ length: 8 }, (_, k) => {
    const g = (i + k) % 10,
      threshold = [6, 4, 22, 18, 55, 36, 12, 60, 80, 25][g]
    return [
      uuid(1, i * 8 + k + 1),
      goods[g][0],
      'EX26-' + String(g + 1).padStart(2, '0'),
      'DEMO/' + h.code,
      Math.ceil(threshold * [0, 0.4, 1, 1.6, 2, 3, 7, 4][(k + i) % 8]),
      threshold,
      goods[g][1],
    ]
  }),
)
const risks = [
  'Truck breakdown',
  'Rail interchange delay',
  'Rail diversion',
  'Warehouse shortage',
  'Port congestion',
  'Delivery deadline risk',
  'Supplier delay',
  'Dock congestion',
  'High freight cost',
  'Supplier hold',
  'Inventory imbalance',
  'Quality hold',
]
const jobs = Array.from({ length: 60 }, (_, i) => {
  const edge = edges[i % 30],
    hub = hubs.find((h) => h.id === edge.a)
  const status = i < 28 ? 'In transit' : i < 43 ? 'Delivered' : i < 51 ? 'Delayed' : 'Planned'
  const risk = i >= 43 && i < 51 ? i - 43 : i === 58 ? 8 : i === 57 ? 9 : i === 59 ? 11 : i === 56 ? 10 : null
  const hold = i >= 57
  const candidates = stock.filter((r) => r[3] === 'DEMO/' + hub.code && r[4] > r[5] * 1.5)
  const item = status === 'Delivered' ? null : candidates[(i + Math.floor(i / 30)) % candidates.length]
  const cargo = item?.[1] ?? goods[(i + 3) % 10][0]
  const t = Math.min(
    edge.mode === 'ROAD' ? 8 + (i % 12) : edge.mode === 'SEA' ? 18 + (i % 8) : 22 + (i % 25),
    item ? Math.max(1, Math.floor(item[4] / 4)) : 60,
  )
  const start =
    status === 'Planned'
      ? 8 + (i % 7) * 9
      : status === 'Delivered'
        ? -edge.hours - 24 - (i % 8) * 24
        : status === 'Delayed'
          ? -edge.hours - 3 - (i % 10)
          : -Math.max(1, Math.floor(edge.hours * (0.12 + (i % 7) * 0.1)))
  const note =
    'EX26 synthetic demo | ' +
    (risk === null ? 'Scheduled service' : (hold ? 'On hold - ' : '') + risks[risk])
  return [
    uuid(2, i + 1),
    hub.code,
    'Z9EX' + edge.b,
    edge.mode,
    cargo,
    t,
    start,
    status,
    risk === null ? 'Normal' : hold || status === 'Delayed' ? 'Urgent' : 'High',
    status === 'Delivered' ? null : (item?.[0] ?? null),
    note,
  ]
})
assert.equal(new Set(jobs.map(j=>j[4])).size, goods.length)
assert.equal(new Set(edges.map((e) => e.a + e.b + e.mode)).size, 30)
assert.equal(new Set(stock.map((r) => r[0])).size, 120)
assert.equal(jobs.filter((j) => !j[10].includes('Scheduled service')).length, 12)
for (const r of stock)
  assert(jobs.filter((j) => j[9] === r[0] && j[7] === 'Planned').reduce((a, j) => a + j[5], 0) <= r[4])
const values = (rows) =>
  rows
    .map(
      (row) =>
        '(' +
        row
          .map((v) => (v === null ? 'NULL' : typeof v === 'string' ? "'" + v.replaceAll("'", "''") + "'" : v))
          .join(', ') +
        ')',
    )
    .join(',\n')
const ports = values(
  hubs.map((h) => [
    h.code,
    '[EX26 DEMO] ' + h.name,
    h.sea ? 'SEAPORT' : 'DRY_PORT',
    h.name,
    h.state,
    h.lat,
    h.lng,
  ]),
)
const routes = values(edges.map((e) => ['Z9EX' + e.a, 'Z9EX' + e.b, e.mode, e.hours, e.cost]))
const header = `-- EX26 synthetic demonstration only. Run the whole file in routemindai.
-- City centroids and hypothetical estimates, not reviewed freight alignments.
-- Shared ports and inactive services remain visible to network reports.
BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '5s';
DO $demo$
DECLARE
  pcount int; rcount int; icount int; scount int; sid bigint;
  x record; t timestamptz; arrival timestamptz; steps text[]; k int;
  refs uuid[] := ARRAY[${jobs.map((j) => "'" + j[0] + "'").join(',')}]::uuid[];
  items uuid[] := ARRAY[${stock.map((j) => "'" + j[0] + "'").join(',')}]::uuid[];
  codes text[] := ARRAY[${hubs.map((h) => "'" + h.code + "'").join(',')}];
BEGIN
  IF current_database()<>'routemindai' THEN RAISE EXCEPTION 'Wrong database'; END IF;
  PERFORM pg_advisory_xact_lock(26091287);
  SELECT count(*) INTO pcount FROM public.ports WHERE port_code=ANY(codes);
  SELECT count(*) INTO rcount FROM public.routes r JOIN public.ports p ON p.port_id=r.source_port_id WHERE p.port_code=ANY(codes);
  SELECT count(*) INTO icount FROM public.inventory_items WHERE id=ANY(items);
  SELECT count(*) INTO scount FROM public.shipments WHERE reference=ANY(refs);
  IF pcount+rcount+icount+scount>0 THEN
    IF pcount<>21 OR rcount<>30 OR icount<>120 OR scount<>60
      OR (SELECT count(*) FROM public.ports p JOIN (VALUES
${ports}
      ) v(code,n,kind,city,st,lat,lng) ON (p.port_code,p.port_name,p.port_type,p.city,p.state)=(v.code,v.n,v.kind,v.city,v.st)
      AND abs(p.latitude-v.lat)<0.0001 AND abs(p.longitude-v.lng)<0.0001)<>21
      OR (SELECT count(*) FROM public.routes r JOIN public.ports a ON a.port_id=r.source_port_id
       JOIN public.ports b ON b.port_id=r.destination_port_id JOIN (VALUES
${routes}
      ) v(src,dst,mode,h,c) ON (a.port_code,b.port_code,r.transport_mode,r.estimated_hours,r.estimated_cost_inr)=(v.src,v.dst,v.mode,v.h,v.c)
       WHERE NOT r.is_active AND r.distance_km IS NULL AND r.created_at=a.created_at AND a.created_at=b.created_at)<>30
      OR EXISTS (SELECT FROM public.inventory_items WHERE id=ANY(items) AND (NOT demo OR sku NOT LIKE 'EX26-%' OR NOT (substr(warehouse,6)=ANY(codes))))
      OR EXISTS (SELECT FROM public.shipments s WHERE reference=ANY(refs) AND
        (NOT demo OR request_id IS DISTINCT FROM reference OR customer_id IS NOT NULL OR NOT EXISTS
         (SELECT FROM public.shipment_events e WHERE e.shipment_id=s.id AND e.version=0 AND e.note LIKE 'EX26 synthetic demo |%')))
    THEN RAISE EXCEPTION 'Incomplete or conflicting EX26 batch. Review manually.'; END IF;
`
const end = `END;
$demo$;
COMMIT;
`
const seed =
  header +
  `    RAISE NOTICE 'EX26 already installed. No changes.'; RETURN;
  END IF;
  IF EXISTS (SELECT FROM public.inventory_items WHERE sku LIKE 'EX26-%' OR warehouse LIKE 'DEMO/Z9EX%') THEN
    RAISE EXCEPTION 'EX26 inventory namespace in use'; END IF;
  INSERT INTO public.ports(port_code,port_name,port_type,city,state,latitude,longitude) VALUES
${ports};
  INSERT INTO public.routes(source_port_id,destination_port_id,transport_mode,estimated_hours,estimated_cost_inr,is_active)
  SELECT a.port_id,b.port_id,v.mode,v.h,v.c,false FROM (VALUES
${routes}
  ) v(src,dst,mode,h,c) JOIN public.ports a ON a.port_code=v.src JOIN public.ports b ON b.port_code=v.dst;
  PERFORM set_config('rma.shipment','',true);
  PERFORM set_config('rma.reason','EX26 synthetic opening balance',true);
  INSERT INTO public.inventory_items(id,product,sku,warehouse,stock,reorder,price,demo,unit)
  SELECT v.id::uuid,v.product,v.sku,v.warehouse,v.stock,v.reorder,v.price,true,'t' FROM (VALUES
${values(stock)}
  ) v(id,product,sku,warehouse,stock,reorder,price);
  -- Snapshots: opening balances already exclude dispatched cargo. The existing
  -- shipment_stock trigger reserves linked Planned quantities exactly once.
  FOR x IN SELECT v.*,r.route_id,r.estimated_hours,r.estimated_cost_inr FROM (VALUES
${values(jobs)}
  ) v(ref,src,dst,mode,cargo,tonnes,offset_h,stage,priority,item,note)
  JOIN public.ports a ON a.port_code=v.src JOIN public.ports b ON b.port_code=v.dst
  JOIN public.routes r ON r.source_port_id=a.port_id AND r.destination_port_id=b.port_id AND r.transport_mode=v.mode
  LOOP
    t:=now()+x.offset_h*interval '1 hour';
    arrival:=t+x.estimated_hours::double precision*interval '1 hour';
    steps:=CASE x.stage WHEN 'Planned' THEN ARRAY['Planned']
       WHEN 'In transit' THEN ARRAY['Planned','Dispatched','In transit']
       ELSE ARRAY['Planned','Dispatched','In transit',x.stage] END;
    INSERT INTO public.shipments(reference,request_id,route_id,cargo,tonnes,departure,eta,status,version,item_id,priority,demo,created_at,plan)
    VALUES(x.ref::uuid,x.ref::uuid,x.route_id,x.cargo,x.tonnes,t,arrival,x.stage,cardinality(steps)-1,x.item::uuid,x.priority,true,least(t,now())-interval '1 day',
      jsonb_build_object('ids',jsonb_build_array(x.route_id),'codes',jsonb_build_array(x.src,x.dst),
        'a',jsonb_build_object('from',x.src,'to',x.dst,'tonnes',x.tonnes,'category',x.cargo),
        'algorithm','EX26 synthetic estimate','mode',x.mode,'cost',x.estimated_cost_inr,'hours',x.estimated_hours))
    RETURNING id INTO sid;
    FOR k IN 1..cardinality(steps) LOOP
      INSERT INTO public.shipment_events(shipment_id,version,status,note,recorded_at)
      VALUES(sid,k-1,steps[k],x.note,CASE k WHEN 1 THEN least(t,now())-interval '1 day'
         WHEN 2 THEN t WHEN 3 THEN t+interval '30 minutes'
         WHEN 4 THEN CASE WHEN x.stage='Delivered' AND x.offset_h::int % 3=0 THEN arrival+interval '2 hours' ELSE arrival END END);
    END LOOP;
  END LOOP;
  IF (SELECT count(*) FROM public.shipments WHERE reference=ANY(refs) AND demo)<>60
    OR (SELECT count(*) FROM public.inventory_items WHERE id=ANY(items) AND demo)<>120
    OR (SELECT count(*) FROM public.stock_movements WHERE item_id=ANY(items) AND reason='EX26 synthetic opening balance')<>120
    THEN RAISE EXCEPTION 'EX26 validation failed'; END IF;
` +
  end
const cleanup =
  header.replace(
    '  SELECT count(*) INTO pcount',
    '  LOCK TABLE public.ports, public.routes, public.shipments, public.inventory_items, public.shipment_events, public.stock_movements IN SHARE ROW EXCLUSIVE MODE;\n  SELECT count(*) INTO pcount',
  ) +
  `  ELSE RAISE NOTICE 'EX26 absent'; RETURN; END IF;
  -- Refuse cleanup if later edits, allocations or event history exist.
  IF EXISTS (SELECT FROM public.shipments s WHERE reference=ANY(refs) AND
      (version<>CASE status WHEN 'Planned' THEN 0 WHEN 'In transit' THEN 2 WHEN 'Delayed' THEN 3 WHEN 'Delivered' THEN 3 ELSE -1 END
       OR item_id IS NOT NULL AND NOT (item_id=ANY(items))))
    OR EXISTS (SELECT FROM public.shipment_events e JOIN public.shipments s ON s.id=e.shipment_id
       WHERE s.reference=ANY(refs) AND e.note NOT LIKE 'EX26 synthetic demo |%')
    OR EXISTS (SELECT FROM public.inventory_items i WHERE i.id=ANY(items) AND
      i.version<>(SELECT count(*) FROM public.shipments s WHERE s.item_id=i.id AND s.reference=ANY(refs) AND s.status='Planned'))
    OR EXISTS (SELECT FROM public.stock_movements m WHERE m.item_id=ANY(items) AND NOT
       ((m.shipment_id IS NULL AND reason='EX26 synthetic opening balance') OR
        (reason='Planned' AND EXISTS(SELECT FROM public.shipments s WHERE s.id=m.shipment_id AND s.reference=ANY(refs) AND s.item_id=m.item_id))))
    THEN RAISE EXCEPTION 'Batch changed since installation. Review dependencies first.'; END IF;
  DELETE FROM public.stock_movements WHERE item_id=ANY(items) AND reason IN ('EX26 synthetic opening balance','Planned');
  DELETE FROM public.shipment_events e USING public.shipments s WHERE e.shipment_id=s.id AND s.demo AND s.reference=ANY(refs) AND e.note LIKE 'EX26 synthetic demo |%';
  DELETE FROM public.shipments WHERE demo AND reference=ANY(refs) AND request_id=reference;
  DELETE FROM public.inventory_items WHERE demo AND id=ANY(items) AND sku LIKE 'EX26-%';
  DELETE FROM public.routes r USING public.ports a,public.ports b WHERE NOT r.is_active AND r.source_port_id=a.port_id AND r.destination_port_id=b.port_id AND a.port_code=ANY(codes) AND b.port_code=ANY(codes);
  DELETE FROM public.ports WHERE port_code=ANY(codes) AND port_name LIKE '[EX26 DEMO] %';
` +
  end
fs.writeFileSync('scripts/ex26-seed.sql', seed)
fs.writeFileSync('scripts/ex26-cleanup.sql', cleanup)
fs.writeFileSync('src/components/map/ex26.json', JSON.stringify({ hubs, edges }, null, 2) + '\n')
