> Historical project notes. For current deployment, verification and API behavior see [README](README.md), [test report](FINAL_TEST_REPORT.md) and [API contract](API_DOCUMENTATION.md). Earlier status and endpoint observations may differ.

# RouteMindAI — Data Verification & Real Coverage Report

**Audit Date:** `2026-12-27`  
**Frontend Root:** `.`
**Backend Root:** `C:\Development\RouteMindAI-Workspace\routemindai-backend`  
**Database Safety:** Read-only audit. **No SQL migrations or updates were executed against the live PostgreSQL database.**

> **Strict Integrity Rule:** No coordinates, customs codes, schedules, freight rates, or train authorizations were fabricated. Computed OpenStreetMap (OSM) rail paths in `src/rail.json` are **NOT** officially verified freight alignments. Area-level public coordinates are explicitly separated from surveyed terminal gate / rail siding coordinates.

---

## 1. Exact Explanation of Current Dashboard Metrics

The Dashboard (`src/pages/Dashboard.jsx`) currently reports:

| Dashboard Metric | Observed Value | Exact Source & Computation |
| --- | ---: | --- |
| **Total Logistics Hubs** | **5** | `requests.ports.data?.length` (`Dashboard.jsx#L32`). `GET /api/ports` (`PortServlet.java`) and offline snapshot `src/demo-ports.json` return exactly 5 rows from `public.ports`: `INTKD6`, `INPPG6`, `INDEL4`, `INMUN1`, `INNSA1`. |
| **Mapped Locations** | **3** | `ports.filter(mapped).length` (`Dashboard.jsx#L27,L34`), where `mapped()` (`src/utils/network.js#L7-L8`) requires finite numeric `latitude` (`|lat| ≤ 90`) and `longitude` (`|lon| ≤ 180`). Only `INTKD6`, `INMUN1`, and `INNSA1` have stored coordinates. `INPPG6` and `INDEL4` have `latitude: null, longitude: null` (`3 / 5 = 60% mapped`, `2 hubs pending location`). |
| **Active Routes** | **2** | `routes.filter(r => r.isActive).length` (`Dashboard.jsx#L26,L33`). `GET /api/routes` (`RouteServlet.java`) and `src/demo-routes.json` return exactly 2 rows from `public.routes`, both `transportMode: "RAIL"` and `isActive: true`: **#1** `INTKD6 → INMUN1` and **#2** `INTKD6 → INNSA1`. Both have `distanceKm: null`, `estimatedHours: null`, and `estimatedCostINR: null`. |
| **Verified Geometry** | **0** | `routes.filter(r => r.geometryVerified && r.geometry).length` (`Dashboard.jsx#L50`). **Zero** for three compounding reasons detailed below. |

### Why `Verified Geometry` Is `0` (Three Compounding Reasons)

1. **`GET /api/routes` (`RouteServlet.java`) does not query or join `public.route_geometry`:** Its SQL only selects `public.routes` joined with `public.ports` (`source_port_id`, `destination_port_id`). It never returns `geometry`, `geometryVerified`, or `geometrySource`.
2. **`V001__reviewed_network.sql` is optional and unapplied in the observed deployment, and the frontend never calls `/api/network`:** `NetworkServlet.java` (`GET /api/network`) reads `public.route_geometry` and `public.port_coordinate_sources`, returning HTTP `503 {"error":"GIS migration required"}` (`SQLState 42P01`) when `V001` is absent. Even if `V001` were applied, `src/services/api.js` and `src/context/AppProvider.jsx` only request `health`, `ports`, and `routes` — they never call `/api/network`.
3. **Strict client-side verification gate in `src/utils/geometry.js` (`enrich()`):**
   ```js
   const reviewed = !!(
     r.geometryVerified === true &&
     r.geometrySource &&
     lengthKm(candidate) > 0 &&
     (candidate.type === 'LineString' || ...)
   )
   ```
   The bundled `src/rail.json` geometries (Overpass OSM snapshot `2026-12-27T09:31:09Z`) are computed shortest paths over OSM railway tags, **not** operator-certified freight alignments. `enrich()` therefore sets `geometryVerified: false`, `distanceSource: 'RAIL_NETWORK'`, and `quality: 'Computed railway network path'`.

### Summary of Existing 5 Database / Snapshot Records (`src/demo-ports.json` & `src/demo-routes.json`)

