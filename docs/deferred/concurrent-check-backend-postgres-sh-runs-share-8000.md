# Concurrent `check-backend-postgres.sh` runs share :8000

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Concurrent `check-backend-postgres.sh` runs share :8000.** Since 4.4.1 each checkout's Postgres is its own, but uvicorn still listens on :8000 and the real-API Playwright run and `check_mcp_live.py` call it there, so two checkouts running the check at the same moment collide

**Revisit when:** Two checks really do run at once (parallel agent sessions). Then the API port is chosen like Postgres's and passed to Playwright's base URL, the Vite proxy and `MCP_PUBLIC_URL`
