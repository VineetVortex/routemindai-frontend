# Frontend handoff

Start with [local startup](STARTUP_GUIDE.md). The working application contains src/Access.jsx, src/pages/Intelligence.jsx, scripts/start-local.mjs and tests. A small map-only copy is a different project snapshot.

- Access.jsx gates the workspace. Session requests use src/services/session.js and the shared Axios instance.
- AppProvider and context/operations.js coordinate network and operations data. Review [API behavior](API_DOCUMENTATION.md) before changing writes.
- Planner, Track and the map simulation use local geographic assets. Keep the attribution in [README](README.md).
- Intelligence uses services/intelligence.js and utils/aiContext.js. Check data scope and failed agent responses before displaying results.
- Run lint, tests and build as described in [verification](FINAL_TEST_REPORT.md). For browser checks review scripts/frontend-smoke.mjs first. Its guest startup and LOCAL checks need different account states.
