> Historical project notes. For current deployment, verification and API behavior see [README](README.md), [test report](FINAL_TEST_REPORT.md) and [API contract](API_DOCUMENTATION.md). Earlier status and endpoint observations may differ.

# RouteMindAI — Backend Integration & Environment Status

**Audit Date:** `2026-12-27`  
**Frontend Root:** `.`
**Backend Root:** `C:\Development\RouteMindAI-Workspace\routemindai-backend`  
**Database Safety:** Live PostgreSQL database was **not** modified. No backend Java/SQL files were altered during this audit.

---

## 1. Implementation Status Table (Feature-by-Feature Truth Matrix)

| Feature / Page | Exact Backing Store | API Endpoint(s) | Persists Across Browser Reload? | Key Remaining Gaps |
| --- | --- | --- | --- | --- |
| **System Health** (`Settings.jsx`, `Dashboard.jsx`) | PostgreSQL (`SELECT current_database()`) via Java Servlet | `GET /api/health` (`HealthServlet.java`) | Live DB query on every refresh | Missing `Cache-Control: no-store`. Uses hardcoded JDBC URL/user in `DBConnection.java` with no connection pool. |
| **Ports / Hubs** (`Ports.jsx`, `Dashboard.jsx`, `HubReview.jsx`) | **PostgreSQL** (`public.ports`) via Java Servlet; offline snapshot `src/demo-ports.json` used only in `Exercise.jsx` Presentation mode (`demo=true`) | `GET /api/ports` (`PortServlet.java`) | Yes (read-only from DB) | No `POST`/`PUT`/`DELETE` API. `INPPG6` & `INDEL4` have `null` coordinates. Does not join `port_coordinate_sources`. 21-hub list in `HubReview.jsx` is static JSX research data only. |
| **Routes** (`Routes.jsx`, `Dashboard.jsx`) | **PostgreSQL** (`public.routes`) via Java Servlet + client-side enrichment from static bundled **OSM** `src/rail.json` (`utils/geometry.js`) | `GET /api/routes` (`RouteServlet.java`) | Yes (read-only from DB) | No `POST`/`PUT`/`DELETE` API. All distances, durations, and costs are `null` in DB. Does not join `route_geometry`, so `geometryVerified` is always `false`. |
| **Reviewed GIS Geometry** *(unwired)* | **Optional PostgreSQL** (`public.route_geometry`, `public.port_coordinate_sources`) — `V001__reviewed_network.sql` not applied in observed deployment | `GET /api/network` (`NetworkServlet.java`) | N/A (unused) | Frontend (`src/services/api.js`, `AppProvider.jsx`) **never calls `/api/network`**. Returns `503` if `V001` is missing. |
| **Shipments** (`DemoPage.jsx`, `ShipmentDesk.jsx`) | **Dual, strictly separate stores:** (1) Default table = **Browser `localStorage`** (`routemind.demo.shipments` via `demoStorage.js`); (2) Optional `ShipmentDesk` ("Connect" panel) = **PostgreSQL** (`public.shipments`, `public.shipment_events`) via Java Servlet | Local: none. DB: `GET/POST /api/shipments`, `GET /api/shipments/{id}`, `PUT /api/shipments/{id}`, `GET/POST /api/shipments/{id}/events` (`ShipmentServlet.java`) | Local: same browser only. DB: **Yes**, once `V002__shipments.sql` is applied & servlet published | No auto-connect (`shipmentAccess` resets on reload). No sync/import between `localStorage` and DB. No `DELETE`, no container-level tracking, no auth, no CORS headers. |
| **Inventory** (`DemoPage.jsx`) | **Dual, strictly separate stores:** (1) Default = **Browser `localStorage`** (`routemind.demo.inventory`); (2) "Connect PostgreSQL" toggle = **PostgreSQL** (`public.inventory_items`) via Java Servlet | Local: none. DB: `GET/POST/PUT /api/inventory` (`InventoryServlet.java`) | Local: same browser only. DB: **Yes**, once `V003__inventory.sql` is applied & servlet published | Toggle resets to local mode on reload. No `DELETE`, no `GET /api/inventory/{id}`, no pagination, no auth, no CORS headers. |
| **Risk Intelligence** (`RiskIntelligence.jsx`, `Exercise.jsx`) | **In-memory React state** (`AppProvider.jsx` `scenario` / `impact`) + client-side `utils/riskEngine.js` + static bundled OSM graph (`public/graph.json`) in Web Worker | None | **No** (cleared on reload) | Manual user-entered scenarios only. No live weather/AIS/rail disruption feed, no ML/predictive model, no DB persistence of scenarios. |
| **AI Recommendations** (`Recommendations.jsx`) | **In-memory React state** (`scenario`, `history`, `impact`) + deterministic rule-based `src/services/recommendations.js` | None | **No** (cleared on reload) | Purely rule-based gateway filtering (not an AI/LLM agent). Comment notes a future Java endpoint can mirror its interface. |
| **Analytics** (`Analytics.jsx`) | **Derived client-side** from `GET /api/ports`, `GET /api/routes`, and in-memory `history[0]` planning scenario | Indirectly `GET /api/ports` & `GET /api/routes` | Network charts: yes (derived from DB). Scenario banner: **No** | No historical shipment/KPI time-series endpoints. No SQL aggregation API. |
| **Route Planner & Compare** (`Planner.jsx`, `Compare.jsx`) | **In-memory React state** (`history`, max 8 entries) + client-side Web Worker (`algorithms/worker.js`, Dijkstra/A*) over static bundled **OSM** `public/graph.json` (~12.9 MB uncompressed) & `src/rail.json` | Indirectly `GET /api/ports` & `GET /api/routes` | **No** (search history cleared on reload) | No server-side routing API, no saved plans in DB, no live schedules/freight rights/commercial tariffs. |
| **User Preferences** (`Settings.jsx`) | **Browser `localStorage`** (`routemind.preferences`) | None | Same browser only | Display profile name is local only; no authentication or RBAC. |

