#!/usr/bin/env bash
# The backend against a real, empty Postgres, end to end: the migrations
# (up, a rename that keeps its rows, down and back up), every table and
# column's COMMENT ON, `alembic check` (the models match the migrations, so
# a model column with no migration fails), the scheduled jobs' lock, then a
# live server sent requests with curl (auth, per-user ownership, widget
# writes through the ORM, files, TOTP, MCP, read keys).
#
# pytest runs on SQLite and builds its tables from the models, so it sees
# none of this. Run by scripts/check-backend-postgres.sh (docker compose's
# Postgres, locally) and by CI's verify-backend job (its Postgres service).
#
# Needs:
#   DATABASE_URL  the database, empty (postgresql+asyncpg://...)
#   PSQL          a psql command for the same database that the query is
#                 appended to (-c "..."), with -q -t -A, e.g.
#                 "psql -q -t -A postgresql://user:password@localhost:5432/db"
# Optional: BACKEND_PORT (8000), the port the server listens on. Any
# arguments are a command run at the end, while the server is still up.
set -euo pipefail
cd "$(dirname "$0")/.."
REPO_ROOT="$(pwd)"

fail() { echo "check-backend-live: $1" >&2; exit 1; }

[ -n "${DATABASE_URL:-}" ] || fail "DATABASE_URL is not set"
[ -n "${PSQL:-}" ] || fail "PSQL is not set (a psql command for DATABASE_URL's database)"
export DATABASE_SSL="${DATABASE_SSL:-false}"
BACKEND_PORT="${BACKEND_PORT:-8000}"
BASE="http://localhost:$BACKEND_PORT"
# The checks below expect these: a local database's label, AI chats
# through MCP on (so the live check can walk the whole sign-in and every
# tool), and read keys on.
export DATA_LABEL=local
export MCP_ENABLED=true
export MCP_PUBLIC_URL="$BASE"
export READ_KEYS_ENABLED=true

# The checkout's venv, else the python on PATH (CI installs into it).
PY="$REPO_ROOT/backend/.venv/Scripts/python"
[ -x "$PY" ] || PY="$REPO_ROOT/backend/.venv/bin/python"
[ -x "$PY" ] || PY="$(command -v python)"

UVICORN_PID=""
cleanup() { [ -n "$UVICORN_PID" ] && kill "$UVICORN_PID" 2>/dev/null || true; }
trap cleanup EXIT

# One value from the database: $PSQL with -t -A, then the query.
psql_value() {
  $PSQL -c "$1" | tr -d '[:space:]'
}

# The audit log's rename (0021) keeps the rows a chat logged before it, and
# its downgrade keeps the app's own (a null client_id) too.
echo "check-backend-live: alembic upgrade 0020, a chat's row in mcp_audit_log, then head"
(cd backend && "$PY" -m alembic upgrade 0020) || fail "alembic upgrade 0020 failed"
psql_value "INSERT INTO mcp_audit_log (user_id, client_id, action, entity, record_id, at, after) VALUES (1, 'old-chat', 'create', 'widgets', 1, now(), '{}')" >/dev/null ||
  fail "could not write a row to mcp_audit_log before the rename"
echo "check-backend-live: alembic upgrade head"
(cd backend && "$PY" -m alembic upgrade head) || fail "alembic upgrade head failed"
[ "$(psql_value "SELECT count(*) FROM audit_log WHERE client_id = 'old-chat'")" = "1" ] ||
  fail "the rename to audit_log lost the chat's row"
[ -z "$(psql_value "SELECT to_regclass('mcp_audit_log')")" ] || fail "mcp_audit_log is still there after the rename"
psql_value "INSERT INTO audit_log (user_id, action, entity, record_id, at, after) VALUES (1, 'update', 'widgets', 1, now(), '{}')" >/dev/null ||
  fail "audit_log refused a row with a null client_id"