| `portId` | Customs Code | Name | Type | City / State | Stored Lat | Stored Lon | Status |
| ---: | --- | --- | --- | --- | ---: | ---: | --- |
| 1 | `INTKD6` | ICD Tughlakabad | `DRY_PORT` | New Delhi, Delhi | `28.509070` | `77.289040` | Mapped (gate/siding review pending) |
| 2 | `INPPG6` | ICD Patparganj | `DRY_PORT` | Delhi, Delhi | `null` | `null` | **Pending coordinates** |
| 3 | `INDEL4` | Delhi Air Cargo Complex | `AIR_CARGO` | New Delhi, Delhi | `null` | `null` | **Pending coordinates** |
| 4 | `INMUN1` | Mundra Port | `SEAPORT` | Mundra, Gujarat | `22.730000` | `69.705000` | Mapped (gate/siding review pending) |
| 5 | `INNSA1` | Jawaharlal Nehru Port | `SEAPORT` | Navi Mumbai, Maharashtra | `18.945278` | `72.940000` | Mapped (gate/siding review pending) |

---

## 2. Authoritative Public Source Verification (2026-12-27)

### Baseline Official Documents Referenced in Repo (`DATA_SOURCES.md`)

- **Source A — ICEGATE 2.0 Live Locations List:** <https://www.icegate.gov.in/sites/default/files/2022-12/ICEGATE%202.0%20live%20locations%20%281%29.pdf>
- **Source B — ICEGATE Customs–DGFT Annexure C:** <https://www.icegate.gov.in/sites/default/files/2022-02/ICES%201%205%20Customs%20-%20DGFT%20Message%20Formats%20Version%201%209%20%2821%2007%2008%29.pdf#page=62>
- **Source C — MoPSW Annual Report 2024–25:** <https://shipmin.gov.in/sites/default/files/Annual%20Report%202024-25%20-%20English.pdf>
- **JNPA Rail Access:** <https://www.jnport.gov.in/page/rail-access/SmdDc3FGTHJJeWlhVVF6MFEzcDBlZz09>
- **Adani Ports Operational Highlights Q1 FY26:** <https://www.adaniports.com/-/media/Project/Ports/Investor/Investor-Downloads/Operational-Highlights/Q1-FY26.pdf#page=17>
- **PIB WDFC Release (Dadri–JNPT):** <https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287642&lang=2&reg=48>
- **DIAL / IGI Airport Cargo Overview:** <https://www.newdelhiairport.in/cargo/>

> **Important Operator Correction for ICD Patparganj (`INPPG6`):**  
> Public records (`cewacor.nic.in`, `icegate.gov.in`) identify **ICD Patparganj** (near Gazipur Village / Ghazipur Bus Depot, Road No. 56, Delhi 110096) as operated/managed by **CWC (Central Warehousing Corporation)**, **NOT CONCOR**. Crucially, ICD Patparganj does **not** have a direct onboard railhead — it relies primarily on **road transport** to gateway ports or rail transshipment via rail-linked NCR depots such as ICD Tughlakabad (`INTKD6`) or ICD Loni. Do **not** model `INPPG6` as a direct rail siding hub without operator confirmation.

---

### 2.1 Existing 5 Hubs — Verification & Cross-Check

