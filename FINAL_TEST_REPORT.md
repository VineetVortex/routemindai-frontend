# Local verification · 30 December 2026

| Check | Result |
|---|---|
| npm ls --depth=0, npm run lint | Passed |
| npm test | 31 passed, zero failures |
| npm run build | Passed |
| Backend Maven clean package | WAR generated. No automated Surefire cases reported |
| PostgreSQL | Read-only schema inspection succeeded |
| Full browser and servlet workflow | Unverified. The local Vite and Tomcat ports did not respond during initial checks |
| OpenRouter | No live discovery or inference requested |

Repeat the [setup checks](README.md) after deployment. Verify login, logout, session expiry, map filters, shipment history and inventory separation on a disposable demo database. Review data before requesting AI analysis.
A separate Chrome check against a temporary Vite preview passed at 390 px for the login redirect, blocked-API alert, password toggle and layout width.