(cd backend && "$PY" -m alembic downgrade 0020) || fail "alembic downgrade 0020 failed"
[ "$(psql_value "SELECT count(*) FROM mcp_audit_log")" = "2" ] || fail "the downgrade to mcp_audit_log lost a row"
(cd backend && "$PY" -m alembic upgrade head) || fail "alembic upgrade head (again) failed"
psql_value "DELETE FROM audit_log" >/dev/null || fail "could not empty audit_log after the migration check"

# The demo's widgets aren't in the chain (it runs in production too): a
# fresh database has the seeded user and the categories, and no widgets
# until backend/scripts/seed_demo.py writes them, once.
echo "check-backend-live: a fresh chain writes no demo widgets; seed_demo.py writes them, once"
[ "$(psql_value "SELECT count(*) FROM widgets")" = "0" ] ||
  fail "the migrations wrote widgets; the demo's rows belong in backend/scripts/seed_demo.py"
[ "$(psql_value "SELECT count(*) FROM users")" = "1" ] || fail "the migrations didn't seed the one dev user (0002)"
[ "$(psql_value "SELECT count(*) FROM widget_categories")" = "3" ] || fail "the migrations didn't seed the three categories (0001)"
(cd backend && "$PY" scripts/seed_demo.py) || fail "backend/scripts/seed_demo.py failed"
(cd backend && "$PY" scripts/seed_demo.py) || fail "backend/scripts/seed_demo.py failed on a second run"
[ "$(psql_value "SELECT count(*) FROM widgets")" = "3" ] || fail "seed_demo.py didn't write exactly the three demo widgets"
[ "$(psql_value "SELECT count(*) FROM widget_tags") $(psql_value "SELECT count(*) FROM widget_extra_categories") $(psql_value "SELECT count(*) FROM widget_checklist_items") $(psql_value "SELECT count(*) FROM widget_pairings")" = "3 3 2 2" ] ||
  fail "seed_demo.py didn't write the demo's tags, extra categories, checklist and pairings"
SEED_WIDGET_ID=$(psql_value "SELECT min(id) FROM widgets")

echo "check-backend-live: every table and column has a COMMENT ON (AGENTS.md Hard Rules)"
(cd backend && "$PY" scripts/check_db_comments.py) || fail "a table or column has no comment"

echo "check-backend-live: alembic check (the models match the migrations: a model column with no migration fails)"
(cd backend && "$PY" -m alembic check) || fail "the models and the migrations differ: write the migration (alembic revision --autogenerate, then read it)"

echo "check-backend-live: scheduled jobs' lock and runs on Postgres"
(cd backend && "$PY" -m foundation_backend.scripts.check_jobs_live) || fail "the live jobs check failed"

echo "check-backend-live: starting uvicorn on :$BACKEND_PORT"
mkdir -p logs # gitignored, so absent in a fresh clone
# `exec` replaces the subshell with uvicorn itself, so $! is uvicorn's own
# PID — without it, $! is the subshell wrapping it, and killing that can
# leave uvicorn running as an orphan.
(cd backend && exec "$PY" -m uvicorn app.main:app --port "$BACKEND_PORT" >"$REPO_ROOT/logs/backend-postgres-uvicorn.log" 2>&1) &
UVICORN_PID=$!
for i in $(seq 1 30); do
  # /api/widget-categories requires auth — 401 still proves uvicorn
  # is up and enforcing the contract; `curl -f` alone would treat that 401
  # as "not ready yet" and this loop would never break.
  status=$(curl -s -o /dev/null -w '%{http_code}' $BASE/api/widget-categories 2>/dev/null || echo "000")
  { [ "$status" = "200" ] || [ "$status" = "401" ]; } && break
  [ "$i" -eq 30 ] && fail "backend did not respond on :$BACKEND_PORT within 30s — see logs/backend-postgres-uvicorn.log"
  sleep 1
done

echo "check-backend-live: GET /api/environment serves DATA_LABEL with no session"
env_body=$(curl -s $BASE/api/environment)
[ "$env_body" = '{"dataLabel":"local"}' ] || fail "GET /api/environment returned $env_body, expected {\"dataLabel\":\"local\"}"

