#!/usr/bin/env bash
# Backend verify gate: mypy is the compiler-equivalent
# check; pytest exercises app wiring against SQLite (see tests/conftest.py
# for why, and its limits — it does not replace the Postgres-backed run in
# scripts/check-backend-postgres.sh).
set -euo pipefail
cd "$(dirname "$0")/.."

PY=".venv/Scripts/python"
if [ ! -x "$PY" ]; then PY=".venv/bin/python"; fi
if [ ! -x "$PY" ]; then PY="$(command -v python)"; fi

# Every Python dependency is in ../deps-allowlist.json's "python" list and
# pinned (ui-foundation-backend's check, like check-deps on the npm side).
"$PY" -m foundation_backend.scripts.check_deps
# requirements-lock.txt, what the image installs, still answers
# pyproject.toml, and this venv holds the same versions.
"$PY" -m foundation_backend.scripts.lock_deps --check
"$PY" -m mypy app scripts/check_spec_conformance.py scripts/check_db_comments.py \
  scripts/check_mcp_live.py scripts/seed_demo.py
"$PY" -m pytest -q
"$PY" scripts/check_spec_conformance.py

echo "backend verify: PASS"