| Customs Code | Facility Name | Operator (Public Info) | DB Stored Lat, Lon | Public Reference Lat, Lon | Coordinate Verification Status | Railway Connectivity Status | Operational Verification Status | Primary Authoritative Sources | Last Verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **`INTKD6`** | ICD Tughlakabad (New Delhi, Delhi) | **CONCOR** (Area-I North, Tughlakabad Cluster) | `28.509070, 77.289040` | Approx. terminal area `28.5084, 77.2841` (UN/LOCODE `INTKD`). Existing DB point is within ~0.5 km (yard polygon vs center); `src/rail.json` anchor dist = `0.27 km`. | **Needs field/operator survey** *(public area verified; exact gate/siding point unconfirmed)* | **Verified rail-linked** — major Indian Railways siding & container yard handling block rakes / double-stack container trains | Listed on ICEGATE (Source A) & CONCOR Area-I (`concorindia.co.in`); exact schedules/tariffs unverified | Source A (`icegate.gov.in`), `concorindia.co.in`, `sezexplorer.org`, `un.org`, `src/rail.json` | `2026-12-27` |
| **`INPPG6`** | **ICD Patparganj** (Gazipur / Patparganj, Delhi) | **CWC** (Central Warehousing Corporation — **NOT CONCOR**) | **`null, null`** | Approx. Patparganj / Gazipur area zone: **`28.6400, 77.3089`** (`28°38′24″N, 77°18′32″E`); broader locality bounds `28°37′–28°44′N, 77°16′–77°19′E` | **Needs field/operator survey** *(public zone-level coordinate only; exact gate coordinate must be surveyed before DB import)* | **Road-only / No direct onboard railhead** — moves via road to gateway ports or transshipment via `INTKD6` / ICD Loni | Listed on ICEGATE (Source A) & CWC (`cewacor.nic.in`); confirm active EXIM custody & gate address before import | Source A (`icegate.gov.in`), `cewacor.nic.in`, `cwcimpexpark.com`, `ebrc.in`, `geocords.com` | `2026-12-27` |
| **`INDEL4`** | **Delhi Air Cargo Complex** (IGI Airport, New Delhi) | **DIAL** (terminals operated by Celebi Delhi Cargo Terminal Management & DCSC / express facilities) | **`null, null`** | Airport ref `28.5562, 77.1000` (`VIDP`/`DEL`); Cargo Terminal / DCSC complex approx. **`28.5561, 77.1044`** (`28°33′22″N, 77°06′16″E`) | **Needs field/operator survey** *(multiple cargo terminals exist at IGI per `newdelhiairport.in/cargo/`; never substitute generic airport center for a specific terminal gate)* | **Air cargo hub (No direct freight rail siding)** — road-fed airfreight gateway | Listed in ICEGATE Annexure C (Source B) & DIAL Cargo (`newdelhiairport.in/cargo/`); confirm exact terminal operator polygon (Celebi vs DCSC vs courier) | Source B (`icegate.gov.in`), `https://www.newdelhiairport.in/cargo/`, `wikipedia.org`, `wikimapia.org` | `2026-12-27` |
| **`INMUN1`** | Mundra Port (Mundra, Gujarat) | **Adani Ports & SEZ Ltd (APSEZ)** | `22.730000, 69.705000` | Approx. `22.74–22.75, 69.70–69.71` (`22°44′–22°45′N, 69°42′–69°47′E`; UN/LOCODE `INMUN`). Existing DB point is within ~1–2 km; `src/rail.json` anchor dist = `1.19 km`. | **Needs field/operator survey** *(port spans multiple container/bulk/liquid terminals; exact rail terminal anchor needed)* | **Verified rail-linked** — APSEZ private 64-km doubled rail line linking port to Indian Railways at Adipur; double-stack capable | Listed on ICEGATE (Source A), Adani Q1 FY26 PDF, GMB (`gmbports.org`); schedules/tariffs unverified | Source A (`icegate.gov.in`), `adaniports.com`, `gmbports.org`, `wikipedia.org`, `src/rail.json` | `2026-12-27` |
| **`INNSA1`** | Jawaharlal Nehru Port / JNPA (Navi Mumbai, Maharashtra) | **JNPA** (terminals: BMCT, GTI/APM, NSICT, NSIGT, NSFT) | `18.945278, 72.940000` | General port ref `18.950, 72.950` (`18°57′N, 72°57′E`); terminal focal point `~18.9453, 72.9400` (`18°56′43″N, 72°56′24″E`; UN/LOCODE `INNSA`). | **Needs field/operator survey** *(multiple independent terminal operators; confirm specific rail yard anchor)* | **Verified rail-linked (WDFC southern endpoint)** — on-site rail sidings serving all major container terminals; double-stack capable | Listed in Source B, JNPA rail access page, PIB WDFC release; train-level schedules/tariffs unverified | Source B (`icegate.gov.in`), `jnport.gov.in` / `jnpa.in`, `pib.gov.in`, `wikipedia.org` | `2026-12-27` |

---

### 2.2 Candidate Expansion Hubs from `DATA_SOURCES.md` (8 Major Indian Hubs)

