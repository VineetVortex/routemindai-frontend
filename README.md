# RouteMindAI

[Start the guided demo](http://localhost:5173/demo) · [Workflow](DEMO_GUIDE.md) · [Implementation and evidence](IMPLEMENTATION_STATUS.md) · [Data verification report](DATA_VERIFICATION_REPORT.md) · [Backend integration status](BACKEND_INTEGRATION_STATUS.md) · [Database setup](DATABASE_SETUP.md) · [API](API_DOCUMENTATION.md) · [Data review](DATA_SOURCES.md) · [Algorithms](ALGORITHM_EXPLANATION.md) · [Viva](PROJECT_VIVA.md) · [Limitations](KNOWN_LIMITATIONS.md)

**Related backend repository:** https://github.com/VineetVortex/routemindai-backend

RouteMindAI is an Advanced Java project for exploring Indian logistics infrastructure, inspecting transport connections and testing the effects of a disruption. The React client reads the existing Tomcat REST services. The browser never opens a PostgreSQL connection.

## Run locally

Use the **outer** project directory. The similarly named child folder is a separate starter project and is outside the application.

1. Use a Node.js version supported by the installed Vite package, such as Node 22.12+ or Node 26, with npm.
2. Start PostgreSQL and the existing Java project on Tomcat 10.1. The expected context path is `/routemindai-backend` on port 8080.
3. For a fresh checkout, install the locked dependencies with `npm ci`. Skip installation if dependencies are already installed.
4. Start Vite from PowerShell.

```powershell
Set-Location 'C:\Users\vinee\routemindai-frontend'
npm run dev
```

Open [RouteMindAI locally](http://localhost:5173/). If PowerShell blocks the npm script shim, use `npm.cmd run dev`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server with the Java proxy |
| `npm ls --depth=0` | Inspect installed direct dependencies |
| `npm run build` | Generate the production bundle in `dist/` |
| `npm run preview` | Inspect the built application locally |
| `npm run lint` | Run the configured Oxlint checks |
| `npm run test` | Run the Node test suite (`23/23` tests across `network`, `planning`, `rail`, and `step11`) |

## Stack and structure

The client uses React 19, JSX, JavaScript modules, Vite, Tailwind CSS v4, React Router, Axios, Leaflet, React Leaflet, Lucide, Recharts and locally served Inter. The separate backend targets Java 21, Jakarta Servlet 6, Tomcat 10.1, Maven, JDBC, Gson and PostgreSQL.

```text
src/
  main.jsx                  React entry point, providers, fonts and CSS
  App.jsx                   Browser routes and lazy pages
  index.css                 Theme tokens, layout, map styling and breakpoints
  components/
    common/                 Tables, dialogs, status, detail views and error boundary
    layout/                 Navigation, search, notifications and preferences
    map/                    Leaflet map, filters, markers, arrows and popups
    charts/                 Reusable distribution charts
  context/                  Shared API state, preferences and current scenario
  pages/                    Twelve views, with shared demo record management
  services/                 API client, local repositories and recommendations
  utils/                    Formatting, geography, CSV export and risk scoring
public/favicon.svg          Original route and navigation logo
tests/
  network.test.js           Formatting, mapping, distributions and risk rules
  planning.test.js          Distance, pricing, ETA, A*/Dijkstra and Yen tests
  rail.test.js              Regional rail graph, alternatives and closure checks
  step11.test.js            Step 11 simulation, ID normalization, outcome and Heap tests
vite.config.js              Proxy, React and Tailwind plugins, build chunks
DATA_VERIFICATION_REPORT.md Public hub coordinate review (incl. INPPG6 & INDEL4)
BACKEND_INTEGRATION_STATUS.md Module-by-module storage and servlet audit
PROJECT_VIVA_GUIDE.md       Demonstration notes and questions
```

## Data flow

React requests JSON from the same origin during development. Vite forwards the request to the Tomcat context and changes the upstream host header. The servlet handles the request, Java uses JDBC to query the `routemindai` database on PostgreSQL port 5432, and Gson encodes the result. Database connection settings stay with Java.

| Browser GET | Tomcat GET | Data |
| --- | --- | --- |
| [Health](http://localhost:5173/api/health) | `http://localhost:8080/routemindai-backend/api/health` | Backend, database and overall health |
| [Ports](http://localhost:5173/api/ports) | `http://localhost:8080/routemindai-backend/api/ports` | Port IDs, official codes, types, cities, states and coordinates |
| [Routes](http://localhost:5173/api/routes) | `http://localhost:8080/routemindai-backend/api/routes` | Joined source and destination details, mode, estimates and active flag |

`AppProvider` requests the three resources in parallel once at startup and on refresh or retry. A replacement request cancels the previous batch. Each resource has independent loading, error and response state. The Axios timeout is ten seconds. Successful responses can remain visible while refreshing. Failed resources show an explicit error and no invented data. The last complete refresh updates only after all three requests succeed. Click the connectivity indicator for individual results.

### Configuration

The default API prefix is `/api`. A production host can forward this prefix to the servlet context. Alternatively, set a public build-time prefix in `.env.production.local`, including the API path, and rebuild.

```dotenv
VITE_API_BASE_URL=https://your-host.example/routemindai-backend/api
```

Keep credentials and private tokens out of all `VITE_*` values. For a different API origin, configure the server to allow the frontend origin through CORS. Serve the SPA at the site root and return `index.html` for application paths on reload. Exclude API and static asset paths from that fallback. The Vite development proxy is separate from the production web server.

## What to demonstrate

- **Overview and Network Map** show counts computed from current records, operational status, location gaps and a geographic network. Use Layers to filter by hub type, mode, active flag or visibility. Click a marker, a direction arrow or a line. Use search, fit, reset, fullscreen and zoom. Leaflet renders local Natural Earth land, rivers and English or Latin-script city names. No tile key or external tile request is needed.
- **Ports and Routes** support search, filters, sorting, details and CSV export. Ports also have cards. Select at least two visible routes to compare them. A route is active when its stored flag is true. Verify actual service with the operator. Null costs and times display as “Not estimated” and null distances as “Not available”.
- **Analytics** calculates seven current distributions. Each route contributes to each distinct endpoint’s connectivity, including inactive links. Export contains the available chart data. There is no historical feed.
- **Shipments and Inventory** retain their local demos. After publishing the new servlets and applying V002 and V003, use Connect on Shipments or Connect PostgreSQL on Inventory for separate persistent data. Add, inspect, edit, filter and delete records. Shipment choices use matching active route records. The low-stock rule is stock less than or equal to the reorder level. Local entries are specific to this browser and origin. Avoid sensitive data. Clearing browser storage removes the demos.
- **Risk Intelligence and AI Recommendations** share the last submitted scenario in memory. Reload or reset clears it. The rules inspect stored routes and the user’s assumptions. Rail disruption and planner simulations report scenario-based differences. There is no live forecast or booking service.
- **Settings** changes the theme, sidebar and local profile. Vineet Kumar is a configurable demo name. No sign-in occurs. Use Ctrl+K or Cmd+K to search pages, ports and routes.

Map coordinates must be finite numbers within geographic ranges. A missing pair stays visible as “Location pending”. Solid computed paths use the local OpenStreetMap extract described below. Dotted gaps and schematic links are approximations. Arrows show direction. No GPS data is used. The map works from local application assets.

### Simulation assumptions

Severity is an integer from 1 to 5. Delay and additional cost are non-negative. An omitted cost contributes zero to this hypothetical score.

```text
score = round(12 × severity + min(delayHours / 2, 25) + min(extraINR / 10000, 15))
```

Scores 0–24 are low, 25–49 moderate, 50–74 high and 75–100 critical. The weights are illustrative and identical across categories. Port impact includes all incoming and outgoing records. Route impact includes the selected route only. The engine excludes affected links and searches for active routes from the original source to a different gateway. A new gateway requires independent confirmation of onward transport and total cost.

### Next backend steps

Keep browser demonstration records separate. Authenticate the Java write endpoints before wider deployment. Integrate future agent results at `services/recommendations.js`. Candidate services cover weather, congestion, route optimization, cost, inventory, risk and orchestration. Operator-verified geometry, operational availability, historical data, authentication and live tracking still require backend support.

## Recent updates (December 2026)

- **Step 11 Guided Presentation & Disruption Lab:** Explicit `idle` / `validating` / `running` / `success` / `no_path` / `error` state machine in `Exercise.jsx`, string/numeric node ID normalization in `rail.js` & `outcome.js`, safe `loadAffected()` geometry traversal, `runToken` cancellation guard, inline loading/error/no-path banners with **Retry** & **Reset Simulation**, and complete Step 12 comparison / no-path report (`ImpactReport.jsx`) with CSV export and print-ready PDF styles.
- **Disruption Map Visualization (`RailView.jsx`):** Grey dashed original route (haloed when overlapping), red affected segment/junction, green solid recalculated route, purple source, blue destination, color-swatch legend, and `visited / totalNodes` & `explored / totalEdges` metrics in both baseline and impact views.
- **Offline English India Map (`English.jsx`, `region.js`, `map.css`, `Layers.jsx`):** DataMeet Indian state boundaries and landmass focus tint, point-in-polygon city filtering (71 Indian cities retained, neighboring-country clutter suppressed), italicized sea labels, scale-dependent labels with smart collision avoidance, cached `L.canvas` rail & freight overlays at zoom ≥ 8.5, live light/dark theme restyling, and route emphasis/dimming.
- **Unified Route Calculations:** Matching scenario details (cargo weight, algorithm, cost, duration, IST arrival, assumptions breakdown, and simulation badge) carry cleanly from Route Planner / Demo into **View on Map**, **Compare**, **Recommendations**, and **Analytics** without leaking simulated values onto unrelated routes.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| Services unavailable or HTTP 500 | Open the Tomcat health URL directly, then the proxy URL. Confirm port 8080, servlet context and the Java database connection. Retry in the app. |
| HTML or unexpected JSON | Check the API prefix, browser Network tab and server rewrites. A fallback to the SPA can return HTML with status 200. |
| Missing pin or line | Inspect latitude and longitude in the JSON and clear map filters. Do not substitute guessed coordinates. |
| Empty map background | Check that src/india.json is included in the deployed build and that the map container has visible dimensions. |
| Lost demo records | Check the browser profile, origin, storage permissions and private browsing settings. |
| Port 5173 already in use | Reuse the running outer dev server or check the URL Vite printed. |
| Oxlint reports a native binding error | Read the inner exception. Windows Application Control can block the unsigned native module even when installed. Use an approved development environment for that check. |
| Browser refresh returns 404 | Configure the production host to serve the SPA fallback for client routes. |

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

### Java and PostgreSQL

Open `C:\Users\vinee\Downloads\Adavance JAVA Project\RouteMindAI-Workspace\routemindai-backend` (repo: https://github.com/VineetVortex/routemindai-backend) as an existing Maven WAR in Eclipse. Use Java release 21 and Tomcat 10.1 with the existing context. Configure the password environment variable read by DBConnection in the server launch settings. Start the existing PostgreSQL service and use the existing routemindai database. For a fresh environment restore the project owner’s schema and data first. The incremental migration does not initialize the base tables. From the backend root run `mvn test` and publish through Eclipse when approved. The existing DatabaseTest is a standalone main method. Maven can compile it while discovering zero test methods.

The base schema checked through read-only JDBC metadata uses public.ports (port_id, port_name, port_code, port_type, city, state, country, latitude, longitude) and public.routes (route_id, source_port_id, destination_port_id, transport_mode, distance_km, estimated_hours, estimated_cost_inr, is_active). Verify actual column types and constraints in pgAdmin before migration.

Backend file `src/main/resources/db/migration/V001__reviewed_network.sql` is an optional one-time standard PostgreSQL transaction. It adds route_geometry keyed by route ID with GeoJSON, optional stop information, endpoints, mode and provenance, and port_coordinate_sources keyed by port ID with coordinate snapshots and provenance. Review it against the live keys before running it via pgAdmin. It has not been applied. No PostGIS dependency, automatic migration or seed data is included.

The new NetworkServlet source provides GET /api/network after publication. The intended JSON object has geometry and locations arrays. The former includes routeId, endpoint codes, transportMode, geometry, geometrySource, geometryVerified, updatedAt and optional stops. The latter includes portId, portCode, latitude, longitude, coordinateSource and updatedAt. Database errors return HTTP 503. The installed Tomcat currently returns 404 for this new path. Startup uses the three deployed endpoints. Shipment and inventory endpoints are requested separately on user action. Before enabling reviewed geometry, publish the servlet, verify the migrated response and merge matching reviewed fields in the Java routes and ports responses or frontend service. Never import computed OSM data as verified freight geometry. No new endpoints are needed for local calculations.
