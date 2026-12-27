# Java API

Base URL is http://localhost:8080/routemindai-backend/api. Vite proxies /api to that base. The React client uses Axios. Send application/json for writes. The servlet validates the body, binds values with JDBC PreparedStatement and serializes JSON with Gson. Shipment writes commit the record and event together. Failures roll back.

| Method | Relative path | Result |
|---|---|---|
| GET | /health | Backend and database state |
| GET | /ports, /routes | Hub and route arrays |
| GET | /network | Optional V001 reviewed geometry service, not enabled in the observed deployment |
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
{"version":0,"status":"Delayed","note":"Waiting for terminal access"}
```

Create stock using whole quantities and a nonnegative INR price with up to two decimals.

```json
{"sku":"BX1","product":"Crates","warehouse":"Depot A","stock":30,"reorder":5,"price":150.25}
```

Write endpoints accept up to 8192 bytes. New handlers use a JSON error field. Invalid input returns 400, missing shipment reads 404, unsupported methods 405, conflicts 409 and database failures 503. Refresh before retrying a conflict. No scheduled status changes run.
