# RouteMindAI hosted demo

Use the deploy/railway-vercel branch in both repositories. Keep one Java replica because sessions are held in memory. Restarts require a new login.

## Railway

1. Check the workspace plan, credits and spending limits before provisioning. Do not proceed if paid usage is possible without authorization.
2. Provision a fresh private PostgreSQL database named routemindai. The EX26 script validates this exact database name. If the service starts with another database, create routemindai separately and explicitly select it for setup and runtime.
3. Using a secure database connection to that fresh instance, apply backend src/main/resources/db/migration/V000 through V005 in order, then frontend scripts/ex26-seed.sql. Stop on errors. Verify 21 ports, 30 inactive routes, 60 demo shipments and 120 demo inventory items. Never copy development credentials or live data. The inactive routes can be hidden by active-only filters.
4. Deploy the backend Dockerfile from the repository root. Reference the database service's private PGHOST, PGPORT, PGUSER and PGPASSWORD variables and set PGDATABASE to routemindai. Keep ROUTEMIND_CLOUD=true. Generate a random server-side PROXY_SECRET of at least 32 bytes and store it in both hosting services. Set OPENROUTER_API_KEY only on Railway if authorized. Use a single replica and HTTPS.
5. Verify /api/health. Protected routes return 503 via the proxy until an account exists. For initial provisioning, set ROUTEMIND_ADMIN_USERS to your chosen private username in an interactive Railway container shell. Run the following command there, substituting the allowed username. The CLI prompts for a new password. Use an isolated demo account.

```sh
java -cp '/opt/routemind/WEB-INF/classes:/opt/routemind/WEB-INF/lib/*' com.routemindai.servlet.Accounts your_allowed_username ADMIN
```

## Vercel

Import the frontend root using Vite. Set RAILWAY_ORIGIN to the Railway HTTPS origin without a trailing slash or path. Set PROXY_SECRET to the matching server-side secret. Leave VITE_API_BASE_URL unset. Never prefix secrets with VITE_. Do not expose production secrets to untrusted preview builds.

The browser calls /api through the Vercel function. It forwards only the session cookie and selected headers, forces demo requests for inventory and shipments and issues secure HttpOnly cookies. The profile has no dataset switch. Local Vite keeps its existing proxy. Customer access remains restricted by the backend.

Verify direct navigation to /login and /shipments, sign-in, inventory, shipment counts, refresh and logout. Check unauthenticated requests are denied. Configure login rate limits before opening access broadly. Avoid enabling AI until provider quota and data sharing are reviewed.
