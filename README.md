# RouteMindAI · Logistics workspace

**AI-Powered Multi-Agent Supply Chain Risk Navigator**

[Railway and Vercel demo deployment](DEPLOYMENT.md)

[React workspace](https://github.com/VineetVortex/routemindai-frontend) · [Java service](https://github.com/VineetVortex/routemindai-backend) · [HTTP contract](https://github.com/VineetVortex/routemindai-frontend/blob/main/API_DOCUMENTATION.md)

A delayed shipment can change which route is feasible and how much stock a warehouse can promise. RouteMindAI brings the transport network, shipment events and inventory movements into one local workspace. Dispatchers can compare alternatives, simulate disruptions and review risks before making a decision.

```mermaid
flowchart LR
    UI[React 19 + Leaflet] --> Proxy[Vite /api]
    Proxy --> Java[Tomcat 10.1 + Jakarta Servlets]
    Java -->|JDBC| DB[(PostgreSQL)]
    Java -->|Java HTTP Client| AI[OpenRouter]
    UI --> Worker[Route planning worker]
    Worker --> Geo[Local rail graph and GeoJSON]
```

## Run both projects

Install Git, a JDK supporting release 21, Maven 3.9+, PostgreSQL 19 and Node.js 26 with npm. Use two sibling checkouts.

```sh
git clone https://github.com/VineetVortex/routemindai-backend.git
git clone https://github.com/VineetVortex/routemindai-frontend.git
cd routemindai-backend
mvn test
mvn clean package
```

1. Follow [database and account setup](https://github.com/VineetVortex/routemindai-frontend/blob/main/DATABASE_SETUP.md). On a fresh database apply V000, optional V001 and V002 through V005 once in order. V000 supplies empty network tables. Use the [synthetic EX26 guide](https://github.com/VineetVortex/routemindai-frontend/blob/main/scripts/EX26-DEMO.md) on an isolated demonstration installation for sample records.
2. Set `DB_PASSWORD` in Tomcat's process environment and optionally `OPENROUTER_API_KEY` for AI. Keep both out of Vite. Copy `target/routemindai-backend.war` into Tomcat 10.1's webapps directory and start Tomcat on port 8080. Alternatively publish the Maven WAR project from Eclipse with context root `routemindai-backend`.
3. Check [health](http://localhost:8080/routemindai-backend/api/health). From the frontend checkout run the following commands.

```sh
npm ci
npm run lint
npm test
npm run build
npm run dev
```

Open [localhost:5173](http://localhost:5173). The default Axios base is `/api`. Vite proxies it to Tomcat and rewrites cookie paths. Leave `VITE_API_BASE_URL` unset for this setup. A static build needs its own API proxy and SPA fallback.

## Demonstration

- Provision an administrator before first use and sign in. The UI blocks account-free LOCAL mode. The workspace opens demo data automatically. Check the dashboard and compare shipment status with available and reserved stock by warehouse.
- Open the network map, filter services and compare routes in the planner. Play or pause a simulated journey. Movement is illustrative, **not live GPS**. Synthetic inactive services may be hidden by active-only filters.
- Review analytics, rankings and reports. In the Intelligence Center, inspect the context before asking Copilot a question. Only send data approved for external processing.

## API and storage

Paths below are relative to `/api`. Jakarta Servlet 6 handlers use Gson for JSON and JDBC for database access.

| Method | Path | Purpose |
|---|---|---|
| GET | /health, /ports, /routes, /network | Health, network lists and optional reviewed geometry |
| GET, POST, DELETE | /session | Read identity, sign in or sign out |
| GET, POST | /shipments | List or create shipments |
| GET, PUT | /shipments/{id} | Inspect or update a shipment |
| GET, POST | /shipments/{id}/events | Read or append status events |
| GET, POST, PUT | /inventory | Read, create or update stock |
| GET | /ai/models | Discover free model IDs |
| POST | /ai/analyze | Analyze a brief using mode, data and optional model |

Shipments store plan snapshots and versioned events. V004 adds stock reservations, movement history and demo flags. V005 adds accounts and customer assignment. With accounts enabled, use the session cookie and CSRF header for writes. Sessions expire after 30 idle minutes. Keep the app and proxy on loopback.

## Intelligence workflow

The model registry caches nonempty discovery results for ten minutes and accepts individual IDs ending in `:free` plus the free-only router `openrouter/free`. Quick and Copilot prefer the router when available unless you choose another model. The server automatically tries unused free text models on rate limits (429), missing model endpoints (404), timeouts, empty answers and temporary provider failures. Up to three fallback calls are shared across the entire analysis. These calls can send the same brief to other providers. Only submit approved data. Authentication, permission and recognized account quota failures stop retries for that agent. Multi-Agent and Deep use individual models. Quick, Multi-Agent and Deep request up to 1, 5 and 14 agents respectively, subject to availability. Roles cover route planning, inventory, delivery performance and supply chain risk. Java schedules work with CompletableFuture and a shared semaphore limits simultaneous agent calls to three. Partial responses retain successful analyses. Model discovery does not establish that inference will succeed.

## Verification and limits

Node tests exercise routing, simulation, operations and AI response handling. Maven compiles the Java checks and packages the WAR. The standalone Java checks require separate execution in a disposable environment. Review scripts before running them because some write demo records. Never use a working database as a test fixture.

This is a local demonstration. Route estimates depend on input quality and AI recommendations require review. Future work includes automated servlet integration tests, deployment hardening and additional independently reviewed freight geometry.

## Freight planning and railway GIS

Open [Mundra](http://localhost:5173/map?route=1), [JNPT](http://localhost:5173/map?route=2), the [route planner](http://localhost:5173/route-planner) or [comparison](http://localhost:5173/compare). Read [the defence guide](ALGORITHM_EXPLANATION.md) for the algorithm walkthrough.

```mermaid
flowchart LR
  UI[React and Leaflet] --> A[Axios]
  A --> V[Vite development proxy]
  V --> T[Tomcat and Jakarta Servlets]
  T --> J[JDBC]
  J --> P[(PostgreSQL)]
  P --> J --> T
  T --> G[Gson responses] --> C[React context]
  O[OpenStreetMap via Overpass] --> I[Offline rail importer]
  I --> F[GeoJSON snapshot]
  F --> C
  C --> UI
  C --> W[Planning Web Worker]
  W --> S[Dijkstra or A star]
  I --> S
  S --> R[Path and metrics]
  R --> UI
```

### Data and licensing

The rail data in `src/rail.json`, `public/graph.json`, `public/tracks.geojson` and `public/freight.geojson` is derived from **© OpenStreetMap contributors**, available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). See [OSM copyright](https://www.openstreetmap.org/copyright). These derivative databases are distributed under ODbL 1.0. Keep this notice, visible attribution and access to the derivative data with redistributions. The snapshot timestamp is 2026-12-27 09:31:09 UTC. The local background is separate public-domain Natural Earth data. OpenRailwayMap tiles were omitted because the [service conditions](https://wiki.openstreetmap.org/wiki/OpenRailwayMap/API) include public-access requirements. For bigger offline imports consider [Geofabrik India](https://download.geofabrik.de/asia/india.html).

The one-time [Overpass](https://dev.overpass-api.de/overpass-doc/en/preface/commons.html) query covered a regional bounding box. Its boundaries include some neighbouring areas. The main/branch overlay and the freight-tagged overlay are for context. No track is inferred by connecting overlay lines. Only selected local overlays are fetched, with browser caching. The app never queries Overpass on page load.

```text
[out:json][timeout:170];(way[railway=rail](18.75,69.4,28.77,78.35);node[railway~"^(station|junction|halt|yard|freight_terminal)$"](18.75,69.4,28.77,78.35););out body;>;out skel qt;
```

To regenerate, save a successful response as a UTF-8 JSON file outside the web root. Save the current Java routes response alongside it. Run `node scripts/rail.mjs path/to/overpass.json path/to/routes.json` from the outer frontend and inspect the generated files before building. A new snapshot replaces generated features. Check for missing corridors and changed identifiers. The importer requires the raw node references. A geographic crossing alone creates no adjacency. It excludes explicitly incompatible gauges, disused and certain restricted ways, respects explicit one-way tags and retains links with unknown gauge. It does not model switch movement, signalling, operating restrictions or every type of access tag.

The preprocessor chooses the closest retained node within 3 km for each terminal. This is a proximity assumption. Both reviewed API pairs produced a continuous path between track nodes. The frontend requires matching endpoint codes, mode and coordinates. Paths are computed and carry no operator verification. The source feature lists OSM way IDs, anchor IDs, gaps, a timestamp and nearby named nodes. The station search covers landmarks within 250 m of sampled vertices, including adjacent lines. Stop schedules and interchange rights cannot be inferred from proximity.

| Destination from ICD Tughlakabad | Computed track km | Origin gap km | Destination gap km |
| --- | ---: | ---: | ---: |
| Mundra | 1123.16 | 0.27 | 1.19 |
| Jawaharlal Nehru Port | 1417.65 | 0.27 | 0.48 |

### Evidence and coordinate review

- [JNPA rail access](https://www.jnport.gov.in/page/rail-access/SmdDc3FGTHJJeWlhVVF6MFEzcDBlZz09) identifies Jasai and describes a northern connection through Tughlaqabad. [Adani Ports](https://www.adaniports.com/-/media/Project/Ports/Investor/Investor-Downloads/Operational-Highlights/Q1-FY26.pdf#page=17) documents the Mundra–Adipur connection. These support connectivity without establishing a specific authorized train path.
- The [Ministry of Railways](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287642&lang=2&reg=48) describes the western freight corridor between Dadri and JNPT. The freight overlay uses mapped freight tags or corridor names. It is not an official DFCCIL alignment.
- INPPG6 remains pending. [ICEGATE](https://www.icegate.gov.in/sites/default/files/2022-12/ICEGATE%202.0%20live%20locations%20%281%29.pdf#page=8) identifies the Gazipur area. INDEL4 also remains pending. [Delhi Airport](https://www.newdelhiairport.in/cargo/) describes multiple cargo terminals. Neither source establishes the precise operational point to assign. Do not substitute a locality or airport centroid. Reviewed locations should include a source and review date.

### Calculation rules

`src/utils/distance.js` uses mean Earth radius 6371.0088 km and sums Haversine distances along each GeoJSON line separately. Reviewed multi-line geometry must connect in order. Preserve full precision until display. The distance source distinguishes verified or reported database mileage, reviewed geometry, computed railway length, straight-line Haversine and unavailable. Reported distances take priority. Missing track paths fall back to labelled schematic links when coordinates exist. Terminal gaps are excluded from computed mileage and estimates.

`src/utils/estimate.js` accepts a user simulation. Enter either kilometres × tonnes × ₹ per tonne-km or container count × ₹ per container. Add base, handling, loading/unloading and other charges once per leg. Enter the applicable rate for the chosen cargo and container type. The application supplies no official tariff or category multiplier. The same inputs apply to each eligible leg. Time is kilometres divided by positive operational km/h plus handling, stoppage, loading, unloading and interchange hours per leg. Departure uses Indian local time (+05:30), arrival uses Asia/Kolkata. Blank required fields block a simulation. Missing API estimates remain unavailable.

`src/algorithms/search.js` implements priority-queue Dijkstra and A* with a lower bound derived from eligible edge weights per straight-line kilometre. A zero bound is safe when coordinates are missing. `planner.js` excludes inactive links, wrong modes and unknown required costs. Balanced scoring uses the share of each nonnegative preference times the edge metric divided by its network maximum, summed over all legs. Zero maxima use divisor one. The worker uses Yen on the service graph and spatial exclusion searches on the track graph. It displays up to three candidates. The current two services have different destinations. Comparison shows them on request and withholds cross-gateway savings. Session history keeps the eight latest successful searches in memory and clears on reload.
