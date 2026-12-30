> Historical project notes. For current deployment, verification and API behavior see [README](README.md), [test report](FINAL_TEST_REPORT.md) and [API contract](API_DOCUMENTATION.md). Earlier status and endpoint observations may differ.

# Classroom Demonstration Guide

Start PostgreSQL and the Java module in Tomcat (optional — if the API is unreachable, `/demo` automatically uses the dated offline snapshot and the bundled local `graph.json` track network).

From `.`, run:

```powershell
npm.cmd run dev
```

Open `http://localhost:5173/demo`. Use **Next step** / **Previous step** between screens and follow the 12-step progress bar at the top. Choose **Fullscreen** for a projector presentation. **Restart demonstration** and **Exit demonstration** are always available.

## 12-Step Walkthrough

1. **Review mapped hubs** — Show the mapped hub records and note that independent terminal verification is pending. Optionally click **Use fictional 20 t preset** to load the classroom assumptions.
2. **Select origin** — Choose **ICD Tughlakabad** (`INTKD6`).
3. **Select destination** — Choose **Mundra Port** (`INMUN1`).
4. **Set weight in tonnes** — Set **20 tonnes**.
5. **Edit fictional assumptions** — Review the fictional assumptions: ₹2/t-km, 40 km/h, 6 h terminal handling, and ₹5,000 extra charge. Set departure in IST and keep the remaining charges/waits at zero. Choose **A\*** or **Dijkstra**.
6. **Compute railway route** — Click **Compute baseline**. Expect **1,123.16 km** for this OSM snapshot.
7. **Replay recorded search** — Click **Replay A\*** (or **Replay Dijkstra**) to animate every 150th settled node and incoming edge in pink.
8. **Inspect track geometry** — Review the map legend: amber is the best route, cyan/violet are alternative candidates, purple marks the origin, and blue marks the destination. Note visited/total nodes and explored/total directed edges.
9. **Review cost and arrival** — Explain **₹49,926.36** total cost and **34.08 hours** total duration (arrival depends on departure in IST).
10. **Select disruption** — Choose any of the 6 disruption types:
    - **Segment closure** (default sample starts at OSM node `12749995446`, producing a clear detour).
    - **Junction disruption** (labels include nearby station names when matched).
    - **Terminal closure** (blocks the destination terminal to demonstrate a no-path outcome).
    - **Port congestion** / **Additional waiting** (adds waiting hours uniformly across all paths).
    - **Cost increase** (adds ₹ uniformly across all paths).
11. **Recalculate alternatives** — Click **Start Simulation**. An inline loading indicator appears while the graph worker runs. Compare:
    - **Grey dashed line**: original baseline route.
    - **Red line / marker**: affected segment, junction, or terminal.
    - **Green solid line**: alternative / recalculated route (for uniform penalties, the dashed grey track remains visible beneath the green line because the same route stays optimal).
    - For the default segment closure (`12749995446 ↔ 12749995151`), expect **1,187.66 km** (+64.50 km, +1.61 h, +₹2,579.95).
    - For **Terminal closure**, the UI displays `"No feasible alternative route is available for this disruption."` and still enables **Next step** to produce a full no-path report.
    - If an error occurs, both **Retry** and **Reset Simulation** appear inline while keeping your baseline intact.
    - Click **View Alternative** / **Compare Impact** to toggle the recalculated route alone, or **Reset Simulation** to return cleanly to the baseline.
12. **Comparison report** — Review the full **RouteMindAI** disruption impact report (source/destination codes, cargo details, baseline summary, full cost/time/geometry/algorithm comparison table, recommendation, actual scenario assumptions used, data quality statement, and IST timestamp). All 4 actions are visible without scrolling horizontally at 1366×768:
    - **Export CSV** — downloads the simulation comparison report CSV.
    - **Print / Save PDF** — opens the browser print dialog styled for clean PDF output.
    - **Restart demonstration** — resets back to Step 1.
    - **Return to dashboard** — exits back to `/`.

## Additional Checks

- For full multi-criteria comparisons, open **Route Planner**, select the same service, click **Apply fictional 20 t preset**, then **Find Optimal Route** and **Compare results**. Try **Dijkstra** with identical inputs to verify matching optimal costs.
- To include database shipments in Step 11/12 affected-shipment checks, connect on **Shipments** before navigating to **Risk Intelligence** / `/demo`. A full page reload clears the session flag; the local demo shipment store always remains available.
- Offline fallback: if the local API is unreachable, `/demo` labels **Offline API snapshot · 27 Dec 2026 (local graph active)** and uses `demo-ports.json`, `demo-routes.json`, and `public/graph.json`.
