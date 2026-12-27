# RouteMindAI iteration two · 27 December 2026

## What changed

The active root is C:\Users\vinee\routemindai-frontend. The nested starter was left alone. Java sources are in C:\Development\RouteMindAI-Workspace\routemindai-backend. The audit reproduced five hubs, three mapped points, two active rail links, no verified delivery geometry, missing route prices and durations, and a healthy database. The original map used labelled raster tiles, planning searched service records, and shipment storage was browser-only.

### Frontend source and generated data

| Area | Files written or regenerated |
|---|---|
| Routing and application state | src/App.jsx, src/context/AppProvider.jsx, src/services/api.js, src/components/layout/DashboardLayout.jsx |
| Mapping | src/components/map/English.jsx, region.js, LogisticsMap.jsx, RailView.jsx, Layers.jsx, src/components/common/NetworkDetails.jsx, src/planning.css |
| Data | scripts/basemap.py, scripts/rail.mjs, src/india.json, src/rail.json, src/demo-ports.json, src/demo-routes.json, public/graph.json, public/tracks.geojson, public/freight.geojson |
| Planning | src/algorithms/search.js, planner.js, rail.js, worker.js, src/utils/estimate.js, src/pages/Planner.jsx, src/pages/Compare.jsx |
| Operations | src/pages/Ports.jsx, src/components/common/HubReview.jsx, src/pages/DemoPage.jsx, ShipmentDesk.jsx, Exercise.jsx, RiskIntelligence.jsx, Recommendations.jsx |
| Tests | tests/planning.test.js, tests/rail.test.js |
| Documentation | README.md, DATABASE_SETUP.md, API_DOCUMENTATION.md, DATA_SOURCES.md, ALGORITHM_EXPLANATION.md, DEMO_GUIDE.md, PROJECT_VIVA.md, KNOWN_LIMITATIONS.md, IMPLEMENTATION_STATUS.md, docs/screenshots/*.png |

### Java project

- src/main/java/com/routemindai/servlet/ShipmentServlet.java
- src/main/java/com/routemindai/servlet/InventoryServlet.java
- src/main/resources/db/migration/V002__shipments.sql
- src/main/resources/db/migration/V003__inventory.sql

These are additive. No live schema or stored records were changed. See [database setup](DATABASE_SETUP.md) before using the persistent controls. V001 is separate. No new frontend package, Java library or paid provider is required at runtime.

## Validation record

| Check | Observed result |
|---|---|
| npm.cmd run lint | Passed without diagnostics |
| npm.cmd test | 17 passed, zero failed |
| npm.cmd run build | Passed. Main chunk about 697 kB, about 259 kB gzipped. Vite size warning |
| Maven test | BUILD SUCCESS with JDK 25 compiling the Java project. Surefire ran zero test methods. Maven emitted an Unsafe deprecation warning |
| Isolated database | Both SQL transactions ran twice on temporary PostgreSQL 19. The compiled servlets ran on loopback Tomcat 10.1 using a test-only DBConnection pointing to the temporary database |
| Shipment HTTP | Invalid cargo weight 400, unavailable route 409, create 201, delay 200, stale write 409, delivery 200, single record and three events 200. A browser retained the record after reload and reconnect |
| Inventory HTTP | Negative stock 400, create 201, duplicate 409, update 200, stale update 409 and persisted quantity read back. Browser loaded stored stock |
| Search | A* and Dijkstra agreed on baseline and selected detour. Mundra results were 1123.16, 1187.50 and 1187.66 km. Closing 12749995446 to 12749995151 yielded 1187.66 km. Terminal closure returned no path. Reset restored the baseline |
| Chrome production preview | All sidebar destinations loaded. Both route deep links, missing ID, popup, freight overlay, map fullscreen, sidebar, theme, planner, CSV, comparison, guided demo, replay, reset, terminal closure, wait penalty, simulated health outage, empty data and offline snapshot were exercised. Final test runs captured no application errors. Shipment and stock requests in these tests were routed to isolated Tomcats |
| Responsive layout | Checked endpoint labels against map and screen bounds at 1366×768, 1440×900, 1920×1080, 820×850 and 390×850 for both deep links. Verified the mobile resize fix in a separate run. Hub review search and CSV passed |
| Existing service | After stopping the isolated servers, localhost:5173/api/health still returned HEALTHY, UP and CONNECTED |

## Screenshots

[Dark map](docs/screenshots/newmap.png) · [Light map](docs/screenshots/dayMap.png) · [Mobile Mundra](docs/screenshots/mundraMobile.png) · [Mobile JNPT](docs/screenshots/railMobile.png) · [Planner](docs/screenshots/plan.png) · [Comparison](docs/screenshots/comparison.png) · [Presentation report](docs/screenshots/exercise.png)

See [demonstration workflow](DEMO_GUIDE.md), [source review](DATA_SOURCES.md) and [scope and untested areas](KNOWN_LIMITATIONS.md).
