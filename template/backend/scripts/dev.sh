#!/usr/bin/env bash
# One-command backend dev startup: venv, migrations, then the API server in
# the foreground. Replaces the manual steps in the README's Backend section
# with one. Run from anywhere; paths are resolved relative to this script.
#
# The database is whatever DATABASE_URL (backend/.env) points at — the local
# Docker Compose Postgres by default, which this starts for you. Point it at
# a hosted or self-hosted database (docs/cloud-postgres.md,
# docs/home-lab-postgres.md) and Docker is skipped; --local forces the local
# one regardless of .env.
set -euo pipefail
cd "$(dirname "$0")/.."

# The docker-compose.yml database: this app's own user and database, on
# POSTGRES_PORT (5432 by default). Also the one used when there's no .env
# yet, since the backend package's own default isn't this app's database.
LOCAL_DATABASE_URL="postgresql+asyncpg://ui_foundation:ui_foundation@localhost:${POSTGRES_PORT:-5432}/ui_foundation"
if [ "${1:-}" = "--local" ] || { [ ! -f .env ] && [ -z "${DATABASE_URL:-}" ]; }; then
  export DATABASE_URL="$LOCAL_DATABASE_URL"
  export DATABASE_SSL=false
fi

if [ ! -d .venv ]; then
  python -m venv .venv
fi

PY=".venv/Scripts/python"
if [ ! -x "$PY" ]; then PY=".venv/bin/python"; fi

# In the ui-foundation repo, its backend package (ui-foundation-backend) is
# installed editable from packages/backend-foundation in the same pip call,
# never from PyPI, and the repo's lock holds everything else to the
# versions CI tested. In an app that folder isn't there: requirements-lock.txt
# (what the image installs, the package included) goes in first, by hash,
# and the dev extra on top of it.
FOUNDATION_BACKEND="../../packages/backend-foundation"
if [ -f "$FOUNDATION_BACKEND/pyproject.toml" ]; then
  "$PY" -m pip install -c "$FOUNDATION_BACKEND/requirements-lock.txt" -e "$FOUNDATION_BACKEND" -e ".[dev]" -q
else
  "$PY" -m pip install --require-hashes -r requirements-lock.txt -q
  "$PY" -m pip install -e ".[dev]" -q
fi

DB_HOST=$("$PY" -c "from sqlalchemy.engine import make_url; from app.config import DATABASE_URL; print(make_url(DATABASE_URL).host or '')")
case "$DB_HOST" in
  localhost|127.0.0.1|"")
    echo "backend/scripts/dev.sh: DATABASE_URL is local — starting Docker Compose Postgres"
    # Stops, naming the container, when another project's holds the port.
    node ../scripts/database-port.mjs check
    docker compose -f ../docker-compose.yml up -d --wait
    LOCAL_DB=1
    ;;
  *)
    echo "backend/scripts/dev.sh: using hosted Postgres at $DB_HOST"
    ;;
esac

"$PY" -m alembic upgrade head

# The Widgets demo's rows, on the local database only: never part of the
# migrations, which run in production too. Does nothing once written.
if [ "${LOCAL_DB:-}" = "1" ]; then
  "$PY" scripts/seed_demo.py
fi

echo "backend/scripts/dev.sh: http://localhost:8000 (Ctrl+C to stop)"
exec "$PY" -m uvicorn app.main:app --reload
