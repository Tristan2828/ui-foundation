#!/usr/bin/env bash
# The backend against a real Postgres (the docker-compose.yml one), end to
# end: `npm run verify`, the backend's own gate (mypy, pytest, spec
# conformance — backend/scripts/verify.sh), then scripts/check-backend-live.sh
# (the migrations, `alembic check`, a live server exercised with curl: auth,
# per-user ownership, widget create/update) and, while its server is up,
# the MSW-independent Playwright specs with VITE_API=real.
#
# Needs Docker running locally. CI's verify-backend job runs
# check-backend-live.sh against its own Postgres service, without the
# Playwright part. pytest runs on SQLite,
# which can't see Postgres-only behavior (timezone-aware columns, enums,
# asyncpg parameter binding) — every bug of that class this repo has had
# was only caught here. Run it for any backend change.
#
# Only shell.spec, smoke.spec and the two banner suites run against the
# real backend: the other specs force loading/empty/error states through MSW
# overrides that don't exist with VITE_API=real (a deliberate scope
# decision). The mock-mode banner suite flips there: it asserts no banner,
# which is what catches a mock bundle shipped as the real one. The
# data-environment suite follows DATA_LABEL, exported below for the backend
# and Playwright alike.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_ROOT="$(pwd)"

fail() { echo "check-backend-postgres: $1" >&2; exit 1; }

# Always the throwaway docker-compose.yml Postgres, never whatever
# backend/.env points at (possibly a cloud database like Supabase) — this script registers test
# users and runs migrations, which shouldn't land in a real database.
# python-dotenv doesn't override variables already set, so these win.
#
# Its own copy, too: not the dev database `docker compose up` makes, and not
# another checkout's. A compose project named for this checkout's path gets
# its own volume (a database another branch migrated can't stop alembic
# here), on a free port (5432 may be any checkout's dev database), and
# cleanup deletes it. Set CHECK_POSTGRES_PORT to choose the port.
CHECK_ID=$(printf '%s' "$REPO_ROOT" | cksum | cut -d' ' -f1)
export COMPOSE_PROJECT_NAME="check-postgres-$CHECK_ID"
POSTGRES_PORT="${CHECK_POSTGRES_PORT:-$(node -e "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})")}"
export POSTGRES_PORT
export DATABASE_URL="postgresql+asyncpg://ui_foundation:ui_foundation@localhost:$POSTGRES_PORT/ui_foundation"
export DATABASE_SSL=false
unset DATABASE_SSL_CA_FILE
# The docker-compose database is local data, whatever backend/.env says.
# Exported, so uvicorn serves it and the data-environment banner suite
# expects it.
export DATA_LABEL=local

echo "check-backend-postgres: npm run verify"
npm run verify || fail "npm run verify failed"

echo "check-backend-postgres: backend verify (mypy, pytest, spec conformance)"
bash backend/scripts/verify.sh || fail "backend/scripts/verify.sh failed"

command -v docker >/dev/null 2>&1 ||
  fail "Docker is required for the Postgres-backed run and is not installed — see docs/BLOCKERS.md"
docker compose version >/dev/null 2>&1 ||
  fail "'docker compose' is required and is not available — see docs/BLOCKERS.md"

PY="backend/.venv/Scripts/python"
[ -x "$PY" ] || PY="backend/.venv/bin/python"
[ -x "$PY" ] || fail "backend/.venv not found — run: cd backend && python -m venv .venv && .venv/*/pip install --require-hashes -r requirements-lock.txt && .venv/*/pip install -e '.[dev]' (in the ui-foundation repo: .venv/*/pip install -c ../../packages/backend-foundation/requirements-lock.txt -e ../../packages/backend-foundation -e '.[dev]')"

cleanup() {
  # -v: the volume is this run's alone; the next run migrates a fresh one.
  docker compose down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

echo "check-backend-postgres: starting Postgres (docker compose project $COMPOSE_PROJECT_NAME, :$POSTGRES_PORT)"
# A run that was killed before cleanup leaves its volume; start clean.
docker compose down -v >/dev/null 2>&1 || true
docker compose up -d postgres
for i in $(seq 1 30); do
  docker compose ps postgres --format '{{.Health}}' | grep -q healthy && break
  [ "$i" -eq 30 ] && fail "postgres did not become healthy within 60s"
  sleep 2
done

export PSQL="docker compose exec -T postgres psql -q -t -A -U ui_foundation -d ui_foundation"
bash scripts/check-backend-live.sh env VITE_API=real npx playwright test \
  e2e/shell.spec.ts e2e/smoke.spec.ts e2e/mock-mode-banner.spec.ts e2e/data-environment-banner.spec.ts ||
  fail "the live check, or Playwright against the real backend, failed"

echo "check-backend-postgres: PASS"
