# Scheduled jobs have no screen

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Scheduled jobs have no screen.** `GET /api/jobs`, `GET /api/jobs/{name}` and `POST /api/jobs/{name}/run` (4.7, 6.13) are in the contract, but nothing in the template shows them, and there are no MSW handlers for them

**Revisit when:** An app wants to see its jobs or run one from the UI. Then a screen over the two endpoints (mocks, gateway, a small table with a Run now action), which can show a 409 (`conflict`) as "already running"
