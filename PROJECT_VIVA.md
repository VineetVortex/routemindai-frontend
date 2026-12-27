# RouteMindAI viva questions

**Why separate Java and React?** React controls user interaction and maps. Java validates requests and talks to PostgreSQL. Browser code receives JSON and never needs database credentials.

**Why use a transaction?** A shipment update and its event must succeed together. A rollback prevents an event history that disagrees with the record.

**How are simultaneous edits handled?** The update includes the version that the editor loaded. A second edit using the same version returns a conflict.

**How does A* differ from Dijkstra?** Dijkstra orders work by known cost. A* also uses a lower bound on the remaining cost. Setting that bound to zero gives Dijkstra's ordering.

**Why can a train line cross another without a transfer?** The graph connects consecutive IDs on ways. A bridge may cross a line without a shared node. Even a shared node does not prove operational access.

**Why are there three paths but only two service records?** A service identifies its terminals. Many rail paths can join the same pair. The comparison ranks candidates with matching endpoints.

**What does the 1,123.16 km value measure?** It sums the mapped vertex-to-vertex track distances between candidate anchors. Terminal access gaps are separate. There is no official billed distance.

**What is the AI component?** Transparent rules prioritize feasible paths using measured graph distances, configured assumptions and disruption results. No model has been trained.

**What would a future prediction feature need?** Collect permissioned, timestamped train movements, cargo type, terminal waits, cancellations and actual arrivals. Validate a delay model on later dates and unseen routes. Compare against a simple historical baseline and report error by corridor. Keep operational restrictions outside the model.
