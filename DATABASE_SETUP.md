# PostgreSQL setup

The inspected public schema on 27 December 2026 contained ports and routes. Both keys are bigint. The existing Java DBConnection reads server-side credentials. Keep these in the Tomcat environment. Never put them in Vite, source files or screenshots.

## Enable optional persistence

1. Open the existing routemindai database in pgAdmin. Confirm the active database and role. Review the SQL under `C:\Development\RouteMindAI-Workspace\routemindai-backend\src\main\resources\db\migration` against the target schema. Back up the database first.
2. Execute V002__shipments.sql and V003__inventory.sql in Query Tool. Each transaction only adds missing objects. Existing tables with conflicting definitions require manual review. V001__reviewed_network.sql is independent and optional. No migration runs automatically.
3. In the backend root use `mvn test` then `mvn package` with a JDK supporting Java 21. In Eclipse update the Maven project, publish the existing module on Tomcat 10.1 and restart that server. Keep the existing context routemindai-backend and PostgreSQL configuration.
4. Check /api/health, /api/shipments and /api/inventory on the Java context. New collections should return JSON arrays. A 404 usually means the servlet has not been published. A 503 can mean missing tables or missing database access.
5. Open Shipments and choose Connect. On Inventory choose Connect PostgreSQL. Browser records stay separate. Review records and manually re-enter only approved items. No automatic synchronization or import occurs.

## Relationships

- ports.port_id is referenced by routes.source_port_id and routes.destination_port_id.
- shipments.id is generated. The reference is a unique UUID. route_id fixes one assignment to an existing active service. Origin and destination follow that route. There is no reassignment history or individual container registry.
- shipment_events has a composite key of shipment_id and version. Version zero records creation. Each status change increments the shipment version and inserts an event in the same transaction. A stale version or closed shipment cannot be updated.
- inventory_items has a UUID, product, warehouse, SKU, available stock, reorder threshold, unit price and version. A unique index ignores case for warehouse and SKU. The API offers create and edit. Persistent records have no deletion action.

Use a restricted runtime role and authenticated HTTPS access before sharing beyond a trusted local demonstration. The existing app has no authentication or tenant isolation. No migration was applied to the user's main database.
