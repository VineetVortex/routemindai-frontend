# PostgreSQL setup

For a new local installation use PostgreSQL 19 on localhost port 5432. As a database administrator, create a login called routemind_user with a private password using the pgAdmin role dialog. Create routemindai owned by that role. Connect as the owner. Supply DB_PASSWORD to the Java process only.

Back up existing databases before any changes. From the backend src/main/resources/db/migration directory, review and apply each missing script once in numeric order using the Query Tool. These migrations are manual. Do not rerun them on an existing schema.

- V000 creates empty ports and routes tables with identity keys, constraints and relationships. Skip it if the network tables already exist. PostgreSQL 19 provides gen_random_uuid directly. No extra extension is required by these scripts.
- V001 adds optional reviewed geometry and coordinate provenance tables. It is independent.
- V002 adds shipments with UUID references and versioned shipment_events.
- V003 adds inventory_items and case-insensitive SKU uniqueness per warehouse.
- V004 adds request IDs, shipment path snapshots, timestamps, demo flags, fractional tonnes, reserved stock and stock_movements. Existing generic inventory remains in units. The trigger moves stock in the same transaction as the servlet event. Existing creation dates remain unknown.
- V005 adds rma_users and an indexed optional shipment customer_id. Empty accounts enable loopback-only local operations. Provisioning any account activates sign-in for operations. Health and network reads remain public.

Check installation before publishing. Both queries are read only.

```sql
SELECT current_database(),current_user,to_regclass('public.stock_movements'),to_regclass('public.rma_users');
SELECT demo,status,count(*) FROM public.shipments GROUP BY demo,status;
```

## First administrator required for the UI

For the publication checkout set ROUTEMIND_ADMIN_USERS in the provisioning terminal to one or two private usernames separated by a comma. Only the first two entries are considered. Use identifiers of at most 64 characters. The CLI accepts ADMIN only. This variable is unnecessary in the running servlet. The CLI also needs DB_PASSWORD in its process environment.

After Maven packaging, run this in an interactive PowerShell terminal at the backend root, replacing the username placeholder.

```powershell
java -cp "target/classes;target/routemindai-backend/WEB-INF/lib/*" com.routemindai.servlet.Accounts your_allowed_username ADMIN
```

Enter and confirm a unique 15–128 character password at the hidden prompt. The CLI stores a salt and PBKDF2-HMAC-SHA256 hash. Creating the first account enables sign-in. Additional roles exist in the schema and filter but cannot be provisioned through this CLI.

For a separate synthetic installation see [EX26 setup and guarded cleanup](scripts/EX26-DEMO.md). The scripts modify records. Never apply them to operational data.
