-- EX26 synthetic demonstration only. Run the whole file in routemindai.
-- City centroids and hypothetical estimates, not reviewed freight alignments.
-- Shared ports and inactive services remain visible to network reports.
BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '5s';
DO $demo$
DECLARE
  pcount int; rcount int; icount int; scount int; sid bigint;
  x record; t timestamptz; arrival timestamptz; steps text[]; k int;
  refs uuid[] := ARRAY['9ee72b16-ea19-4db8-9f02-000000000001','9ee72b16-ea19-4db8-9f02-000000000002','9ee72b16-ea19-4db8-9f02-000000000003','9ee72b16-ea19-4db8-9f02-000000000004','9ee72b16-ea19-4db8-9f02-000000000005','9ee72b16-ea19-4db8-9f02-000000000006','9ee72b16-ea19-4db8-9f02-000000000007','9ee72b16-ea19-4db8-9f02-000000000008','9ee72b16-ea19-4db8-9f02-000000000009','9ee72b16-ea19-4db8-9f02-000000000010','9ee72b16-ea19-4db8-9f02-000000000011','9ee72b16-ea19-4db8-9f02-000000000012','9ee72b16-ea19-4db8-9f02-000000000013','9ee72b16-ea19-4db8-9f02-000000000014','9ee72b16-ea19-4db8-9f02-000000000015','9ee72b16-ea19-4db8-9f02-000000000016','9ee72b16-ea19-4db8-9f02-000000000017','9ee72b16-ea19-4db8-9f02-000000000018','9ee72b16-ea19-4db8-9f02-000000000019','9ee72b16-ea19-4db8-9f02-000000000020','9ee72b16-ea19-4db8-9f02-000000000021','9ee72b16-ea19-4db8-9f02-000000000022','9ee72b16-ea19-4db8-9f02-000000000023','9ee72b16-ea19-4db8-9f02-000000000024','9ee72b16-ea19-4db8-9f02-000000000025','9ee72b16-ea19-4db8-9f02-000000000026','9ee72b16-ea19-4db8-9f02-000000000027','9ee72b16-ea19-4db8-9f02-000000000028','9ee72b16-ea19-4db8-9f02-000000000029','9ee72b16-ea19-4db8-9f02-000000000030','9ee72b16-ea19-4db8-9f02-000000000031','9ee72b16-ea19-4db8-9f02-000000000032','9ee72b16-ea19-4db8-9f02-000000000033','9ee72b16-ea19-4db8-9f02-000000000034','9ee72b16-ea19-4db8-9f02-000000000035','9ee72b16-ea19-4db8-9f02-000000000036','9ee72b16-ea19-4db8-9f02-000000000037','9ee72b16-ea19-4db8-9f02-000000000038','9ee72b16-ea19-4db8-9f02-000000000039','9ee72b16-ea19-4db8-9f02-000000000040','9ee72b16-ea19-4db8-9f02-000000000041','9ee72b16-ea19-4db8-9f02-000000000042','9ee72b16-ea19-4db8-9f02-000000000043','9ee72b16-ea19-4db8-9f02-000000000044','9ee72b16-ea19-4db8-9f02-000000000045','9ee72b16-ea19-4db8-9f02-000000000046','9ee72b16-ea19-4db8-9f02-000000000047','9ee72b16-ea19-4db8-9f02-000000000048','9ee72b16-ea19-4db8-9f02-000000000049','9ee72b16-ea19-4db8-9f02-000000000050','9ee72b16-ea19-4db8-9f02-000000000051','9ee72b16-ea19-4db8-9f02-000000000052','9ee72b16-ea19-4db8-9f02-000000000053','9ee72b16-ea19-4db8-9f02-000000000054','9ee72b16-ea19-4db8-9f02-000000000055','9ee72b16-ea19-4db8-9f02-000000000056','9ee72b16-ea19-4db8-9f02-000000000057','9ee72b16-ea19-4db8-9f02-000000000058','9ee72b16-ea19-4db8-9f02-000000000059','9ee72b16-ea19-4db8-9f02-000000000060']::uuid[];
  items uuid[] := ARRAY['9ee72b16-ea19-4db8-9f01-000000000001','9ee72b16-ea19-4db8-9f01-000000000002','9ee72b16-ea19-4db8-9f01-000000000003','9ee72b16-ea19-4db8-9f01-000000000004','9ee72b16-ea19-4db8-9f01-000000000005','9ee72b16-ea19-4db8-9f01-000000000006','9ee72b16-ea19-4db8-9f01-000000000007','9ee72b16-ea19-4db8-9f01-000000000008','9ee72b16-ea19-4db8-9f01-000000000009','9ee72b16-ea19-4db8-9f01-000000000010','9ee72b16-ea19-4db8-9f01-000000000011','9ee72b16-ea19-4db8-9f01-000000000012','9ee72b16-ea19-4db8-9f01-000000000013','9ee72b16-ea19-4db8-9f01-000000000014','9ee72b16-ea19-4db8-9f01-000000000015','9ee72b16-ea19-4db8-9f01-000000000016','9ee72b16-ea19-4db8-9f01-000000000017','9ee72b16-ea19-4db8-9f01-000000000018','9ee72b16-ea19-4db8-9f01-000000000019','9ee72b16-ea19-4db8-9f01-000000000020','9ee72b16-ea19-4db8-9f01-000000000021','9ee72b16-ea19-4db8-9f01-000000000022','9ee72b16-ea19-4db8-9f01-000000000023','9ee72b16-ea19-4db8-9f01-000000000024','9ee72b16-ea19-4db8-9f01-000000000025','9ee72b16-ea19-4db8-9f01-000000000026','9ee72b16-ea19-4db8-9f01-000000000027','9ee72b16-ea19-4db8-9f01-000000000028','9ee72b16-ea19-4db8-9f01-000000000029','9ee72b16-ea19-4db8-9f01-000000000030','9ee72b16-ea19-4db8-9f01-000000000031','9ee72b16-ea19-4db8-9f01-000000000032','9ee72b16-ea19-4db8-9f01-000000000033','9ee72b16-ea19-4db8-9f01-000000000034','9ee72b16-ea19-4db8-9f01-000000000035','9ee72b16-ea19-4db8-9f01-000000000036','9ee72b16-ea19-4db8-9f01-000000000037','9ee72b16-ea19-4db8-9f01-000000000038','9ee72b16-ea19-4db8-9f01-000000000039','9ee72b16-ea19-4db8-9f01-000000000040','9ee72b16-ea19-4db8-9f01-000000000041','9ee72b16-ea19-4db8-9f01-000000000042','9ee72b16-ea19-4db8-9f01-000000000043','9ee72b16-ea19-4db8-9f01-000000000044','9ee72b16-ea19-4db8-9f01-000000000045','9ee72b16-ea19-4db8-9f01-000000000046','9ee72b16-ea19-4db8-9f01-000000000047','9ee72b16-ea19-4db8-9f01-000000000048','9ee72b16-ea19-4db8-9f01-000000000049','9ee72b16-ea19-4db8-9f01-000000000050','9ee72b16-ea19-4db8-9f01-000000000051','9ee72b16-ea19-4db8-9f01-000000000052','9ee72b16-ea19-4db8-9f01-000000000053','9ee72b16-ea19-4db8-9f01-000000000054','9ee72b16-ea19-4db8-9f01-000000000055','9ee72b16-ea19-4db8-9f01-000000000056','9ee72b16-ea19-4db8-9f01-000000000057','9ee72b16-ea19-4db8-9f01-000000000058','9ee72b16-ea19-4db8-9f01-000000000059','9ee72b16-ea19-4db8-9f01-000000000060','9ee72b16-ea19-4db8-9f01-000000000061','9ee72b16-ea19-4db8-9f01-000000000062','9ee72b16-ea19-4db8-9f01-000000000063','9ee72b16-ea19-4db8-9f01-000000000064','9ee72b16-ea19-4db8-9f01-000000000065','9ee72b16-ea19-4db8-9f01-000000000066','9ee72b16-ea19-4db8-9f01-000000000067','9ee72b16-ea19-4db8-9f01-000000000068','9ee72b16-ea19-4db8-9f01-000000000069','9ee72b16-ea19-4db8-9f01-000000000070','9ee72b16-ea19-4db8-9f01-000000000071','9ee72b16-ea19-4db8-9f01-000000000072','9ee72b16-ea19-4db8-9f01-000000000073','9ee72b16-ea19-4db8-9f01-000000000074','9ee72b16-ea19-4db8-9f01-000000000075','9ee72b16-ea19-4db8-9f01-000000000076','9ee72b16-ea19-4db8-9f01-000000000077','9ee72b16-ea19-4db8-9f01-000000000078','9ee72b16-ea19-4db8-9f01-000000000079','9ee72b16-ea19-4db8-9f01-000000000080','9ee72b16-ea19-4db8-9f01-000000000081','9ee72b16-ea19-4db8-9f01-000000000082','9ee72b16-ea19-4db8-9f01-000000000083','9ee72b16-ea19-4db8-9f01-000000000084','9ee72b16-ea19-4db8-9f01-000000000085','9ee72b16-ea19-4db8-9f01-000000000086','9ee72b16-ea19-4db8-9f01-000000000087','9ee72b16-ea19-4db8-9f01-000000000088','9ee72b16-ea19-4db8-9f01-000000000089','9ee72b16-ea19-4db8-9f01-000000000090','9ee72b16-ea19-4db8-9f01-000000000091','9ee72b16-ea19-4db8-9f01-000000000092','9ee72b16-ea19-4db8-9f01-000000000093','9ee72b16-ea19-4db8-9f01-000000000094','9ee72b16-ea19-4db8-9f01-000000000095','9ee72b16-ea19-4db8-9f01-000000000096','9ee72b16-ea19-4db8-9f01-000000000097','9ee72b16-ea19-4db8-9f01-000000000098','9ee72b16-ea19-4db8-9f01-000000000099','9ee72b16-ea19-4db8-9f01-000000000100','9ee72b16-ea19-4db8-9f01-000000000101','9ee72b16-ea19-4db8-9f01-000000000102','9ee72b16-ea19-4db8-9f01-000000000103','9ee72b16-ea19-4db8-9f01-000000000104','9ee72b16-ea19-4db8-9f01-000000000105','9ee72b16-ea19-4db8-9f01-000000000106','9ee72b16-ea19-4db8-9f01-000000000107','9ee72b16-ea19-4db8-9f01-000000000108','9ee72b16-ea19-4db8-9f01-000000000109','9ee72b16-ea19-4db8-9f01-000000000110','9ee72b16-ea19-4db8-9f01-000000000111','9ee72b16-ea19-4db8-9f01-000000000112','9ee72b16-ea19-4db8-9f01-000000000113','9ee72b16-ea19-4db8-9f01-000000000114','9ee72b16-ea19-4db8-9f01-000000000115','9ee72b16-ea19-4db8-9f01-000000000116','9ee72b16-ea19-4db8-9f01-000000000117','9ee72b16-ea19-4db8-9f01-000000000118','9ee72b16-ea19-4db8-9f01-000000000119','9ee72b16-ea19-4db8-9f01-000000000120']::uuid[];
  codes text[] := ARRAY['Z9EXDEL','Z9EXBOM','Z9EXMAA','Z9EXBLR','Z9EXHYD','Z9EXAMD','Z9EXNGP','Z9EXCCU','Z9EXPNQ','Z9EXLKO','Z9EXJAI','Z9EXSTV','Z9EXPAT','Z9EXGAU','Z9EXIDR','Z9EXMUN','Z9EXKNP','Z9EXCOK','Z9EXVTZ','Z9EXLDH','Z9EXRPR'];