echo "check-backend-live: unauthenticated request is rejected (Phase 10)"
unauth_status=$(curl -s -o /dev/null -w '%{http_code}' $BASE/api/widgets)
[ "$unauth_status" = "401" ] || fail "GET /api/widgets with no session cookie returned $unauth_status, expected 401"

echo "check-backend-live: registering a duplicate email is a 422 field error, not a 409 (Phase 11)"
DUP_BODY=$(mktemp)
dup_status=$(curl -s -o "$DUP_BODY" -w '%{http_code}' -X POST $BASE/api/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"dev@example.com","name":"Someone Else","password":"a-strong-password"}')
[ "$dup_status" = "422" ] || fail "registering dev@example.com again returned $dup_status, expected 422 — got: $(cat "$DUP_BODY")"
grep -q '"email"' "$DUP_BODY" || fail "duplicate-email 422 body has no field error naming 'email': $(cat "$DUP_BODY")"
rm -f "$DUP_BODY"

echo "check-backend-live: a fresh registration can call an authenticated endpoint immediately, no separate login (Phase 11)"
COOKIE_JAR=$(mktemp)
# A unique email per run, though each run now starts from an empty
# database: harmless, and safe if CHECK_POSTGRES_PORT points at a reused one.
FRESH_EMAIL="check-backend-postgres-$(date +%s)-$$@example.com"
register_status=$(curl -s -c "$COOKIE_JAR" -o /dev/null -w '%{http_code}' -X POST $BASE/api/auth/register \
  -H 'Content-Type: application/json' \
  -d "{\"email\":\"$FRESH_EMAIL\",\"name\":\"Check Phase 8\",\"password\":\"a-strong-password\"}")
[ "$register_status" = "200" ] || fail "fresh registration returned $register_status, expected 200"
WIDGETS_BODY=$(mktemp)
widgets_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGETS_BODY" -w '%{http_code}' $BASE/api/widgets)
[ "$widgets_status" = "200" ] || fail "GET /api/widgets with a freshly-registered session returned $widgets_status, expected 200 — auto-login is broken"

echo "check-backend-live: a fresh registration sees none of the seeded user's widgets (per-user ownership, migration 0003)"
grep -q '"total":0' "$WIDGETS_BODY" || fail "freshly-registered user can see other users' widgets: $(cat "$WIDGETS_BODY")"
seed_widget_status=$(curl -s -b "$COOKIE_JAR" -o /dev/null -w '%{http_code}' "$BASE/api/widgets/$SEED_WIDGET_ID")
[ "$seed_widget_status" = "404" ] || fail "GET /api/widgets/$SEED_WIDGET_ID (the seeded user's widget) as a fresh user returned $seed_widget_status, expected 404"

echo "check-backend-live: an id past its column's range is a 404, not the driver's refusal as a 500"
huge_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGETS_BODY" -w '%{http_code}' -X DELETE "$BASE/api/push/subscriptions/99999999999")
[ "$huge_status" = "404" ] || fail "DELETE /api/push/subscriptions/99999999999 returned $huge_status, expected 404 — got: $(cat "$WIDGETS_BODY")"

# Every check above only *reads* widgets, and pytest runs on SQLite, which
# ignores column timezone-awareness — so nothing had ever written a
# timestamp column through the ORM against real Postgres. That's how
# The Session.expires_at bug (tz-naive ORM mapping vs. a tz-aware
# column) hid until a real login; Widget.available_from is the same class.
echo "check-backend-live: create and update a widget against real Postgres (audit Phase C)"
WIDGET_BODY=$(mktemp)
create_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X POST $BASE/api/widgets \
  -H 'Content-Type: application/json' \
  -d '{"name":"Phase C widget","categoryId":1,"status":"draft","availableFrom":"2026-09-18T00:00:00Z","price":"12.50","description":"written by check-backend-postgres","tags":["seasonal","fragile"]}')
