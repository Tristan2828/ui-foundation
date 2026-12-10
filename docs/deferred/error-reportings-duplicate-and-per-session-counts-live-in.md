# Error reporting's duplicate and per-session counts live in each worker's memory

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Error reporting's duplicate and per-session counts live in each worker's memory** (`foundation_backend/routers/client_errors.py`, `packages/backend-foundation/`). A restart forgets them, and with several workers each counts its own, so a session can send up to `CLIENT_ERRORS_PER_MINUTE` per worker

**Revisit when:** A deployment runs several workers and a flood of browser reports is a real cost. Then count in the database, as the sign-in limits do
