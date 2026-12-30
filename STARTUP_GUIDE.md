# Local startup

For installation, follow the [two-repository guide](README.md) and [database setup](DATABASE_SETUP.md).

1. Start PostgreSQL. Confirm Tomcat has DB_PASSWORD and, for AI, OPENROUTER_API_KEY in its environment. Restart Tomcat after modifying its environment.
2. Publish the current WAR to Tomcat 10.1. Open http://localhost:8080/routemindai-backend/api/health and check both backend and database status.
3. Run `npm run dev` at the frontend root and open http://localhost:5173. The launcher recognizes a running copy by its entry imports. Stop any other app occupying 5173 first.
4. Check /api/session through Vite. A 404 suggests an outdated deployment or context path. For a 503, check PostgreSQL access, migrations and Tomcat logs. For a 403, verify loopback access, role and current session before retrying.

For synthetic records see [EX26](scripts/EX26-DEMO.md). Avoid running write scripts against operational installations.