[ "$create_status" = "201" ] || fail "POST /api/widgets returned $create_status, expected 201 — got: $(cat "$WIDGET_BODY") (see logs/backend-postgres-uvicorn.log)"
widget_id=$(node -p "String(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).id)" "$WIDGET_BODY")
update_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" \
  -H 'Content-Type: application/json' \
  -d '{"availableFrom":"2026-10-01T12:30:00Z"}')
[ "$update_status" = "200" ] || fail "PATCH /api/widgets/$widget_id returned $update_status, expected 200 — got: $(cat "$WIDGET_BODY")"
grep -q '"availableFrom":"2026-10-01T12:30:00' "$WIDGET_BODY" || fail "PATCH didn't round-trip availableFrom: $(cat "$WIDGET_BODY")"

# Tags (Phase G): a Postgres enum through a join table — the same bug class
# as 0001's enum and Phase C's datetime, invisible to SQLite-backed pytest.
echo "check-backend-live: tags create, replace and any-of filter against real Postgres (Phase G)"
tags_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id"   -H 'Content-Type: application/json' -d '{"tags":["featured","bulky"]}')
[ "$tags_status" = "200" ] || fail "PATCH tags returned $tags_status — got: $(cat "$WIDGET_BODY")"
grep -q '"tags":\["bulky","featured"\]' "$WIDGET_BODY" || fail "PATCH didn't replace tags (expected [bulky, featured] in display order): $(cat "$WIDGET_BODY")"
filter_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' "$BASE/api/widgets?tags=featured&tags=fragile")
[ "$filter_status" = "200" ] || fail "GET /api/widgets?tags=... returned $filter_status — got: $(cat "$WIDGET_BODY")"
grep -q "\"id\":$widget_id," "$WIDGET_BODY" || fail "tags filter didn't return widget $widget_id: $(cat "$WIDGET_BODY")"
none_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' "$BASE/api/widgets?tags=fragile")
grep -q '"total":0' "$WIDGET_BODY" || fail "tags=fragile should match nothing after the replace (status $none_status): $(cat "$WIDGET_BODY")"

# inStock: migration 0006's server default, a PATCH and the filter,
# against the real column type rather than SQLite's integer-backed boolean.
echo "check-backend-live: inStock default, update and filter against real Postgres (3.4.0)"
seed_stock_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' "$BASE/api/widgets/$widget_id")
[ "$seed_stock_status" = "200" ] || fail "GET widget $widget_id returned $seed_stock_status"
grep -q '"inStock":true' "$WIDGET_BODY" || fail "a widget created without inStock should be in stock: $(cat "$WIDGET_BODY")"
stock_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"inStock":false}')
[ "$stock_status" = "200" ] || fail "PATCH inStock returned $stock_status — got: $(cat "$WIDGET_BODY")"
grep -q '"inStock":false' "$WIDGET_BODY" || fail "PATCH didn't set inStock to false: $(cat "$WIDGET_BODY")"
curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" "$BASE/api/widgets?inStock=false"
grep -q "\"id\":$widget_id," "$WIDGET_BODY" || fail "inStock=false filter didn't return widget $widget_id: $(cat "$WIDGET_BODY")"
curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" "$BASE/api/widgets?inStock=true"
grep -q '"total":0' "$WIDGET_BODY" || fail "inStock=true should match nothing for this user now: $(cat "$WIDGET_BODY")"