| Customs Code | Facility Name | Operator (Public Info) | Public Reference Lat, Lon | Coordinate Verification Status | Railway Connectivity Status | Operational Verification Status | Authoritative Sources | Last Verified |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **`INDER6`** | **ICD Dadri** (Village Pali, Greater Noida, UP) | **CONCOR** (MMLP / Area-I North; note Dadri customs area also hosts other separately coded facilities) | `28.5542, 77.5584` *(approx. terminal area)* | **Needs field/operator survey** *(public area verified; Dadri hosts multiple operators — match exact operator gate/siding)* | **Verified rail-linked (EDFC–WDFC junction)** — multiple rail handling lines; double-stack container trains to JNPA, Mundra, Pipavav, Kandla | Customs code verified (Source A, `un.org`); CONCOR MMLP active; confirm exact terminal siding coordinates | Source A (`icegate.gov.in`), `concorindia.co.in`, `pib.gov.in`, `un.org`, `sezexplorer.org` | `2026-12-27` |
| **`INGHR6`** | **ICD Garhi Harsaru** (Gurugram, Haryana) | **Gateway Rail Freight Ltd** (adjacent to Garhi Harsaru Junction `GHH`) | `28.4496, 76.9326` *(approx. depot area)* | **Needs field/operator survey** *(verify exact siding vs `GHH` station node — note `src/rail.json` lists `GHH` at `28.4383, 76.9307`)* | **Verified rail-linked** — private freight terminal / ICD linked via Garhi Harsaru Junction (`GHH`) on Delhi–Rewari line | Customs code verified (Source A); confirm operator-authorized terminal boundary & current rake services | Source A (`icegate.gov.in`), `ebrc.in`, `shipsgo.com`, `wikipedia.org` | `2026-12-27` |
| **`INIXY1`** | **Deendayal Port (Kandla)** (Kutch, Gujarat) | **Deendayal Port Authority** (major port) | `23.01°–23.033° N, 70.216°–70.22° E` (`23°01′N, 70°13′E`) | **Needs field/operator survey** *(broad customs area reference; Kandla has distinct cargo/container/oil berths)* | **Verified rail-linked** — connected to Western Railway (Indian Railways) via Gandhidham marshalling hub; internal yards/sidings | Customs code verified (Source A; UN/LOCODE `INIXY`); major port per Source C | Source A (`icegate.gov.in`), Source C (`shipmin.gov.in`), `wikipedia.org`, `shipsgo.com`, `marinelink.com` | `2026-12-27` |
| **`INPAV1`** | **Pipavav Port (GPPL)** (Rajula, Amreli, Gujarat) | **APM Terminals Pipavav / GPPL** | `20.90°–20.92° N, 71.50°–71.51° E` (`20°54′N, 71°30′E`) | **Needs field/operator survey** *(broad port reference; confirm exact on-dock rail siding `PPSP` coordinates)* | **Verified rail-linked** — 269 km PRCL broad-gauge line to Surendranagar, DFC-interfaced, on-dock double-stack sidings (IR station code `PPSP` / `08424130`) | Customs code verified (Source A; UN/LOCODE `INPAV`); active major private container port | Source A (`icegate.gov.in`), `apmterminals.com`, `gmbports.org`, `wikipedia.org` | `2026-12-27` |
| **`INHZA1`** | **Hazira Port** (Surat, Gujarat) | **Adani Hazira Port** | `21.10, 72.65` (`21°06′N, 72°37′E`) | **Needs field/operator survey** *(general peninsula port reference; confirm terminal siding point)* | **Rail-linked (~25 km from Delhi–Mumbai mainline)** — internal rail sidings serving bulk & container traffic | Customs code verified (Source A; UN/LOCODE `INHZA`); active private deep-water port | Source A (`icegate.gov.in`), `gmbports.org`, `adaniports.com`, `wikipedia.org` | `2026-12-27` |
| **`INMAA1`** | **Chennai Port** (Chennai, Tamil Nadu) | **Chennai Port Authority** (container terminals: DP World, PSA) | `13.083, 80.283` (`13°05′N, 80°17′E`; marine extents `13.08°–13.22°N, 80.27°–80.32°E`) | **Needs field/operator survey** *(port-center UN/LOCODE ref; confirm specific terminal rail yard)* | **Verified rail-linked** — broad-gauge 1,676 mm electrified 25 kV AC on-dock sidings connected to Southern Railway | Customs code verified (Source B; UN/LOCODE `INMAA`); major port per Source C | Source B (`icegate.gov.in`), Source C (`shipmin.gov.in`), `ebrc.in`, `shipsgo.com`, `navo24.com` | `2026-12-27` |
| **`INENR1`** | **Kamarajar Port (Ennore)** (Chennai, Tamil Nadu) | **Kamarajar Port Ltd** (Athipattu Pudunagar) | `13.2516, 80.3268` (`13°15′06″N, 80°19′37″E`) | **Needs field/operator survey** *(general port reference; verify container/bulk siding anchor)* | **Verified rail-linked** — connected via Attipattu & Attipattu Pudunagar (Southern Railway Chennai–Gudur section); Holding Yards I & II with electronic interlocking | Customs code verified (Source A; UN/LOCODE `INENR`); active port north of Chennai | Source A (`icegate.gov.in`), `kamarajarport.in`, `wikipedia.org`, `latitude.to` | `2026-12-27` |
| **`INVTZ1`** | **Visakhapatnam Port** (Visakhapatnam, Andhra Pradesh) | **Visakhapatnam Port Authority** | `17.6983–17.700° N, 83.2786° E` (`17°41′54″N, 83°16′43″E`) | **Needs field/operator survey** *(broad harbor ref; verify exact container terminal siding)* | **Verified rail-linked** — >200 km internal rail track, 30+ sidings, ~60% rail coefficient, East Coast Railway (Waltair Division) | Customs code verified (Source A; UN/LOCODE `INVTZ`); major port per Source C | Source A (`icegate.gov.in`), `shipping.gov.in`, `erail.in`, `wikipedia.org` | `2026-12-27` |
| **`INCOK1`** | **Cochin Port / Vallarpadam ICTT** (Kochi, Kerala) | **Cochin Port Authority** (ICTT Vallarpadam) | ICTT Vallarpadam `9.98167, 76.25250` (`09°58′54″N, 76°15′09″E`); general port `9°58′N, 76°14′E` | **Needs field/operator survey** *(verify exact DP World Vallarpadam rail yard gate vs port island center)* | **Verified rail-linked** — 8.86 km dedicated freight rail link Vallarpadam–Edappally (includes 4.62 km Vallarpadam Rail Bridge, longest in India) | Customs code verified (Source A; UN/LOCODE `INCOK`); active major transshipment port | Source A (`icegate.gov.in`), `wikipedia.org`, `railway-technology.com`, `ebrc.in` | `2026-12-27` |

