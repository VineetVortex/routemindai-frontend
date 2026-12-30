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
    RAISE NOTICE 'EX26 already installed. No changes.'; RETURN;
  END IF;
  IF EXISTS (SELECT FROM public.inventory_items WHERE sku LIKE 'EX26-%' OR warehouse LIKE 'DEMO/Z9EX%') THEN
    RAISE EXCEPTION 'EX26 inventory namespace in use'; END IF;
  INSERT INTO public.ports(port_code,port_name,port_type,city,state,latitude,longitude) VALUES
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
('Z9EXRPR', '[EX26 DEMO] Raipur', 'DRY_PORT', 'Raipur', 'Chhattisgarh', 21.23694, 81.633061);
  INSERT INTO public.routes(source_port_id,destination_port_id,transport_mode,estimated_hours,estimated_cost_inr,is_active)
  SELECT a.port_id,b.port_id,v.mode,v.h,v.c,false FROM (VALUES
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
  ) v(src,dst,mode,h,c) JOIN public.ports a ON a.port_code=v.src JOIN public.ports b ON b.port_code=v.dst;
  PERFORM set_config('rma.shipment','',true);
  PERFORM set_config('rma.reason','EX26 synthetic opening balance',true);
  INSERT INTO public.inventory_items(id,product,sku,warehouse,stock,reorder,price,demo,unit)
  SELECT v.id::uuid,v.product,v.sku,v.warehouse,v.stock,v.reorder,v.price,true,'t' FROM (VALUES
('9ee72b16-ea19-4db8-9f01-000000000001', 'Electronics', 'EX26-01', 'DEMO/Z9EXDEL', 0, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000002', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXDEL', 2, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000003', 'Auto components', 'EX26-03', 'DEMO/Z9EXDEL', 22, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000004', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXDEL', 29, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000005', 'Rice', 'EX26-05', 'DEMO/Z9EXDEL', 110, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000006', 'FMCG', 'EX26-06', 'DEMO/Z9EXDEL', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000007', 'Machinery', 'EX26-07', 'DEMO/Z9EXDEL', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000008', 'Steel coils', 'EX26-08', 'DEMO/Z9EXDEL', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000009', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXBOM', 2, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000010', 'Auto components', 'EX26-03', 'DEMO/Z9EXBOM', 22, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000011', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXBOM', 29, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000012', 'Rice', 'EX26-05', 'DEMO/Z9EXBOM', 110, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000013', 'FMCG', 'EX26-06', 'DEMO/Z9EXBOM', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000014', 'Machinery', 'EX26-07', 'DEMO/Z9EXBOM', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000015', 'Steel coils', 'EX26-08', 'DEMO/Z9EXBOM', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000016', 'Cement', 'EX26-09', 'DEMO/Z9EXBOM', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000017', 'Auto components', 'EX26-03', 'DEMO/Z9EXMAA', 22, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000018', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXMAA', 29, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000019', 'Rice', 'EX26-05', 'DEMO/Z9EXMAA', 110, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000020', 'FMCG', 'EX26-06', 'DEMO/Z9EXMAA', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000021', 'Machinery', 'EX26-07', 'DEMO/Z9EXMAA', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000022', 'Steel coils', 'EX26-08', 'DEMO/Z9EXMAA', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000023', 'Cement', 'EX26-09', 'DEMO/Z9EXMAA', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000024', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXMAA', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000025', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXBLR', 29, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000026', 'Rice', 'EX26-05', 'DEMO/Z9EXBLR', 110, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000027', 'FMCG', 'EX26-06', 'DEMO/Z9EXBLR', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000028', 'Machinery', 'EX26-07', 'DEMO/Z9EXBLR', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000029', 'Steel coils', 'EX26-08', 'DEMO/Z9EXBLR', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000030', 'Cement', 'EX26-09', 'DEMO/Z9EXBLR', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000031', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXBLR', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000032', 'Electronics', 'EX26-01', 'DEMO/Z9EXBLR', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000033', 'Rice', 'EX26-05', 'DEMO/Z9EXHYD', 110, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000034', 'FMCG', 'EX26-06', 'DEMO/Z9EXHYD', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000035', 'Machinery', 'EX26-07', 'DEMO/Z9EXHYD', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000036', 'Steel coils', 'EX26-08', 'DEMO/Z9EXHYD', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000037', 'Cement', 'EX26-09', 'DEMO/Z9EXHYD', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000038', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXHYD', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000039', 'Electronics', 'EX26-01', 'DEMO/Z9EXHYD', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000040', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXHYD', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000041', 'FMCG', 'EX26-06', 'DEMO/Z9EXAMD', 108, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000042', 'Machinery', 'EX26-07', 'DEMO/Z9EXAMD', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000043', 'Steel coils', 'EX26-08', 'DEMO/Z9EXAMD', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000044', 'Cement', 'EX26-09', 'DEMO/Z9EXAMD', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000045', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXAMD', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000046', 'Electronics', 'EX26-01', 'DEMO/Z9EXAMD', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000047', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXAMD', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000048', 'Auto components', 'EX26-03', 'DEMO/Z9EXAMD', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000049', 'Machinery', 'EX26-07', 'DEMO/Z9EXNGP', 84, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000050', 'Steel coils', 'EX26-08', 'DEMO/Z9EXNGP', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000051', 'Cement', 'EX26-09', 'DEMO/Z9EXNGP', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000052', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXNGP', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000053', 'Electronics', 'EX26-01', 'DEMO/Z9EXNGP', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000054', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXNGP', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000055', 'Auto components', 'EX26-03', 'DEMO/Z9EXNGP', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000056', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXNGP', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000057', 'Steel coils', 'EX26-08', 'DEMO/Z9EXCCU', 240, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000058', 'Cement', 'EX26-09', 'DEMO/Z9EXCCU', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000059', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXCCU', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000060', 'Electronics', 'EX26-01', 'DEMO/Z9EXCCU', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000061', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXCCU', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000062', 'Auto components', 'EX26-03', 'DEMO/Z9EXCCU', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000063', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXCCU', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000064', 'Rice', 'EX26-05', 'DEMO/Z9EXCCU', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000065', 'Cement', 'EX26-09', 'DEMO/Z9EXPNQ', 0, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000066', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXPNQ', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000067', 'Electronics', 'EX26-01', 'DEMO/Z9EXPNQ', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000068', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXPNQ', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000069', 'Auto components', 'EX26-03', 'DEMO/Z9EXPNQ', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000070', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXPNQ', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000071', 'Rice', 'EX26-05', 'DEMO/Z9EXPNQ', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000072', 'FMCG', 'EX26-06', 'DEMO/Z9EXPNQ', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000073', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXLKO', 10, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000074', 'Electronics', 'EX26-01', 'DEMO/Z9EXLKO', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000075', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXLKO', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000076', 'Auto components', 'EX26-03', 'DEMO/Z9EXLKO', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000077', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXLKO', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000078', 'Rice', 'EX26-05', 'DEMO/Z9EXLKO', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000079', 'FMCG', 'EX26-06', 'DEMO/Z9EXLKO', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000080', 'Machinery', 'EX26-07', 'DEMO/Z9EXLKO', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000081', 'Electronics', 'EX26-01', 'DEMO/Z9EXJAI', 6, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000082', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXJAI', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000083', 'Auto components', 'EX26-03', 'DEMO/Z9EXJAI', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000084', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXJAI', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000085', 'Rice', 'EX26-05', 'DEMO/Z9EXJAI', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000086', 'FMCG', 'EX26-06', 'DEMO/Z9EXJAI', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000087', 'Machinery', 'EX26-07', 'DEMO/Z9EXJAI', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000088', 'Steel coils', 'EX26-08', 'DEMO/Z9EXJAI', 24, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000089', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXSTV', 7, 4, 4900000),
('9ee72b16-ea19-4db8-9f01-000000000090', 'Auto components', 'EX26-03', 'DEMO/Z9EXSTV', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000091', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXSTV', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000092', 'Rice', 'EX26-05', 'DEMO/Z9EXSTV', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000093', 'FMCG', 'EX26-06', 'DEMO/Z9EXSTV', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000094', 'Machinery', 'EX26-07', 'DEMO/Z9EXSTV', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000095', 'Steel coils', 'EX26-08', 'DEMO/Z9EXSTV', 24, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000096', 'Cement', 'EX26-09', 'DEMO/Z9EXSTV', 80, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000097', 'Auto components', 'EX26-03', 'DEMO/Z9EXPAT', 44, 22, 240000),
('9ee72b16-ea19-4db8-9f01-000000000098', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXPAT', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000099', 'Rice', 'EX26-05', 'DEMO/Z9EXPAT', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000100', 'FMCG', 'EX26-06', 'DEMO/Z9EXPAT', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000101', 'Machinery', 'EX26-07', 'DEMO/Z9EXPAT', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000102', 'Steel coils', 'EX26-08', 'DEMO/Z9EXPAT', 24, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000103', 'Cement', 'EX26-09', 'DEMO/Z9EXPAT', 80, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000104', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXPAT', 40, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000105', 'Cotton textiles', 'EX26-04', 'DEMO/Z9EXGAU', 54, 18, 190000),
('9ee72b16-ea19-4db8-9f01-000000000106', 'Rice', 'EX26-05', 'DEMO/Z9EXGAU', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000107', 'FMCG', 'EX26-06', 'DEMO/Z9EXGAU', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000108', 'Machinery', 'EX26-07', 'DEMO/Z9EXGAU', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000109', 'Steel coils', 'EX26-08', 'DEMO/Z9EXGAU', 24, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000110', 'Cement', 'EX26-09', 'DEMO/Z9EXGAU', 80, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000111', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXGAU', 40, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000112', 'Electronics', 'EX26-01', 'DEMO/Z9EXGAU', 12, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000113', 'Rice', 'EX26-05', 'DEMO/Z9EXIDR', 385, 55, 42000),
('9ee72b16-ea19-4db8-9f01-000000000114', 'FMCG', 'EX26-06', 'DEMO/Z9EXIDR', 144, 36, 115000),
('9ee72b16-ea19-4db8-9f01-000000000115', 'Machinery', 'EX26-07', 'DEMO/Z9EXIDR', 0, 12, 325000),
('9ee72b16-ea19-4db8-9f01-000000000116', 'Steel coils', 'EX26-08', 'DEMO/Z9EXIDR', 24, 60, 61000),
('9ee72b16-ea19-4db8-9f01-000000000117', 'Cement', 'EX26-09', 'DEMO/Z9EXIDR', 80, 80, 7600),
('9ee72b16-ea19-4db8-9f01-000000000118', 'Packaged foods', 'EX26-10', 'DEMO/Z9EXIDR', 40, 25, 92000),
('9ee72b16-ea19-4db8-9f01-000000000119', 'Electronics', 'EX26-01', 'DEMO/Z9EXIDR', 12, 6, 3600000),
('9ee72b16-ea19-4db8-9f01-000000000120', 'Pharmaceuticals', 'EX26-02', 'DEMO/Z9EXIDR', 12, 4, 4900000)
  ) v(id,product,sku,warehouse,stock,reorder,price);
  -- Snapshots: opening balances already exclude dispatched cargo. The existing
  -- shipment_stock trigger reserves linked Planned quantities exactly once.
  FOR x IN SELECT v.*,r.route_id,r.estimated_hours,r.estimated_cost_inr FROM (VALUES
('9ee72b16-ea19-4db8-9f02-000000000001', 'Z9EXDEL', 'Z9EXJAI', 'ROAD', 'Cotton textiles', 7, -1, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000004', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000002', 'Z9EXJAI', 'Z9EXAMD', 'RAIL', 'Auto components', 11, -7, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000083', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000003', 'Z9EXAMD', 'Z9EXMUN', 'ROAD', 'Steel coils', 10, -4, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000043', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000004', 'Z9EXDEL', 'Z9EXKNP', 'RAIL', 'Machinery', 21, -11, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000007', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000005', 'Z9EXKNP', 'Z9EXPAT', 'ROAD', 'Steel coils', 12, -10, 'In transit', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000006', 'Z9EXPAT', 'Z9EXCCU', 'RAIL', 'Auto components', 11, -19, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000097', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000007', 'Z9EXDEL', 'Z9EXNGP', 'RAIL', 'Rice', 27, -33, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000005', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000008', 'Z9EXNGP', 'Z9EXHYD', 'ROAD', 'Pharmaceuticals', 1, -2, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000054', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000009', 'Z9EXHYD', 'Z9EXMAA', 'RAIL', 'Steel coils', 30, -7, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000036', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000010', 'Z9EXBOM', 'Z9EXPNQ', 'ROAD', 'Steel coils', 17, -2, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000015', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000011', 'Z9EXPNQ', 'Z9EXBLR', 'ROAD', 'Pharmaceuticals', 1, -12, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000068', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000012', 'Z9EXAMD', 'Z9EXSTV', 'RAIL', 'Machinery', 21, -10, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000042', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000013', 'Z9EXSTV', 'Z9EXBOM', 'ROAD', 'Cotton textiles', 8, -7, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000091', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000014', 'Z9EXMAA', 'Z9EXBLR', 'ROAD', 'Machinery', 9, -10, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000021', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000015', 'Z9EXBLR', 'Z9EXCOK', 'RAIL', 'Steel coils', 36, -3, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000029', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000016', 'Z9EXCCU', 'Z9EXGAU', 'RAIL', 'Steel coils', 37, -7, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000057', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000017', 'Z9EXHYD', 'Z9EXBLR', 'ROAD', 'FMCG', 12, -6, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000034', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000018', 'Z9EXMUN', 'Z9EXBOM', 'SEA', 'Electronics', 19, -24, 'In transit', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000019', 'Z9EXBOM', 'Z9EXCOK', 'SEA', 'Machinery', 20, -48, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000014', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000020', 'Z9EXMAA', 'Z9EXVTZ', 'SEA', 'Steel coils', 21, -39, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000022', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000021', 'Z9EXVTZ', 'Z9EXCCU', 'SEA', 'Cotton textiles', 22, -53, 'In transit', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000022', 'Z9EXLDH', 'Z9EXDEL', 'ROAD', 'Rice', 17, -1, 'In transit', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000023', 'Z9EXDEL', 'Z9EXLKO', 'ROAD', 'FMCG', 18, -3, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000006', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000024', 'Z9EXIDR', 'Z9EXNGP', 'ROAD', 'Electronics', 3, -5, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000119', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000025', 'Z9EXNGP', 'Z9EXRPR', 'RAIL', 'Cotton textiles', 13, -9, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000056', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000026', 'Z9EXLKO', 'Z9EXPAT', 'ROAD', 'Pharmaceuticals', 1, -9, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000075', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000027', 'Z9EXGAU', 'Z9EXPAT', 'RAIL', 'Rice', 23, -24, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000106', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000028', 'Z9EXJAI', 'Z9EXIDR', 'ROAD', 'Cotton textiles', 11, -14, 'In transit', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000084', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000029', 'Z9EXCOK', 'Z9EXMAA', 'SEA', 'Pharmaceuticals', 22, -181, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000030', 'Z9EXRPR', 'Z9EXCCU', 'RAIL', 'Auto components', 26, -184, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000031', 'Z9EXDEL', 'Z9EXJAI', 'ROAD', 'Cotton textiles', 14, -180, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000032', 'Z9EXJAI', 'Z9EXAMD', 'RAIL', 'Rice', 28, -226, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000033', 'Z9EXAMD', 'Z9EXMUN', 'ROAD', 'FMCG', 16, -38, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000034', 'Z9EXDEL', 'Z9EXKNP', 'RAIL', 'Machinery', 30, -76, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000035', 'Z9EXKNP', 'Z9EXPAT', 'ROAD', 'Steel coils', 18, -93, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000036', 'Z9EXPAT', 'Z9EXCCU', 'RAIL', 'Cement', 32, -127, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000037', 'Z9EXDEL', 'Z9EXNGP', 'RAIL', 'Packaged foods', 33, -166, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000038', 'Z9EXNGP', 'Z9EXHYD', 'ROAD', 'Electronics', 9, -162, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000039', 'Z9EXHYD', 'Z9EXMAA', 'RAIL', 'Pharmaceuticals', 35, -201, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000040', 'Z9EXBOM', 'Z9EXPNQ', 'ROAD', 'Auto components', 11, -200, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000041', 'Z9EXPNQ', 'Z9EXBLR', 'ROAD', 'Cotton textiles', 12, -53, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000042', 'Z9EXAMD', 'Z9EXSTV', 'RAIL', 'Rice', 38, -69, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000043', 'Z9EXSTV', 'Z9EXBOM', 'ROAD', 'FMCG', 14, -84, 'Delivered', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000044', 'Z9EXMAA', 'Z9EXBLR', 'ROAD', 'Steel coils', 15, -20, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000022', 'EX26 synthetic demo | Truck breakdown'),
('9ee72b16-ea19-4db8-9f02-000000000045', 'Z9EXBLR', 'Z9EXCOK', 'RAIL', 'Cotton textiles', 7, -34, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000025', 'EX26 synthetic demo | Rail interchange delay'),
('9ee72b16-ea19-4db8-9f02-000000000046', 'Z9EXCCU', 'Z9EXGAU', 'RAIL', 'Pharmaceuticals', 1, -41, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000061', 'EX26 synthetic demo | Rail diversion'),
('9ee72b16-ea19-4db8-9f02-000000000047', 'Z9EXHYD', 'Z9EXBLR', 'ROAD', 'Machinery', 18, -30, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000035', 'EX26 synthetic demo | Warehouse shortage'),
('9ee72b16-ea19-4db8-9f02-000000000048', 'Z9EXMUN', 'Z9EXBOM', 'SEA', 'Electronics', 25, -69, 'Delayed', 'Urgent', NULL, 'EX26 synthetic demo | Port congestion'),
('9ee72b16-ea19-4db8-9f02-000000000049', 'Z9EXBOM', 'Z9EXCOK', 'SEA', 'Steel coils', 18, -104, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000015', 'EX26 synthetic demo | Delivery deadline risk'),
('9ee72b16-ea19-4db8-9f02-000000000050', 'Z9EXMAA', 'Z9EXVTZ', 'SEA', 'Cotton textiles', 7, -76, 'Delayed', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000018', 'EX26 synthetic demo | Supplier delay'),
('9ee72b16-ea19-4db8-9f02-000000000051', 'Z9EXVTZ', 'Z9EXCCU', 'SEA', 'Cotton textiles', 20, -77, 'Delayed', 'Urgent', NULL, 'EX26 synthetic demo | Dock congestion'),
('9ee72b16-ea19-4db8-9f02-000000000052', 'Z9EXLDH', 'Z9EXDEL', 'ROAD', 'Rice', 11, 26, 'Planned', 'Normal', NULL, 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000053', 'Z9EXDEL', 'Z9EXLKO', 'ROAD', 'Machinery', 12, 35, 'Planned', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000007', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000054', 'Z9EXIDR', 'Z9EXNGP', 'ROAD', 'Pharmaceuticals', 3, 44, 'Planned', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000120', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000055', 'Z9EXNGP', 'Z9EXRPR', 'RAIL', 'Machinery', 21, 53, 'Planned', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000049', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000056', 'Z9EXLKO', 'Z9EXPAT', 'ROAD', 'Auto components', 11, 62, 'Planned', 'Normal', '9ee72b16-ea19-4db8-9f01-000000000076', 'EX26 synthetic demo | Scheduled service'),
('9ee72b16-ea19-4db8-9f02-000000000057', 'Z9EXGAU', 'Z9EXPAT', 'RAIL', 'FMCG', 28, 8, 'Planned', 'High', '9ee72b16-ea19-4db8-9f01-000000000107', 'EX26 synthetic demo | Inventory imbalance'),
('9ee72b16-ea19-4db8-9f02-000000000058', 'Z9EXJAI', 'Z9EXIDR', 'ROAD', 'Rice', 17, 17, 'Planned', 'Urgent', '9ee72b16-ea19-4db8-9f01-000000000085', 'EX26 synthetic demo | On hold - Supplier hold'),
('9ee72b16-ea19-4db8-9f02-000000000059', 'Z9EXCOK', 'Z9EXMAA', 'SEA', 'Pharmaceuticals', 20, 26, 'Planned', 'Urgent', NULL, 'EX26 synthetic demo | On hold - High freight cost'),
('9ee72b16-ea19-4db8-9f02-000000000060', 'Z9EXRPR', 'Z9EXCCU', 'RAIL', 'Auto components', 31, 35, 'Planned', 'Urgent', NULL, 'EX26 synthetic demo | On hold - Quality hold')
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
END;
$demo$;
COMMIT;