# extraCategoryIds: a join table with two foreign keys (migration
# 0007), the any-of filter, an unknown id as a 422 rather than a
# foreign-key 500, and GET /widget-categories?ids=... for naming them.
echo "check-backend-live: extraCategoryIds links, filter, unknown id and widget-categories?ids against real Postgres (3.5.0)"
links_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"extraCategoryIds":[3,2]}')
[ "$links_status" = "200" ] || fail "PATCH extraCategoryIds returned $links_status — got: $(cat "$WIDGET_BODY")"
grep -q '"extraCategoryIds":\[2,3\]' "$WIDGET_BODY" || fail "PATCH didn't store extraCategoryIds [2,3] (ascending): $(cat "$WIDGET_BODY")"
curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" "$BASE/api/widgets?extraCategoryIds=3"
grep -q "\"id\":$widget_id," "$WIDGET_BODY" || fail "extraCategoryIds=3 filter didn't return widget $widget_id: $(cat "$WIDGET_BODY")"
unknown_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"extraCategoryIds":[9999]}')
[ "$unknown_status" = "422" ] || fail "an unknown extraCategoryIds id returned $unknown_status, expected 422: $(cat "$WIDGET_BODY")"
curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" "$BASE/api/widget-categories?ids=3&ids=9999"
grep -q '"id":3' "$WIDGET_BODY" && ! grep -q '"id":1,' "$WIDGET_BODY" || fail "widget-categories?ids=3 should return only category 3: $(cat "$WIDGET_BODY")"

