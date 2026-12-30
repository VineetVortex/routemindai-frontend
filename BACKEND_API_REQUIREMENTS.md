# Backend compatibility checklist

Use the [HTTP contract](API_DOCUMENTATION.md) and the [servlet implementation](https://github.com/VineetVortex/routemindai-backend/tree/main/src/main/java/com/routemindai/servlet).

- Publish AccessFilter with SessionServlet. Preserve cookie paths through the proxy and validate the login and CSRF headers.
- Apply the operations and account migrations before using inventory, shipments or AI. Verify that demo queries remain isolated and stale versions are rejected.
- Deploy AIModelsServlet and AIAnalysisServlet together. A successful model list only confirms discovery. Handle partial agent responses and provider errors separately.
- Use a disposable installation for account and mutation checks. Keep provider credentials on the Java side.
