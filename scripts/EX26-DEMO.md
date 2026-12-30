# RouteMindAI EX26 demonstration

Use the original checkout at .. All EX26 freight, terminals, warehouse balances, service estimates and incidents are synthetic. No real customer information or live GPS is included.

## Review before installation

- The database already had 29 demo shipments and 32 demo inventory rows at inspection. The new batch adds 60 and 120. If unchanged, demo totals become 89 and 152. The app calculates metrics from loaded data.
- Only shipments and inventory have a demo flag. Ports and routes are shared in this schema. EX26 adds 21 city-level hubs and 30 inactive services which can affect counts, searches, reports and exports across datasets. The operational planner requires active routes. For complete separation use a separate demonstration installation. Do not activate synthetic services.
- Back up routemindai in pgAdmin before making database changes. The source backup is separate. Use a quiet period and avoid editing EX26 during the presentation if you intend to clean it up.
- scripts/operations-api.mjs already seeds five jobs using the live demo API. EX26 uses the same demo flag, warehouse convention and distinct request IDs. Do not run that script for EX26. It would create a different dataset.
- scripts/ex26.mjs reproduces the SQL files and static map manifest locally. No generator command is needed for installation.

## pgAdmin

1. Connect to your local PostgreSQL server. Expand Databases, select routemindai and open Query Tool. Verify the database name in the connection bar. Use a role with table and identity sequence permissions.
2. Open .\scripts\ex26-seed.sql using the file button. Review the entire script, including BEGIN, DO and COMMIT. Clear any text selection and execute the whole script with F5.
3. Check Messages for COMMIT. A second run with an intact batch should report that EX26 is already installed. If a command fails, issue ROLLBACK if the transaction is still open. Inspect errors before retrying. Never remove the conflict checks to force an insert.
4. In a separate Query Tool tab execute these read-only checks.

```sql
SELECT status, count(*) FROM public.shipments
 WHERE demo AND reference::text LIKE '9ee72b16-ea19-4db8-9f02-%' GROUP BY status;
SELECT count(*) AS items, count(DISTINCT warehouse) AS warehouses,
 count(*) FILTER (WHERE stock <= reorder) AS low
 FROM public.inventory_items
 WHERE demo AND id::text LIKE '9ee72b16-ea19-4db8-9f01-%';
SELECT r.transport_mode, count(*) FROM public.routes r
 JOIN public.ports p ON p.port_id=r.source_port_id
 WHERE p.port_code LIKE 'Z9EX%' AND NOT r.is_active GROUP BY r.transport_mode;
```

Expect 28 In transit, 15 Delivered, 8 Delayed and 9 Planned. Six are scheduled and three are urgent holds recorded in event notes. Expect 120 items across 15 warehouses, 45 at or below reorder after reservations. Expect 14 ROAD, 11 RAIL and 5 SEA links. All quantities are tonnes, inventory prices INR per tonne, and route costs synthetic INR per shipment. Dates are relative to the first installation and do not roll over on refresh.

## Demonstration sequence

1. Sign in at http://localhost:5173 as a non-customer operator. Open Profile and choose Switch to demo dataset. Reload after seeding to refresh the network and shipment data.
2. Review shipment mix, delay count, low stock and costs. Select Network Map. Each EX26 city represents a hypothetical facility, using india.json city points and the demo-ports.json Mundra point. Schematic segments can cross land or water. Existing calculated track paths retain their map geometry. There are no invented reviewed paths or inserted route_geometry records.
3. Hover over or focus the map. Use 1 for all, 2 for rail, 3 for road, 4 for maritime, R for reset, F for fullscreen, Space to pause or resume, Escape for details. Use the toolbar to choose 1×, 2× or 5×. Focused buttons retain normal Space activation. The toolbar scrolls on narrow screens.
4. Moving markers represent Dispatched or In transit demo loads. The 60-second loop at 1× starts from the schedule fraction. Progress is illustrative. Reduced-motion settings start playback paused. Red indicates delayed or high/urgent priority, a demo heuristic independent of API risk scores. Green indicates completion. Select a vehicle or schematic line, then switch between the two demo shipment IDs to see details. A planned, late, held or delivered load stays still. Cancelled shipments are excluded.
5. Open Shipments, inspect an EX26 record, then Inventory and search EX26. The warehouse convention is DEMO/Z9EX plus city code. Only 36 loads reference source stock. Delivered snapshots and sources outside the 15 warehouses have no item link. Existing stock triggers reserve linked planned freight. Opening quantities already exclude cargo that departed. Stock shortages use the existing stock <= reorder rule. There is no separate demand forecast field.
6. Open AI Intelligence Center and inspect the context preview before submitting anything. Existing context limits apply. No automatic paid inference is required. Switch the profile back to operations when finished.

## Cleanup

Open scripts/ex26-cleanup.sql in Query Tool against the same database and execute the complete transaction. It validates the batch manifest and removes matching demo movements, events, shipments, inventory, routes and hubs in dependency order. It takes table locks briefly and refuses partial batches or conflicting history. New business activity involving these records may block cleanup. Review any refusal manually without broadening the deletes. Run the checks again and refresh the app. Static schematic links remain available in demo mode without seeded loads.