# checklist: a child table with a position column (migration 0008),
# order kept across a replace, and a blank item as a 422 on its own path.
echo "check-backend-live: checklist order, replace and per-item 422 against real Postgres (3.6.0)"
list_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"checklist":[{"text":"Second","done":true},{"text":"First","done":false}]}')
[ "$list_status" = "200" ] || fail "PATCH checklist returned $list_status — got: $(cat "$WIDGET_BODY")"
grep -q '"checklist":\[{"text":"Second","done":true},{"text":"First","done":false}\]' "$WIDGET_BODY" || fail "PATCH didn't keep the checklist order: $(cat "$WIDGET_BODY")"
blank_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"checklist":[{"text":"  ","done":false}]}')
[ "$blank_status" = "422" ] || fail "a blank checklist item returned $blank_status, expected 422: $(cat "$WIDGET_BODY")"
grep -q '"loc":\["body","checklist",0,"text"\]' "$WIDGET_BODY" || fail "a blank item's 422 should be keyed to checklist.0.text: $(cat "$WIDGET_BODY")"
# pairings: sub-records whose items hold a reference (migration
# 0016), order kept, and an unknown category a 422 at its item, never the
# foreign-key error Postgres would raise at commit.
echo "check-backend-live: pairings order and a per-item reference 422 against real Postgres (4.27.0)"
pair_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"pairings":[{"categoryId":3,"note":"Second"},{"categoryId":2,"note":""}]}')
[ "$pair_status" = "200" ] || fail "PATCH pairings returned $pair_status — got: $(cat "$WIDGET_BODY")"
grep -q '"pairings":\[{"categoryId":3,"note":"Second"},{"categoryId":2,"note":""}\]' "$WIDGET_BODY" || fail "PATCH didn't keep the pairings order: $(cat "$WIDGET_BODY")"
ref_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X PATCH "$BASE/api/widgets/$widget_id" -H 'Content-Type: application/json' -d '{"pairings":[{"categoryId":2,"note":""},{"categoryId":9999,"note":""}]}')
[ "$ref_status" = "422" ] || fail "an unknown pairing category returned $ref_status, expected 422: $(cat "$WIDGET_BODY")"
grep -q '"loc":\["body","pairings",1,"categoryId"\]' "$WIDGET_BODY" || fail "an unknown pairing category's 422 should be keyed to pairings.1.categoryId: $(cat "$WIDGET_BODY")"
# Pictures: the bytes as bytea through asyncpg (migration 0018), read back
# whole, with the stored type, whatever the upload's Content-Type said.
echo "check-backend-live: a picture uploaded and served back byte for byte against real Postgres"
PICTURE=$(mktemp)
SERVED=$(mktemp)
printf '\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15\xc4\x89' > "$PICTURE"
file_status=$(curl -s -b "$COOKIE_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X POST $BASE/api/files \
  -H 'Content-Type: image/jpeg' --data-binary "@$PICTURE")
[ "$file_status" = "201" ] || fail "POST /api/files returned $file_status — got: $(cat "$WIDGET_BODY")"
grep -q '"contentType":"image/png"' "$WIDGET_BODY" || fail "the upload's type should come from its bytes (image/png): $(cat "$WIDGET_BODY")"
file_id=$(sed -n 's/.*"id":\([0-9]*\).*/\1/p' "$WIDGET_BODY")
content_status=$(curl -s -b "$COOKIE_JAR" -o "$SERVED" -w '%{http_code}' "$BASE/api/files/$file_id/content")
[ "$content_status" = "200" ] || fail "GET /api/files/$file_id/content returned $content_status"
cmp -s "$PICTURE" "$SERVED" || fail "the picture served back isn't the one uploaded"
rm -f "$PICTURE" "$SERVED"
# Sign-in limits and TOTP: login_failures.failed_at and
# pending_logins.expires_at are timestamp columns written through the ORM,
# the class of bug SQLite-backed pytest can't see (Phase C).
echo "check-backend-live: a failed sign-in is counted, then a TOTP sign-in completes against real Postgres (4.0.0)"
wrong_status=$(curl -s -o /dev/null -w '%{http_code}' -X POST $BASE/api/auth/login \
  -H 'Content-Type: application/json' -d "{\"email\":\"$FRESH_EMAIL\",\"password\":\"not-the-password\"}")
[ "$wrong_status" = "401" ] || fail "a wrong password returned $wrong_status, expected 401 (see logs/backend-postgres-uvicorn.log)"
TOTP_SECRET="JBSWY3DPEHPK3PXP"
psql_value "UPDATE users SET totp_secret = '$TOTP_SECRET' WHERE email = '$FRESH_EMAIL'" >/dev/null ||
  fail "couldn't turn TOTP on for $FRESH_EMAIL"
TOTP_JAR=$(mktemp)
step_status=$(curl -s -c "$TOTP_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X POST $BASE/api/auth/login \
  -H 'Content-Type: application/json' -d "{\"email\":\"$FRESH_EMAIL\",\"password\":\"a-strong-password\"}")
[ "$step_status" = "202" ] || fail "the password of a TOTP account returned $step_status, expected 202 — got: $(cat "$WIDGET_BODY")"
grep -q '"next":"totp"' "$WIDGET_BODY" || fail "the 202 should say next: totp: $(cat "$WIDGET_BODY")"
grep -q 'pending_login' "$TOTP_JAR" || fail "the 202 set no pending_login cookie"
grep -q 'session_id' "$TOTP_JAR" && fail "the password alone of a TOTP account started a session"
TOTP_CODE=$(cd backend && "$PY" -c "from foundation_backend import totp; print(totp.hotp(totp._key('$TOTP_SECRET'), totp.current_step()))")
code_status=$(curl -s -b "$TOTP_JAR" -c "$TOTP_JAR" -o "$WIDGET_BODY" -w '%{http_code}' -X POST $BASE/api/auth/login/totp \
  -H 'Content-Type: application/json' -d "{\"code\":\"$TOTP_CODE\"}")
[ "$code_status" = "200" ] || fail "a right TOTP code returned $code_status, expected 200 — got: $(cat "$WIDGET_BODY")"
me_status=$(curl -s -b "$TOTP_JAR" -o /dev/null -w '%{http_code}' $BASE/api/auth/me)
[ "$me_status" = "200" ] || fail "GET /api/auth/me after the TOTP step returned $me_status, expected 200"
rm -f "$TOTP_JAR"

# MCP: oauth_codes, oauth_grants and audit_log are written with
# timestamps through the ORM, which SQLite-backed pytest can't check. The
# script signs in as the fresh user, approves a chat, calls every tool and
# refreshes; then the audit log must hold the two writes it made, and the
# widget writes above, made in the app, with no chat's id.
echo "check-backend-live: AI chats through MCP: sign-in, every tool and the audit log against real Postgres (4.2.0)"
SESSION_COOKIE=$(awk '$6 == "session_id" {print $7}' "$COOKIE_JAR")
[ -n "$SESSION_COOKIE" ] || fail "no session_id cookie in the jar"
(cd backend && "$PY" scripts/check_mcp_live.py $BASE "$SESSION_COOKIE") || fail "the live MCP check failed (see logs/backend-postgres-uvicorn.log)"
audit_rows=$(psql_value "SELECT count(*) FROM audit_log WHERE client_id IS NOT NULL AND (after LIKE '%Live MCP widget%' OR after LIKE '%10.50%')")
[ "$audit_rows" -ge 2 ] || fail "the audit log should hold the MCP create and update, found: $audit_rows"
app_rows=$(psql_value "SELECT count(*) FROM audit_log WHERE client_id IS NULL AND entity = 'widgets'")
[ "$app_rows" -ge 1 ] || fail "the audit log should hold the widget writes made in the app, found: $app_rows"
# Read keys: read_keys.created_at, last_used_at and revoked_at are
# timestamp columns written through the ORM, which SQLite-backed pytest
# can't check. A key made by the script reads as the fresh user, never
# writes or opens /auth/*, and stops once revoked.
echo "check-backend-live: a read key reads, never writes, and stops when revoked against real Postgres (6.20.0)"
READ_KEY=$(cd backend && "$PY" -m foundation_backend.scripts.create_read_key "$FRESH_EMAIL" "Postgres check" | grep '^rk_') ||
  fail "create_read_key printed no key"
key_read=$(curl -s -o "$WIDGET_BODY" -w '%{http_code}' -H "Authorization: Bearer $READ_KEY" "$BASE/api/widgets/$widget_id")
[ "$key_read" = "200" ] || fail "GET with a read key returned $key_read, expected 200 — got: $(cat "$WIDGET_BODY")"
[ "$(psql_value "SELECT count(*) FROM read_keys WHERE last_used_at IS NOT NULL")" = "1" ] || fail "the read key's last_used_at wasn't written"
key_write=$(curl -s -o /dev/null -w '%{http_code}' -X PATCH -H "Authorization: Bearer $READ_KEY" -H 'Content-Type: application/json'   -d '{"inStock":true}' "$BASE/api/widgets/$widget_id")
[ "$key_write" = "403" ] || fail "PATCH with a read key returned $key_write, expected 403"
# The template registers no scope, so no key of its can write.
(cd backend && "$PY" -m foundation_backend.scripts.create_read_key "$FRESH_EMAIL" "Postgres scope check" --scope widgets >/dev/null 2>&1) &&
  fail "create_read_key made a key for a scope the app doesn't register"
[ "$(psql_value "SELECT count(*) FROM read_keys WHERE scopes IS NOT NULL")" = "0" ] || fail "a key with a scope is stored"
key_me=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $READ_KEY" $BASE/api/auth/me)
[ "$key_me" = "401" ] || fail "GET /api/auth/me with a read key returned $key_me, expected 401"
(cd backend && "$PY" -m foundation_backend.scripts.revoke_read_key "Postgres check" >/dev/null) || fail "revoke_read_key failed"
key_revoked=$(curl -s -o /dev/null -w '%{http_code}' -H "Authorization: Bearer $READ_KEY" "$BASE/api/widgets/$widget_id")
[ "$key_revoked" = "401" ] || fail "GET with a revoked read key returned $key_revoked, expected 401"
[ "$(psql_value "SELECT count(*) FROM read_keys WHERE key_hash = '$READ_KEY'")" = "0" ] || fail "the read key itself is stored"
rm -f "$COOKIE_JAR" "$WIDGETS_BODY" "$WIDGET_BODY"

if [ "$#" -gt 0 ]; then
  echo "check-backend-live: $*"
  "$@" || fail "$* failed"
fi

echo "check-backend-live: PASS"
