# How routing works

## Two graphs

Originally scripts/rail.mjs ran A* at import time. It produced 1123.1588979657918 km by summing Haversine lengths between 4,783 consecutive track vertices from OSM node 1835825041 to 7105222312. Browser search then treated the whole service as one edge.

The importer now also exports public/graph.json. Nodes hold OSM ID, longitude and latitude. Links are ordered pairs of array indices. A shared OSM node allows graph connectivity. A geometric crossing by itself creates no connection. Direction follows imported oneway tags. The importer excludes explicit incompatible gauge, disused, no access, no freight, tourist and passenger-only tags as implemented in scripts/rail.mjs. Missing tags leave uncertainty. The graph has 196,967 nodes and 403,252 directed edges. Switch movements, operating rules and permissions require operator validation.

The worker first checks known active hub connections. For a selected direct RAIL_NETWORK service it loads the regional graph and runs the chosen algorithm between the matching anchors. Multi-service journeys continue to use the hub graph. Gaps between a terminal and its nearest retained vertex are straight-line diagnostics. They do not enter route cost, travel time or track length.

## Optimization

Dijkstra removes the smallest tentative distance from a binary heap. Relaxation replaces a longer known path with a shorter one. A* adds a lower bound on remaining distance. Great-circle distance is admissible by the triangle inequality for sums of track great-circle lengths. The service graph scales distance by the smallest weight per straight-line kilometre, falling back to zero if necessary. Auto chooses A*. Both searches skip stale heap entries.

A search with duplicate heap entries costs O((V + E) log E) time and O(V + E) storage. Indexing costs O(V + E). The recorded milliseconds measure one track search including reconstruction, excluding download, indexing, other candidates and rendering. Replay samples every 150th settled node and its actual incoming edge. Edges examined include unsuccessful relaxations.

Yen's algorithm finds up to three loopless hub paths. It fixes successive prefixes, blocks previously accepted continuations and prevents returns to earlier prefix vertices. It selects the lowest cost remaining candidate. Up to K times V spur searches may be needed, plus candidate sorting. On the large track graph up to seven extra searches avoid a 15 km area at different fractions of the best path's vertex list. Each accepted candidate must have at least 10% new 0.1 degree grid cells relative to every retained path. These are diverse feasible candidates, without a global second-shortest guarantee.

## Scores and simulation

For a fixed service the uniform user assumptions make travel time and tonne-based cost nondecreasing in track length. A flat container price may tie. Distance search is therefore sufficient within that service. The planner scores the resulting paths by the chosen metric. Balanced scoring sums each normalized metric multiplied by its share of the entered weights. Each denominator is the largest eligible value for that metric, with a divisor of one for an all-zero column. Missing required values disqualify an edge.

Freight equals tonnes × km × rate or containers × flat price. Add base, terminal handling, loading, unloading and other charges once per service leg. Travel hours equal km divided by speed. Add handling, waiting, loading, unloading and interchange hours. Add the result to departure in Asia/Kolkata. At 20 t, ₹2/t-km, 40 km/h, six hours handling and ₹5,000 extras, Mundra gives ₹49,926.36 and 34.08 hours. These are fictional inputs.

## Disruptions

A temporary pair of node IDs closes a segment both ways. A single ID removes a branching node. Terminal closure makes that destination infeasible. Waiting or extra charges change the affected service profile. Each run uses a worker and leaves the original graph unchanged. Other services sharing a selected location are flagged for review. Only the selected service is recalculated. Route IDs link open shipments to possible impacts. Rule-based recommendations compare available outcomes and retain missing-data warnings.
