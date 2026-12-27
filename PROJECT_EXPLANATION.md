# RouteMindAI project defence

## What does the system do?

A logistics manager can inspect freight links from a database, study a possible rail alignment, and compare the effects of different costs and travel speeds. Two separate questions matter. Does the operator have a route record between the terminals? Can we find a continuous path on the mapped rails? Neither answer guarantees a train is available today.

## How a request works

React lets a map, a route table and a planner share records. A user opens the dashboard. Axios requests JSON from the Java backend through Vite. Tomcat receives the request and runs the Jakarta servlet mapped to that address. A servlet is a Java class that handles HTTP requests. It uses JDBC, the standard Java database interface, to run a prepared SQL query on PostgreSQL. PostgreSQL keeps structured records and links route endpoints to ports by ID.

The routes query joins the ports table twice to get the origin and destination. Java reads the rows, Gson writes JSON, and React updates its context. A matching local railway feature adds geometry to the route in memory. Leaflet draws the geometry and port markers. The database stays unchanged. GeoJSON uses longitude first, while Leaflet takes latitude first.

## Two graphs

The rail preprocessing graph has OSM node IDs as vertices. Consecutive IDs on a rail way form edges. A line crossing a bridge can appear to cross another line on a flat map. Without a shared node there is no interchange. The importer computes paths from nearby track nodes. It records the gaps to the terminals separately. A nearby station can be a useful landmark even if the train never stops there.

The interactive graph has port codes as vertices and active records as directed links. Inactive links and links missing a required weight cannot win. One record from A to B does not imply service from B to A. The same shortest-path code runs in preprocessing and the planner. The browser uses a Web Worker for the planner so the interface stays responsive.

## How the algorithms work

Dijkstra starts at the source with a cost of zero. A binary heap gives the algorithm the cheapest pending entry. It checks each outgoing link and records improvements to the cost of reaching the next vertex. It remembers the previous edge so it can follow the chain backwards from the destination. An old heap entry with an outdated cost is skipped. Negative weights are excluded.

A* uses the cost paid so far plus a lower bound on the remaining cost. For each usable edge divide its weight by the straight-line distance between its endpoints. The smallest such ratio multiplied by the remaining straight-line distance cannot exceed the true remaining weight. This follows from the triangle inequality. If an edge lacks coordinates or the bound is uncertain, use zero. A* then behaves like Dijkstra. Auto selects A* with this fallback.

For V vertices and E edges, building adjacency costs O(V + E). A search takes O((V + E) log(E + 1)) time with a heap that may contain stale entries and O(V + E) space. The candidate search runs once, then repeats up to L times for L links in the best path, excluding a different best-path edge each time. Multiply the search bound by L + 1. Keeping candidate paths can additionally take O(LV) space. The list is limited to three distinct candidates. It does not guarantee an exhaustive top three. The one-time rail import also scans track nodes to find nearby anchors.

## What do the numbers mean?

The Haversine formula measures great-circle separation using a spherical Earth. Summing consecutive point distances approximates polyline length. A straight-line fallback is explicitly labelled. Do not quote it as track mileage. Cost uses either tonne-kilometres or container count, plus entered charges. Travel time is distance divided by positive speed plus entered waiting times. The calculations apply per leg. A blank estimate is unknown. An explicit zero is meaningful.

Distance, cost and hours use different units. For balanced ranking the program divides each metric by the largest eligible edge value for that metric, then adds the normalized terms in the proportions the user chooses. A lower score is better. The choice depends on the current network and preferences.

## What is intelligent here?

Graph search is a deterministic algorithm. It applies known rules to supplied weights. Machine learning would learn relationships from examples and require evaluation against independent data. This application has no trained prediction model. Disruption recommendations use explicit rules. A diversion to another port also needs an onward plan.

## Practical demonstration

1. Open the two map links in the README. Compare the computed alignment with the terminal gap values and the station landmarks.
2. Open the planner and choose one active link. Supply weight and run distance search. Show why one available link cannot prove a better option.
3. Enable the simulation controls. Enter a rate and a speed, then fill each charge and time component. Enter zero only if it is intentionally omitted. Inspect the breakdown, IST arrival and CSV.
4. Select the two recorded gateways in comparison. Their destinations differ, so savings are suppressed.
5. Run the automated tests to demonstrate multiple paths, missing metrics and disconnected graphs.

## Limitations

OSM topology may contain mapping errors, missing turnouts, incomplete restrictions or passenger-only lines. The two paths are geographic hypotheses. Rail permissions, train schedules, capacities, handling, last-mile access and official tariffs require reviewed sources. The existing shipment and inventory demos use browser storage. Recent route searches last for the current session. See README for the optional Java extension and remaining deployment work.
