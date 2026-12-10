# `check-backend-postgres.sh` needs Docker

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`check-backend-postgres.sh` needs Docker.** It deliberately ignores `DATABASE_URL` and always starts the `docker-compose.yml` Postgres, so its test users and migrations never land in a real database. Claude Code cloud sessions have no Docker, so there it can't run (3.9.0's migration was checked against a local `initdb` Postgres by hand instead)

**Revisit when:** A backend change has to be verified where Docker isn't available. Then add an explicit opt-in for a throwaway database (a separate variable, never `DATABASE_URL` or `backend/.env`), not a fallback
