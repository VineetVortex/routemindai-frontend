# Rebuilding the railway snapshot

Read the [data licence, geographic scope and query](../README.md#data-and-licensing) before rebuilding. Keep raw downloads outside the web root.

1. Save the Overpass query result as JSON. Keep node IDs, way membership and `osm3s.timestamp_osm_base`.
2. Save a current GET /api/routes JSON array in UTF-8. Confirm the coordinates and port codes with the data owner.
3. From the outer project root run `node scripts/rail.mjs path/to/overpass.json path/to/routes.json`. The script is an offline preprocessing tool. It does not call PostgreSQL or upload records.
4. Check reported anchor offsets, track continuity and station labels. Inspect all three generated files. If a source is empty, the importer may leave a previous file in place. Never publish a stale file as current.
5. Run `npm run test` and `npm run build`. Check the map visually at both endpoints.

The generated datasets are derived from [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve credit and data access when distributing.