*(Note: 9 expansion hubs shown above — all 8 requested plus Kamarajar `INENR1` as a natural Chennai-corridor companion from `DATA_SOURCES.md`.)*

---

## 3. Data Coverage Gaps Still Blocking Full Verification

1. **No surveyed terminal gate or rail siding coordinates** for any of the 5 existing or 9 expansion hubs (`V001__reviewed_network.sql` requires `source_url LIKE 'https://%'`, `reviewed_by`, and `reviewed_at` per record).
2. **No verified freight route geometry, schedules, or rates:** Neither `INTKD6 → INMUN1` nor `INTKD6 → INNSA1` has `distance_km`, `estimated_hours`, `estimated_cost_inr`, or official DFCCIL/Indian Railways/CONCOR corridor alignments stored in PostgreSQL.
3. **Mode mismatch risk if adding `INPPG6` or `INDEL4` to rail routes:** `INPPG6` (CWC ICD Patparganj) has no direct railhead; `INDEL4` (IGI Air Cargo) is air-only. Adding them to `routes` must use `ROAD` / `AIR` modes respectively, not `RAIL`.
4. **Haldia Dock Complex** customs code remains unresolved in `DATA_SOURCES.md` (marked `Pending`).
5. **Rebuilding `src/rail.json` after adding rail-linked hubs:** As documented in `scripts/README.md`, once new rail-linked hubs/routes are approved in PostgreSQL, export `GET /api/routes` and re-run `node scripts/rail.mjs <overpass.json> <routes.json>`, verify anchor offsets, and preserve © OpenStreetMap contributors (ODbL 1.0) attribution.

---

## 4. Safe, Non-Destructive SQL Import Template (DO NOT AUTO-EXECUTE)

> **WARNING:** Every `INSERT` / `UPDATE` below is **commented out** intentionally. Do **NOT** execute against the live `routemindai` database until a data owner has:
> 1. Surveyed or obtained operator-authorized gate / rail siding coordinates (replacing area-level placeholders),
> 2. Confirmed current active operational status, legal name, and transport modes,
> 3. Applied `V001__reviewed_network.sql` (if storing coordinate provenance in `public.port_coordinate_sources`), and
> 4. Taken a `pg_dump` backup.