---

## 2. Java Backend & SQL Migration Code Review

All 8 Java files (`DBConnection.java`, `HealthServlet.java`, `NetworkServlet.java`, `PortServlet.java`, `RouteServlet.java`, `ShipmentServlet.java`, `InventoryServlet.java`, `DatabaseTest.java`) and all 3 migrations (`V001`, `V002`, `V003`) were inspected line-by-line.

### Contract Alignment With Frontend

| Servlet | Frontend Caller | Contract Match | Notes |
| --- | --- | --- | --- |
| `HealthServlet` (`GET /api/health`) | `api.js` (`readResource('health')`) | **Exact match** | Returns `application`, `backend`, `database`, `databaseName`, `status`. |
| `PortServlet` (`GET /api/ports`) | `api.js` (`readResource('ports')`) | **Exact match** | Returns `serializeNulls()` array matching `api.js` validation. |
| `RouteServlet` (`GET /api/routes`) | `api.js` (`readResource('routes')`) | **Match (missing GIS)** | Matches `api.js`, then enriched client-side with `src/rail.json`. Missing `geometry*` fields. |
| `NetworkServlet` (`GET /api/network`) | *None* | **Unused by frontend** | Ready for optional `V001` reviewed GIS records. |
| `ShipmentServlet` (`/api/shipments/*`) | `ShipmentDesk.jsx` | **Exact match** | `POST /shipments` sends `{routeId, cargo, tonnes, departure: "...+05:30", hours}`; `PUT /shipments/{id}` sends `{status, note, version}`; `GET /shipments/{id}/events` reads history. `OffsetDateTime.parse` accepts `YYYY-MM-DDTHH:mm+05:30` (seconds optional). |
| `InventoryServlet` (`/api/inventory`) | `DemoPage.jsx` (`database`) | **Exact match** | `POST` creates when `item.version == null`; `PUT` sends full edited object with `id` and `version`. `price` regex `[0-9]{1,12}([.][0-9]{1,2})?` matches `numeric(14,2)`. |

### Findings & Subtle Bugs Identified (No Unverified Edits Made)

No fatal compilation or happy-path contract bug was found; Maven had already compiled all 7 main classes and `DatabaseTest` into `target/classes` and `target/test-classes`. The following genuine hardening/logic issues were found:

1. **`ShipmentServlet.java` — `GET /api/shipments/{nonexistentId}/events` returns `200 []` instead of `404`** (lines 65–74). Single-record reads (`GET /api/shipments/{id}`) properly return `404`, while `/events` skips the existence check.
2. **`ShipmentServlet.java` & `InventoryServlet.java` — Silent exception swallowing (no `log(...)` call):** Unlike `HealthServlet`, `NetworkServlet`, `PortServlet`, and `RouteServlet`, neither write servlet logs caught `SQLException`/`Exception` before returning `503`. This hides root causes (`42P01` missing migration vs bad `DB_PASSWORD` vs connection failure).
3. **`ShipmentServlet.java` — `setObject(1, null)` without `Types.BIGINT` in `LIST` query** (lines 18–20, 67–68). Works on PostgreSQL JDBC `42.7.8` in direct tests, but `if (id == null) p.setNull(1, Types.BIGINT);` is strictly safer across JDBC drivers and poolers.
4. **`ShipmentServlet.java` — Missing status transition validation** (lines 84, 30–34). Only `Delivered` and `Cancelled` are blocked from updates; any active shipment can transition backwards (e.g., `In transit → Planned`).
5. **`ShipmentServlet.java` & `InventoryServlet.java` — `field()` accepts JSON booleans/numbers for string fields** (`v.isJsonPrimitive()` instead of checking `v.getAsJsonPrimitive().isString()`). Negative `version` values also fall through to `409` instead of `400`.
6. **`ShipmentServlet.java` — `Long.valueOf(path.split("/")[1])` overflow returns `400` instead of `404`** for IDs exceeding `Long.MAX_VALUE`.
7. **`ShipmentServlet.java` — `c.rollback()` inside `catch`** (line 116) can mask the original exception if the connection already dropped; prefer `try { c.rollback(); } catch (SQLException rb) { e.addSuppressed(rb); }`.
8. **`InventoryServlet.java` — Write responses omit `version`** (line 62). Returns `{"id": "<uuid>"}` only, forcing `DemoPage.jsx` to call `GET /api/inventory` immediately after save.
9. **All 6 servlets — No CORS headers or `OPTIONS` preflight handler:** Dev works strictly because `vite.config.js` proxies `/api` to `http://localhost:8080/routemindai-backend/api`. Direct cross-origin browser calls will be blocked by CORS.
10. **Schema constraints (`V002__shipments.sql` & `V003__inventory.sql`):**
    - `V002`: `shipment_events.status` lacks the same `CHECK` enum constraint as `shipments.status`; `shipment_events.note` lacks `CHECK (length(trim(note)) > 0)`; `shipment_events.shipment_id` is nullable in DDL (made `NOT NULL` implicitly by `PRIMARY KEY`).
    - `V003`: `product`, `sku`, and `warehouse` lack `CHECK (length(trim(...)) > 0)` (enforced only in `InventoryServlet.java`).
    - Both rely on `gen_random_uuid()`, which is built-in on PostgreSQL 13+ (this machine has PostgreSQL 19.0).
11. **`DatabaseTest.java` is a `main()` smoke runner, not a JUnit test:** Confirmed directly in `target/surefire-reports/com.routemindai.test.DatabaseTest.txt`:
    > `Tests run: 0, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.016 s -- in com.routemindai.test.DatabaseTest`
12. **`DBConnection.java` uses hardcoded URL/user & no connection pooling:** Reads `DB_PASSWORD` from env only; opens a fresh TCP connection via `DriverManager.getConnection()` per HTTP request.
13. **`ShipmentDesk.jsx` minor UI quirk (read-only note):** Status `<select>` uses `defaultValue={r.status}` without `key={r.version}`, so the dropdown may retain a stale selection after refresh.

> **Why no Java files were modified:** In this sandboxed environment, `javac` cannot read `C:\Development\RouteMindAI-Workspace\...` directly to compile-check edits (`Access is denied` on external workspace path from shell). All 8 Java files are already compiled in `target/classes` and `target/test-classes` with working contracts. Apply the hardening fixes above only when running `mvn test` / `mvn package` directly in a local shell or Eclipse.

---

## 3. Local Toolchain & Environment Audit

