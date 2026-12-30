# Java API

Base URL is http://localhost:8080/routemindai-backend/api. Vite proxies /api to that base. The React client uses Axios. Send application/json for writes. The servlet validates the body, binds values with JDBC PreparedStatement and serializes JSON with Gson. Shipment writes commit the record and event together. Failures roll back.

| Method | Relative path | Result |
|---|---|---|
| GET | /health | Backend and database state |
| GET | /ports, /routes | Hub and route arrays |
| GET | /network | Optional V001 reviewed geometry service |
| GET | /shipments | Array including id, reference, route_id, departure, eta, status and version |
| GET | /shipments/1 | One record or 404 |
| POST | /shipments | Create with user-estimated hours. Returns 201 with id and version |
| PUT | /shipments/1 | Change status and append a note |
| GET | /shipments/1/events | Newest first |
| POST | /shipments/1/events | Same status transaction as PUT |
| GET | /inventory | Stock array |
| POST | /inventory | New item, returns 201 with id |
| PUT | /inventory | Full edited item including id and current version |

### Example request bodies

Create a shipment using an active route ID and a departure with an explicit offset.

```json
{"routeId":1,"cargo":"Machinery","tonnes":20,"departure":"2026-12-27T10:00+05:30","hours":34.08}
```

Record an event using the current version. Allowed statuses are Planned, Dispatched, In transit, Delayed, Delivered and Cancelled. The last two close the record. Delay notes preserve the original ETA.

```json
{"version":0,"status":"Dispatched","note":"Waiting for terminal access"}
```

Create stock using nonnegative quantities and a nonnegative INR price with up to two decimals.

```json
{"sku":"BX1","product":"Crates","warehouse":"Depot A","stock":30,"reorder":5,"price":150.25}
```

Inventory accepts up to 8192 bytes and shipments accept up to 4,000,000 bytes for path geometry. New handlers use a JSON error field. Invalid input returns 400, missing shipment reads 404, unsupported methods 405, conflicts 409 and database failures 503. Refresh before retrying a conflict. No scheduled status changes run.

## Operations contract

Use GET /session for role and identity. LOCAL means no accounts exist. In GUEST mode POST /session with a JSON username and password and the X-RouteMind header set to login. Keep the session cookie, call GET /session again, then include the returned csrf value in X-CSRF-Token on writes and DELETE /session. Idle timeout is 30 minutes. Use the Vite proxy. Unauthorized or forbidden operations return 401 or 403.

ADMIN manages all operations. LOGISTICS_MANAGER writes shipments and reads inventory. WAREHOUSE_MANAGER writes inventory and reads shipments. CUSTOMER reads assigned operational shipments and events only. Network and health reads remain public.

Append ?demo=true to shipment and inventory endpoints for the isolated rehearsal dataset. The server prefixes demo warehouse names with DEMO/. The default is operational. Inventory POST accepts unit t for tonnes or units for generic stock. Use the exact origin port code for a shipment warehouse. The reorder threshold is an integer. GET includes stock, reserved, version and movements. Inventory PUT supplies the full identity, unit, values and version. Linked product, SKU and location are fixed.

Shipment POST accepts requestId (unique UUID per submission), itemId (matching tonne stock), priority (Normal, High or Urgent) and an optional plan. Keep requestId stable on a retry. Omit itemId for external cargo. The React client supplies the plan with ids, codes, mode, algorithm, a (assumptions), hours, km, cost, parts, sources and, for computed paths, line in longitude/latitude order, nodeIds and junctions. The stored UUID remains the canonical reference. Human labels derive from the identity key.

Planned → Dispatched or Cancelled. Dispatched → In transit, Delayed or Delivered. In transit → Delayed or Delivered. Delayed → In transit or Delivered. Both terminal states are closed. Use a note and the current version. The API retains its original status spelling. PUT also supports action edit with priority and optional departure for a planned shipment, or action reroute with a complete revised plan for an active shipment. The same service ID is retained. GET includes events, plan and timestamps. Request examples and regression checks are in scripts/operations-api.mjs.

## AI endpoints

GET /ai/models returns a status and model list. POST /ai/analyze accepts JSON with a nonempty string in data, a mode (quick, multi or deep) and an optional model ID. Send the CSRF header on POST. Inspect status, agents, successfulAgents and failedAgents. Partial success means some agents failed. Never send credentials or private records to the provider.

AI requires an authenticated account. ADMIN and both manager roles can request analysis. CUSTOMER can only read the model list. The account-free LOCAL mode cannot use AI.