```sql
-- =====================================================================
-- RouteMindAI Safe, Non-Destructive Hub & Coordinate Review Template
-- Date: 2026-12-27
-- Target DB: routemindai (schema: public)
-- Status: COMMENTED OUT — REVIEW BEFORE UNCOMMENTING / EXECUTING
-- =====================================================================

-- Step 0: Read-only audit of current live state (safe to run anytime)
-- SELECT port_id, port_code, port_name, port_type, city, state, latitude, longitude
-- FROM public.ports
-- ORDER BY port_id;
--
-- SELECT route_id, source_port_id, destination_port_id, transport_mode,
--        distance_km, estimated_hours, estimated_cost_inr, is_active
-- FROM public.routes
-- ORDER BY route_id;

-- Step 1: Back up existing database externally before any write:
-- pg_dump -U routemind_user -d routemindai -F c -f routemindai_backup_20261227.dump

-- Step 2: Populate missing coordinates for INPPG6 & INDEL4 ONLY after field/operator survey.
-- Notice WHERE latitude IS NULL AND longitude IS NULL prevents overwriting existing values!
-- BEGIN;
--
-- -- Example placeholder — REPLACE WITH SURVEYED GATE COORDINATES before running:
-- UPDATE public.ports
-- SET latitude  = NULL, -- public area ref only: 28.6400 (Patparganj/Gazipur, CWC road-linked ICD)
--     longitude = NULL  -- public area ref only: 77.3089
-- WHERE port_code = 'INPPG6' AND latitude IS NULL AND longitude IS NULL;
--
-- UPDATE public.ports
-- SET latitude  = NULL, -- public area ref only: 28.5561 (IGI DCSC/Cargo Complex — confirm exact terminal)
--     longitude = NULL  -- public area ref only: 77.1044
-- WHERE port_code = 'INDEL4' AND latitude IS NULL AND longitude IS NULL;
--
-- -- If V001__reviewed_network.sql IS applied, record provenance ONLY for verified points:
-- -- INSERT INTO public.port_coordinate_sources (port_id, latitude, longitude, source_url, reviewed_at, reviewed_by)
-- -- SELECT p.port_id, p.latitude, p.longitude,
-- --        'https://REPLACE-WITH-AUTHORITATIVE-SURVEY-URL',
-- --        now(),
-- --        'REPLACE-WITH-REVIEWER-NAME'
-- -- FROM public.ports p
-- -- WHERE p.port_code = 'INPPG6' AND p.latitude IS NOT NULL AND p.longitude IS NOT NULL
-- -- ON CONFLICT (port_id) DO NOTHING;
--
-- ROLLBACK; -- Change to COMMIT only after verifying affected row count = expected.

-- Step 3: Additive insert pattern for approved expansion hubs (ON CONFLICT safe; no deletes)
-- Note: Verify unique constraint on public.ports(port_code) exists before relying on ON CONFLICT.
-- BEGIN;
--
-- -- INSERT INTO public.ports (port_name, port_code, port_type, city, state, country, latitude, longitude)
-- -- VALUES
-- --   ('ICD Dadri (CONCOR MMLP)',       'INDER6', 'DRY_PORT', 'Dadri',         'Uttar Pradesh',  'India', NULL, NULL), -- pub ref ~28.5542, 77.5584
-- --   ('ICD Garhi Harsaru',             'INGHR6', 'DRY_PORT', 'Gurugram',      'Haryana',        'India', NULL, NULL), -- pub ref ~28.4496, 76.9326
-- --   ('Deendayal Port (Kandla)',       'INIXY1', 'SEAPORT',  'Kandla',        'Gujarat',        'India', NULL, NULL), -- pub ref ~23.0167, 70.2167
-- --   ('Pipavav Port (GPPL)',           'INPAV1', 'SEAPORT',  'Rajula',        'Gujarat',        'India', NULL, NULL), -- pub ref ~20.9000, 71.5000
-- --   ('Adani Hazira Port',             'INHZA1', 'SEAPORT',  'Surat',         'Gujarat',        'India', NULL, NULL), -- pub ref ~21.1000, 72.6500
-- --   ('Chennai Port',                  'INMAA1', 'SEAPORT',  'Chennai',       'Tamil Nadu',     'India', NULL, NULL), -- pub ref ~13.0830, 80.2830
-- --   ('Kamarajar Port (Ennore)',       'INENR1', 'SEAPORT',  'Chennai',       'Tamil Nadu',     'India', NULL, NULL), -- pub ref ~13.2516, 80.3268
-- --   ('Visakhapatnam Port',            'INVTZ1', 'SEAPORT',  'Visakhapatnam', 'Andhra Pradesh', 'India', NULL, NULL), -- pub ref ~17.6983, 83.2786
-- --   ('Cochin Port (Vallarpadam)',     'INCOK1', 'SEAPORT',  'Kochi',         'Kerala',         'India', NULL, NULL)  -- pub ref ~9.9817, 76.2525
-- -- ON CONFLICT (port_code) DO NOTHING;
--
-- ROLLBACK; -- Change to COMMIT only after review and substituting surveyed coordinates.
```