| Tool | In `PATH`? | Detected Path(s) | Version / Notes |
| --- | --- | --- | --- |
| **Java (`java` / `javac`)** | Yes (`C:\Program Files\Common Files\Oracle\Java\javapath\`) | `C:\Program Files\Java\jdk-25.0.5.1\bin\javac.exe` <br> `C:\Program Files\Java\jdk-27.0.1.1\bin\javac.exe` | **`javac 25.0.5.1`** and **`javac 27.0.1.1`** verified. (`pom.xml` targets `<maven.compiler.release>21</maven.compiler.release>`.) |
| **Maven (`mvn`)** | **No** (`NOT IN PATH`) | Not found in `C:\Program Files`, `C:\Development`, or root `C:\`. Eclipse JEE (`%USERPROFILE%\Downloads\eclipse-jee-2026-12-R-win32-x86_64`) bundles m2e internally, and `%USERPROFILE%\.m2\repository` is already populated. | Could not run `mvn test` / `mvn compile` from shell due to missing standalone `mvn` in `PATH` and sandbox access limits on `eclipse-jee-*`. |
| **Tomcat** | No | `%USERPROFILE%\Downloads\apache-tomcat-10.1.63-windows-x64` <br> `%USERPROFILE%\Downloads\Tomcat` <br> Server config: `C:\Development\RouteMindAI-Workspace\Servers\Tomcat v10.1 Server at localhost-config` | **Apache Tomcat 10.1.63** present (matches Jakarta Servlet API `6.0.0` in `pom.xml`). Sandbox returned `Access is denied` when listing inside `Downloads\apache-tomcat-*`. |
| **PostgreSQL (`psql`)** | **No** (`NOT IN PATH`) | `C:\Program Files\PostgreSQL\19\bin\psql.exe` (also `pg_ctl.exe`, `pg_isready.exe`) | **`psql (PostgreSQL) 19.0`** verified. Windows service status could not be queried from sandbox (`Cannot open Service Control Manager`). |
| **Local Maven Repository (`.m2`)** | N/A | `%USERPROFILE%\.m2\repository` | Contains required JARs matching `pom.xml`: <br>• `jakarta.servlet-api-6.0.0.jar` <br>• `gson-2.13.2.jar` <br>• `postgresql-42.7.8.jar` (plus `42.7.14`) |

### Backend Build Artifacts Observed (`target/`)

- `target/classes/com/routemindai/config/DBConnection.class`
- `target/classes/com/routemindai/servlet/HealthServlet.class`
- `target/classes/com/routemindai/servlet/InventoryServlet.class`
- `target/classes/com/routemindai/servlet/NetworkServlet.class`
- `target/classes/com/routemindai/servlet/PortServlet.class`
- `target/classes/com/routemindai/servlet/RouteServlet.class`
- `target/classes/com/routemindai/servlet/ShipmentServlet.class`
- `target/classes/db/migration/V001__reviewed_network.sql`, `V002__shipments.sql`, `V003__inventory.sql`
- `target/test-classes/com/routemindai/test/DatabaseTest.class`
- `target/surefire-reports/com.routemindai.test.DatabaseTest.txt` (`Tests run: 0, Failures: 0, Errors: 0, Skipped: 0`)

---

## 4. Safe Migration & Deployment Checklist (Manual Execution)

1. **Back up PostgreSQL first:**
   ```powershell
   & "C:\Program Files\PostgreSQL\19\bin\pg_dump.exe" -U routemind_user -d routemindai -F c -f routemindai_backup_20261227.dump
   ```
2. **Apply additive migrations manually in pgAdmin Query Tool or `psql` (reviewed first):**
   - `V002__shipments.sql` — creates `public.shipments` and `public.shipment_events` (`IF NOT EXISTS`).
   - `V003__inventory.sql` — creates `public.inventory_items` and unique index `inventory_location_sku` (`IF NOT EXISTS`).
   - `V001__reviewed_network.sql` — **optional**; creates `public.route_geometry` and `public.port_coordinate_sources` (only needed once independently reviewed freight geometry / surveyed coordinates exist).
3. **Rebuild & publish in Eclipse JEE (or install standalone Maven and add to `PATH`):**
   - Ensure `DB_PASSWORD` is configured in the Tomcat 10.1 launch environment (never in frontend code).
   - Eclipse: Right-click `routemindai-backend` → **Maven → Update Project** → **Publish** to `Tomcat v10.1 Server at localhost` → **Restart**.
   - Standalone Maven (once installed):
     ```powershell
     cd C:\Development\RouteMindAI-Workspace\routemindai-backend
     mvn test
     mvn package
     ```
4. **Verify endpoints after restart:**
   - `GET http://localhost:8080/routemindai-backend/api/health` → `200`, `database: "CONNECTED"`, `status: "HEALTHY"`
   - `GET http://localhost:8080/routemindai-backend/api/shipments` → `200`, `[]` (or existing records)
   - `GET http://localhost:8080/routemindai-backend/api/inventory` → `200`, `[]` (or existing records)
   - `GET http://localhost:8080/routemindai-backend/api/network` → `200` if `V001` applied, else `503 {"error":"GIS migration required"}`
5. **Connect in the UI:**
   - Open **Shipments** → click **Connect** inside the *PostgreSQL shipments* panel.
   - Open **Inventory** → click **Connect PostgreSQL**.
   - Note: Browser `localStorage` records remain completely separate unless manually re-entered.