BEGIN
  IF current_database()<>'routemindai' THEN RAISE EXCEPTION 'Wrong database'; END IF;
  PERFORM pg_advisory_xact_lock(26091287);
  LOCK TABLE public.ports, public.routes, public.shipments, public.inventory_items, public.shipment_events, public.stock_movements IN SHARE ROW EXCLUSIVE MODE;
  SELECT count(*) INTO pcount FROM public.ports WHERE port_code=ANY(codes);
  SELECT count(*) INTO rcount FROM public.routes r JOIN public.ports p ON p.port_id=r.source_port_id WHERE p.port_code=ANY(codes);
  SELECT count(*) INTO icount FROM public.inventory_items WHERE id=ANY(items);
  SELECT count(*) INTO scount FROM public.shipments WHERE reference=ANY(refs);
  IF pcount+rcount+icount+scount>0 THEN
    IF pcount<>21 OR rcount<>30 OR icount<>120 OR scount<>60
      OR (SELECT count(*) FROM public.ports p JOIN (VALUES
('Z9EXDEL', '[EX26 DEMO] Delhi', 'DRY_PORT', 'Delhi', 'Delhi', 28.671939, 77.228058),
('Z9EXBOM', '[EX26 DEMO] Mumbai', 'SEAPORT', 'Mumbai', 'Maharashtra', 19.068408, 72.875839),
('Z9EXMAA', '[EX26 DEMO] Chennai', 'SEAPORT', 'Chennai', 'Tamil Nadu', 13.091934, 80.278053),
('Z9EXBLR', '[EX26 DEMO] Bengaluru', 'DRY_PORT', 'Bengaluru', 'Karnataka', 12.971941, 77.558064),
('Z9EXHYD', '[EX26 DEMO] Hyderabad', 'DRY_PORT', 'Hyderabad', 'Telangana', 17.401929, 78.478008),
('Z9EXAMD', '[EX26 DEMO] Ahmedabad', 'DRY_PORT', 'Ahmedabad', 'Gujarat', 23.031999, 72.578058),
('Z9EXNGP', '[EX26 DEMO] Nagpur', 'DRY_PORT', 'Nagpur', 'Maharashtra', 21.171906, 79.088048),
('Z9EXCCU', '[EX26 DEMO] Kolkata', 'SEAPORT', 'Kolkata', 'West Bengal', 22.569579, 88.369126),
('Z9EXPNQ', '[EX26 DEMO] Pune', 'DRY_PORT', 'Pune', 'Maharashtra', 18.516394, 73.851892),
('Z9EXLKO', '[EX26 DEMO] Lucknow', 'DRY_PORT', 'Lucknow', 'Uttar Pradesh', 26.856985, 80.913053),
('Z9EXJAI', '[EX26 DEMO] Jaipur', 'DRY_PORT', 'Jaipur', 'Rajasthan', 26.923079, 75.808042),
('Z9EXSTV', '[EX26 DEMO] Surat', 'DRY_PORT', 'Surat', 'Gujarat', 21.20193, 72.838094),
('Z9EXPAT', '[EX26 DEMO] Patna', 'DRY_PORT', 'Patna', 'Bihar', 25.626905, 85.128093),
('Z9EXGAU', '[EX26 DEMO] Guwahati', 'DRY_PORT', 'Guwahati', 'Assam', 26.161963, 91.768049),
('Z9EXIDR', '[EX26 DEMO] Indore', 'DRY_PORT', 'Indore', 'Madhya Pradesh', 22.717005, 75.863077),
('Z9EXMUN', '[EX26 DEMO] Mundra', 'SEAPORT', 'Mundra', 'Gujarat', 22.73, 69.705),
('Z9EXKNP', '[EX26 DEMO] Kanpur', 'DRY_PORT', 'Kanpur', 'Uttar Pradesh', 26.461945, 80.31805),
('Z9EXCOK', '[EX26 DEMO] Kochi', 'SEAPORT', 'Kochi', 'Kerala', 10.016953, 76.22197),
('Z9EXVTZ', '[EX26 DEMO] Visakhapatnam', 'SEAPORT', 'Visakhapatnam', 'Andhra Pradesh', 17.682903, 83.219848),
('Z9EXLDH', '[EX26 DEMO] Ludhiana', 'DRY_PORT', 'Ludhiana', 'Punjab', 30.929708, 75.870312),
('Z9EXRPR', '[EX26 DEMO] Raipur', 'DRY_PORT', 'Raipur', 'Chhattisgarh', 21.23694, 81.633061)
      ) v(code,n,kind,city,st,lat,lng) ON (p.port_code,p.port_name,p.port_type,p.city,p.state)=(v.code,v.n,v.kind,v.city,v.st)
      AND abs(p.latitude-v.lat)<0.0001 AND abs(p.longitude-v.lng)<0.0001)<>21
      OR (SELECT count(*) FROM public.routes r JOIN public.ports a ON a.port_id=r.source_port_id
       JOIN public.ports b ON b.port_id=r.destination_port_id JOIN (VALUES
('Z9EXDEL', 'Z9EXJAI', 'ROAD', 12, 17700),
('Z9EXJAI', 'Z9EXAMD', 'RAIL', 34, 29800),
('Z9EXAMD', 'Z9EXMUN', 'ROAD', 14, 21100),
('Z9EXDEL', 'Z9EXKNP', 'RAIL', 28, 24400),
('Z9EXKNP', 'Z9EXPAT', 'ROAD', 21, 32700),
('Z9EXPAT', 'Z9EXCCU', 'RAIL', 31, 27300),
('Z9EXDEL', 'Z9EXNGP', 'RAIL', 46, 41100),
('Z9EXNGP', 'Z9EXHYD', 'ROAD', 18, 28800),
('Z9EXHYD', 'Z9EXMAA', 'RAIL', 33, 28900),
('Z9EXBOM', 'Z9EXPNQ', 'ROAD', 8, 10600),
('Z9EXPNQ', 'Z9EXBLR', 'ROAD', 29, 47300),
('Z9EXAMD', 'Z9EXSTV', 'RAIL', 21, 17600),
('Z9EXSTV', 'Z9EXBOM', 'ROAD', 12, 17600),
('Z9EXMAA', 'Z9EXBLR', 'ROAD', 14, 21100),
('Z9EXBLR', 'Z9EXCOK', 'RAIL', 27, 23200),
('Z9EXCCU', 'Z9EXGAU', 'RAIL', 33, 29300),
('Z9EXHYD', 'Z9EXBLR', 'ROAD', 21, 33500),
('Z9EXMUN', 'Z9EXBOM', 'SEA', 59, 34500),
('Z9EXBOM', 'Z9EXCOK', 'SEA', 93, 47400),
('Z9EXMAA', 'Z9EXVTZ', 'SEA', 64, 36300),
('Z9EXVTZ', 'Z9EXCCU', 'SEA', 74, 40200),
('Z9EXLDH', 'Z9EXDEL', 'ROAD', 14, 20400),
('Z9EXDEL', 'Z9EXLKO', 'ROAD', 18, 28300),
('Z9EXIDR', 'Z9EXNGP', 'ROAD', 17, 25800),
('Z9EXNGP', 'Z9EXRPR', 'RAIL', 23, 19800),
('Z9EXLKO', 'Z9EXPAT', 'ROAD', 19, 29900),
('Z9EXGAU', 'Z9EXPAT', 'RAIL', 39, 34300),
('Z9EXJAI', 'Z9EXIDR', 'ROAD', 20, 31400),
('Z9EXCOK', 'Z9EXMAA', 'SEA', 61, 58300),
('Z9EXRPR', 'Z9EXCCU', 'RAIL', 40, 35900)
      ) v(src,dst,mode,h,c) ON (a.port_code,b.port_code,r.transport_mode,r.estimated_hours,r.estimated_cost_inr)=(v.src,v.dst,v.mode,v.h,v.c)
       WHERE NOT r.is_active AND r.distance_km IS NULL AND r.created_at=a.created_at AND a.created_at=b.created_at)<>30
      OR EXISTS (SELECT FROM public.inventory_items WHERE id=ANY(items) AND (NOT demo OR sku NOT LIKE 'EX26-%' OR NOT (substr(warehouse,6)=ANY(codes))))
      OR EXISTS (SELECT FROM public.shipments s WHERE reference=ANY(refs) AND
        (NOT demo OR request_id IS DISTINCT FROM reference OR customer_id IS NOT NULL OR NOT EXISTS
         (SELECT FROM public.shipment_events e WHERE e.shipment_id=s.id AND e.version=0 AND e.note LIKE 'EX26 synthetic demo |%')))
    THEN RAISE EXCEPTION 'Incomplete or conflicting EX26 batch. Review manually.'; END IF;
  ELSE RAISE NOTICE 'EX26 absent'; RETURN; END IF;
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
END;
$demo$;
COMMIT;
