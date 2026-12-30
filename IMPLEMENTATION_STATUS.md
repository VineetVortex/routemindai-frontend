> Historical project notes. For current deployment, verification and API behavior see [README](README.md), [test report](FINAL_TEST_REPORT.md) and [API contract](API_DOCUMENTATION.md). Earlier status and endpoint observations may differ.

# RouteMindAI — Implementation Status (28 December 2026)

Active roots:
- **Frontend:** `.` (GitHub: https://github.com/VineetVortex/routemindai-frontend)
- **Backend:** `../routemindai-backend` (GitHub: https://github.com/VineetVortex/routemindai-backend)
- **External backend `.gitignore`:** `%USERPROFILE%\routemindai-backend-gitignore-v1\.gitignore` (wired via `core.excludesFile`)

Note: Changes from this integration pass are **not** automatically pushed to GitHub.

## Module Status Table

| Phase / Feature | Status | Backing Store / Architecture | Notes |
|---|---|---|---|
| Health, Ports & Routes API | **Complete** | PostgreSQL 19 + Jakarta Servlets (`HealthServlet`, `PortServlet`, `RouteServlet`) | Live verified (`5` ports, `2` active rail routes, `database: CONNECTED`). |
| Database Migrations (`V002`–`V005`) | **Applied & Verified** | PostgreSQL 19 | `V001` (reviewed geometry tables) intentionally unapplied until surveyed alignments exist. |
| Shipment Management (`/shipments`) | **Complete** | PostgreSQL (`ShipmentServlet` + `V002` + `V004`) | UUID + `RMAI-` / `DEMO-` refs, validated lifecycle transitions, `version` optimistic locking, `request_id` idempotency, edit planned details, event history, CSV/print reports, `?demo=true` isolation. Fixed `40P01` lock-upgrade deadlock on concurrent reservations. |
| Route Planner → Create Shipment | **Complete** | `Planner.jsx` → `ShipmentDesk.jsx` | Prefills endpoints, route, algorithm, cargo/container details, distance, cost, duration, departure, ETA, and full `plan` JSON snapshot (preserving simulation provenance). |
| Inventory & Atomic Stock Ledger (`/inventory`) | **Complete** | PostgreSQL (`InventoryServlet` + `V003` + `V004` triggers) | Separate `stock` (available) & `reserved` quantities, `t`/`units`, low-stock threshold, `stock_movements` history, atomic `FOR UPDATE` reservation/dispatch/delivery/cancel triggers preventing negative stock and double credits. |
| Browser Demo Fallback (`/local/*`) | **Complete (Separate)** | Browser `localStorage` (`DemoPage.jsx`) | Kept strictly separate from PostgreSQL operational and `?demo=true` records. |
| Tracking Simulation (`/track/:shipmentId`) | **Complete** | React Leaflet + `playback.js` + `Track.jsx` | Animated marker following accumulated great-circle polyline distance (not straight-line). Controls: Start/Pause/Resume/Restart, `1x`/`10x`/`100x`/Presentation (60 s). Permanent `Simulation · No GPS` badge. Fixed string/numeric ID normalization in `intersects()` and junction-only red highlight. |
| Shipment-Aware Risk Intelligence & Rerouting | **Complete** | `Track.jsx`, `Exercise.jsx`, `worker.js`, `rail.js`, `outcome.js` | Supports all 6 disruption types; identifies affected active shipments; computes detour from next graph node when in transit; explicit user confirmation required to approve rerouting (version-checked + event logged). |
| Rule-Based Recommendation Engine | **Complete** | `services/rank.js` + `components/common/Ranking.jsx` | Supports Cheapest, Fastest, Shortest distance, Lowest risk (junction exposure), and Balanced (normalized criteria, default `40/30/20/10`, strict weight sum = 100 and missing-metric rejection). No fabricated ML confidence scores. |
| Database-Driven Analytics & Dashboard | **Complete** | `Dashboard.jsx` + `Analytics.jsx` + `components/charts/Operations.jsx` | Live PostgreSQL metrics & Recharts (status, daily IST trend, cargo, warehouse stock, charges breakdown, route usage, delivery vs ETA, latest disruption impact) with Today / 7d / 30d / Custom IST date filters. Simulations kept separate from DB counts. |
| Notification Bell | **Complete** | `DashboardLayout.jsx` + `context/operations.js` | Driven by real shipment events, low-stock items, and session simulation alerts. Unread count, mark read, mark all read (persisted per viewer in `localStorage` `ops.read.v2`), deep links, no fake unread counts. |
| Reports (CSV & Print/PDF) | **Complete** | `components/common/Reports.jsx` + `utils/exportCSV.js` + `ImpactReport.jsx` | Formula-injection-safe CSV (prefixes leading `=`, `+`, `@`, `-` with `'`), IST timestamps, INR formatting, `RouteMindAI` branding, report ID, provenance & limitations. Covers Shipment, Cost, Route comparison, Disruption impact, Inventory, and Analytics summary. |
| Auth & Roles (`V005` + `AccessFilter`) | **Implemented (Local Mode)** | `AccessFilter.java`, `SessionServlet.java`, `Accounts.java` | PBKDF2-HMAC-SHA256 (600,000 iterations, random 16-byte salt), `HttpSession`, CSRF token header, loopback check, role matrix (`ADMIN`, `LOGISTICS_MANAGER`, `WAREHOUSE_MANAGER`, `CUSTOMER` SQL ownership predicate). Stays in `LOCAL` mode until first account is provisioned via `Accounts` CLI so classroom demo runs without login friction. |
| Guided 12-Step Presentation (`/demo`) | **Complete** | `Exercise.jsx`, `RailView.jsx`, `ImpactReport.jsx` | Explicit `idle`/`validating`/`running`/`success`/`no_path`/`error` state machine, Retry + Reset Simulation, offline fallback snapshot, regression scenario verified (`1123.16 km` → `1187.66 km`, `₹49,926.36` → `₹52,506.31`). |
| Real Data Coverage | **Documented (Unchanged)** | `DATA_VERIFICATION_REPORT.md` | `INTKD6`, `INMUN1`, `INNSA1` mapped; `INPPG6` (CWC, road-only) & `INDEL4` (DIAL) remain unmapped pending gate/siding survey. Computed OSM geometry remains labeled unverified. |
| Preflight & Demo Seed | **Complete** | `scripts/preflight.ps1`, `scripts/operations-api.mjs` | 10/10 preflight checks passing; idempotent `?demo=true` seed & QA check scripts verified (no hardcoded passwords). |

## Fixes Applied in This Pass

1. **`ShipmentServlet.java` — Fixed intermittent PostgreSQL `40P01` lock-upgrade deadlock:**
   - Concurrent `POST /api/shipments` requests referencing the same `item_id` previously acquired FK `FOR KEY SHARE` during `INSERT` and then upgraded to `FOR UPDATE` inside trigger `move_cargo()`, causing PostgreSQL deadlock (`40P01` → unmapped `503`).
   - Fix: acquire `SELECT 1 FROM public.inventory_items WHERE id=? FOR UPDATE` **before** `INSERT INTO public.shipments`, and map SQLStates `40P01`/`40001` → `409 Conflict`.
   - Compiled with `javac --release 21` and deployed to Eclipse WTP Tomcat `WEB-INF/classes`. Verified with `operations-api.mjs check` + 10/10 concurrent stress rounds (0 failures).
2. **`src/algorithms/playback.js` — Node ID normalization:**
   - Normalized node IDs to strings in `intersects(nodes, closed)` so JSON-serialized/mixed string & numeric IDs cannot miss affected segments or junctions.
   - Added regression assertions in `tests/operations.test.js`.
3. **`src/pages/Track.jsx` — Junction highlight rendering:**
   - Sliced red highlight polyline using `result.closed.length` so junction disruptions (`kind === 1`) highlight only the junction marker rather than drawing a red adjacent segment.

## Known Remaining Limits (Honest Scope)

- `V001` reviewed geometry tables are not applied; dashboard `Verified geometry` remains `0` intentionally until operator-verified alignments are surveyed.
- `INPPG6` and `INDEL4` remain `null` pending exact facility gate/siding survey.
- `AccessFilter` runs in `LOCAL` mode (loopback-only) until an initial admin is created via `Accounts` CLI; HTTPS, cookie flags, login throttling, and CORS are needed before any public deployment.
- Live Playwright browser E2E (`scripts/operations-check.cjs`, `scripts/demo-regression.cjs`) was **not** executed in this session because `playwright-core` is not installed locally (and no extra dependencies were added).
- `mvn` is not on `PATH`; Java compilation was verified directly with `javac --release 21` against the local `.m2` JARs.
