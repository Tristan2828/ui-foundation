# ui-foundation-backend

The auth and security layer shared by the FastAPI + SQLModel backends of
apps built on [ui-foundation](https://github.com/Tristan2828/ui-foundation):
the half of every app's backend that apps never change on purpose. Import
package `foundation_backend`. Released with `@tristan2828/ui-foundation`,
under the same version number, from the same commit.

## What's in it

| Module | What it is |
|---|---|
| `config` | The settings it reads from the environment (database, cookies and sessions, security headers, sign-in limits, TOTP, error reporting, AI chats' OAuth, scheduled jobs, Web Push, the seeded account), `database_connect_args()` and `normalize_database_url()` (a Postgres URL made asyncpg's; any other, such as SQLite's, as given) |
| `db` | The async engine and the `get_session` dependency |
| `models` | `User`, `Session`, `LoginFailure`, `RecoveryCode`, `PendingLogin`, `OAuthClient`, `OAuthCode`, `OAuthGrant`, `AuditEntry` (`audit_log`; `McpAuditEntry` is the same class under its old name), `JobRunRecord` (table names `users`, `sessions`, …). `PushSubscription` and `Reminder` import from here too, but live in `push_models` and `reminders_models`, on `SQLModel.metadata` only once used |
| `schemas` | `CamelModel`, `Page`, the sign-in and error-envelope schemas, `JobOut`/`JobRunOut`/`JobProgressOut`/`RunJobIn` and the push schemas |
| `security`, `totp`, `login_limits`, `rate_window` | Password and token hashing, the TOTP step, failed sign-in limits, an in-memory rate window |
| `errors`, `error_reporting`, `openapi_responses` | Error bodies pinned to the contract, `report_error`, the shared `responses=` fragments |
| `deploy_checks`, `spa` | What `APP_ENV=production` refuses to start with; the SPA mount with its client-route fallback |
| `security_headers` | `SecurityHeadersMiddleware`: `nosniff`, `Referrer-Policy`, a `Content-Security-Policy` with `frame-ancestors 'none'`, `X-Frame-Options`, and HSTS with `APP_ENV=production`, on every response that doesn't set its own. Widened by `CSP_<DIRECTIVE>` settings or `csp_extra=`; `content_security_policy()` is the policy. Also refuses cross-site writes that carry the sign-in cookie (`cross_site_writes=True` turns that off) |
| `accounts` | Retiring an account: `disable_user`/`enable_user` (`users.disabled_at`, respected by sign-in, sessions, AI chats' tokens and reminders), `remove_user` with the app's `register_user_removal` handlers, refusing (`StillReferenced`) while a foreign key still points at the account |
| `read_keys`, `read_keys_models` | Read keys: another app's server reading the API as a user, `Authorization: Bearer rk_…`, GET and HEAD only, off unless `READ_KEYS_ENABLED`; a key made with `--only <path>` reads those paths and none other. `register_scopes(app, {name: [(method, path), …]})` names routes a key made with `--scope <name>` opens, writes included, and nothing else; `scope_routes(app)` lists them. `get_current_user` takes one when no session cookie is sent; `create_read_key`/`revoke_read_key` (and the scripts of those names), `ReadKey` (`read_keys`, on `SQLModel.metadata` only once used). Wrong keys count in the sign-in limits |
| `routers.auth` | `router` (login, the TOTP step, logout, me), `register_router` (`POST /auth/register`) and `password_router` (`POST /auth/password`), with `get_current_user` |
| `routers.environment`, `routers.client_errors`, `routers.oauth` | `GET /environment`, `POST /client-errors`, AI chats' OAuth sign-in (off unless `MCP_ENABLED`) |
| `mcp`, `mcp_tools`, `routers.mcp` | AI chats' tools: `McpEntity` and `ListArgs` for an app's entities, `register_entities` (checked by `check_entities`; `long_text_min_length` opt-in refuses a long text left out of `text_edits`), the tools generated from them, and `/mcp` itself (off unless `MCP_ENABLED`). Also `register_instructions` (the app's server instructions, after the built-in ones written from the entities) and `register_answer_note` (text appended to answers), and `McpEntity.description`, `aliases` (old page paths an address still resolves under, never handed out), `nested_paths` (the app's address for a record under its parent, `/tasks/{taskId}/pages`, its parent checked against the record; `address_nested` to hand it out), `text_edits` (the `edit_text` tool), `history` (the read-only `history` tool: a record's logged changes, behind the app's own check) and `titles` (the titles of many records in one call, for an entity whose records live in another app). An entity that can't reach its app raises `ToolError`: `search` answers from the rest and names it. Every write is a row in `audit_log`, with the chat's id |
| `audit` | The log of every write, a person's in the app and a chat's: `Audit` (`created`, `updated`, `deleted`, `restored`, each adding a row to the route's own session, saved by its commit), `get_audit` (a write route's dependency), `audit_dependency` (the same over an app's own session dependency, synchronous or not: "The write log over an app's own session" below), `snapshot` (a record as the API shows it), `chat_write` (the MCP tools' scope: one row per record a chat writes, with its id), `read_history` (a record's rows, newest first, as `Change`). A write made with a read key names it in `read_key`. Null `client_id` and `read_key` mean the app itself |
| `jobs`, `routers.jobs` | Jobs, on an interval (`every=`), at set times in a zone (`at=on_days("sun", "18:00", "America/Chicago")`, or any `recurrence.Recurrence`), or run only by hand (`every=None`): `register_job` (with `params=`, a pydantic model, and `keep=`, how long that job's runs are kept instead of `JOB_RUNS_KEEP_DAYS`), `start_jobs`/`stop_jobs` for the app's lifespan, one run at a time across processes; inside a run `params()`, `report()` (progress) and `log()`; each run kept with who started it (`user_id`) and its parameters; `GET /jobs`, `GET /jobs/{name}` and `POST /jobs/{name}/run`, with `allow_jobs` saying who may run a job by hand and read its runs' details (no one by default) |
| `push`, `reminders`, `routers.push` | Web Push and reminders: `send_push`, `config_problem()`, the `send-reminders` job (`reminders.register()`, or `register(model=...)` on the app's own table), `/push/*`. Needs the `push` extra (`cryptography`) |
| `recurrence`, `recurrence_models` | Repeating schedules: `Recurrence` (the contract's schema), `next_after`, `occurrences`, `next_after_completion`, `from_weekdays`/`as_weekdays`, a reminder's `step` and `done`; WKST, the day weeks start on, and `week_start_matters`; `RecurringReminderFields`, the columns a repeating reminder adds to the app's table. Its walk is checked against python-dateutil's rrule |
| `uploads` | Uploaded pictures, standard library only: `image_type(data)` (JPEG, PNG or WebP from the first bytes, else None), `read_upload(request, max_bytes)` (the raw body, a 413 `UploadTooLarge` past the limit), `image_response(data, content_type, file_id)` (served with `nosniff`, an inline `Content-Disposition` named from the id, `default-src 'none'; sandbox`, `same-origin`, a private immutable cache); `IMAGE_MAX_BYTES` is 10 MB. The template's `routers/files.py` uses them |
| `counts` | A count of related records as a column (cell pattern 20): `related_count(Child, Child.parent_id, Parent.id, *where, joins=...)`, one correlated scalar subquery to load as a `column_property`, select, filter or sort on, with the same condition as the list it links to; `count_order(count, Parent.name, Parent.id, descending=...)`, the `order_by` terms with the tiebreak always ascending. The foreign key's index stays in the app's migration |
| `crud` | Record helpers a router calls instead of copying them: `get_or_404` (another user's, a missing and a deleted record are one 404), `field_error`/`item_field_error` (one 422 on one field), `check_refs`/`check_item_refs` (the ids a write refers to exist, in scope and live), `check_unique` (trimmed, case-insensitive, among live records), `soft_delete`/`restore` (logged; `restore` a 409 when a `UniqueRule` value was taken); for a list, `scoped`, `live_or_deleted` and `page` (count, sort, unique tiebreak, page: `(items, total)`), with `sort_pattern` for the `sort` query. Each names its scope, `Owned(user)` or `Shared()`; none commits. The template's `routers/widgets.py` uses them |
| `versions` | Saves that don't overwrite: a record's `updated_at` as its version. `check_version` refuses an update built on an older one with a 409 (`VersionConflict`), `touch()` gives a write its new version, `pop_base_version` takes the sent one out of an update; `apply_text_change` makes a long text's change (`TextChange`, the save sent as the page goes) or raises the same 409, in place of `check_version` |
| `scripts.set_password`, `scripts.enable_totp`, `scripts.disable_totp`, `scripts.disable_user`, `scripts.enable_user`, `scripts.remove_user` | Run as `python -m foundation_backend.scripts.<name> <email>` from the app's `backend/` |
| `scripts.create_read_key`, `scripts.revoke_read_key` | `create_read_key <email> <label> [--only <path>]… [--scope <name>]…` prints a new read key once, limited to those paths, or made for those scopes of the app (`--app app.main:app`), when given; `revoke_read_key <label>` ends it |
| `scripts.generate_vapid_keys`, `scripts.send_test_push`, `scripts.check_jobs_live` | A VAPID key pair; one test notification to a user's devices; the jobs runner against a live Postgres (`check-backend-postgres.sh` runs it) |
| `scripts.check_deps` | `python -m foundation_backend.scripts.check_deps` from `backend/`: every requirement in `pyproject.toml` is in `../deps-allowlist.json`'s `python` list and pinned with `==`. The app's `scripts/verify.sh` runs it |
| `scripts.lock_deps` | `python -m foundation_backend.scripts.lock_deps` from `backend/`: writes `requirements-lock.txt`, everything the image installs, indirect dependencies included, at one version with its hashes (`--extra push` for an optional group, `--upgrade` for the newest of what isn't pinned). `--check`, which the app's `scripts/verify.sh` runs, fails when it no longer answers `pyproject.toml` or the venv differs. Needs the dev extra |
| `testing.signed_in` | `session_cookie`, to sign a test client in for real |
| `testing.audit` | `unlogged_write_routes(app)`: the app's own write routes that ask for neither `get_audit` nor a log built with `audit_dependency`, for a test that names the ones left out on purpose |
| `migrations/` | Reference copies of the Alembic revisions that create these tables; never run from here ([`migrations/README.md`](src/foundation_backend/migrations/README.md)) |

An app keeps everything else: its entities, models, routers and
migrations, its `McpEntity` list (`app/mcp_entities.py`), the jobs it
registers by name, and its `main.py`, which includes the package's
routers and starts its jobs.

## How an app uses it

`backend/pyproject.toml` pins it to the release the app is on, the same
version as its `@tristan2828/ui-foundation`:

```toml
dependencies = [
  "ui-foundation-backend==<version>",
  ...
]
```

The app's own modules re-export it, so `from app.models import User`
keeps working (the template's `app/config.py`, `db.py`, `models.py`,
`schemas.py`, `openapi_responses.py`, `security.py`, `errors.py`, `spa.py`
do this), and its `main.py` includes the routers it offers:

```python
from foundation_backend.routers import auth, client_errors, environment, oauth
from foundation_backend.security_headers import SecurityHeadersMiddleware

app.add_middleware(SecurityHeadersMiddleware)  # docs/deploy.md "Security headers"
app.include_router(auth.router, prefix="/api")
app.include_router(auth.register_router, prefix="/api")  # only if people make their own accounts
app.include_router(auth.password_router, prefix="/api")  # only if people change their own password
app.include_router(client_errors.router, prefix="/api")
app.include_router(environment.router, prefix="/api")
app.include_router(oauth.router)  # only with AI chats (MCP)
```

**`register_router` is separate on purpose.** An app where accounts are
made by whoever runs it leaves it out, with `/auth/register` out of its
`openapi.yaml` (the path is `x-optional`) and `LoginRoute
registerPath={null}`. Including `router` alone serves sign-in with no way
to make an account through the API.

**So is `password_router`** (`POST /auth/password`, a signed-in person
changing their own password). It checks the current password (a wrong one
is a 422 on `currentPassword` and counts against the sign-in limits, so
429s apply), applies the register rule to the new one, then ends every
other session of the account and any sign-in waiting for its TOTP code;
the session that asked stays. TOTP stays on. An app whose passwords only
the developer sets (`set_password`) leaves it and `/auth/password` out.

`DATABASE_URL` can be a connection string as a provider or a compose
file gives it: `postgres://` and `postgresql://` become
`postgresql+asyncpg://`, libpq's `sslmode` and `channel_binding` are
dropped from the query (asyncpg reads neither), and `sslmode`
(`require`, `verify-ca`, `verify-full`) sets `DATABASE_SSL`'s default. An
explicit `DATABASE_SSL` wins; with neither, SSL is off. So the scripts run
as `python -m foundation_backend.scripts.<name>` against any of those URLs,
with no wrapper of the app's own.

A setting the package reads is changed at runtime (a test's
`monkeypatch`) on `foundation_backend.config` or on the module that
imported it, never on the app's re-export, which is a copy.

### The write log over an app's own session

An app whose routes use the package's `get_session` uses `get_audit` and
needs nothing here. An app builds its own log when it keeps a session of its
own, such as synchronous code it carries, on its own engine and connection
pool: a write and its `audit_log` row are saved together only when both are
in the session that commits.

```python
from foundation_backend.audit import Audit, audit_dependency

get_engine_audit = audit_dependency(get_engine_session)  # the app's own session dependency

@router.post("/turns")
def play(session: Session = Depends(get_engine_session), audit: Audit = Depends(get_engine_audit)) -> TurnOut:
```

- **Add the row before the route's commit**, as with `get_audit`:
  `session.flush()`, then `audit.created(...)`, then `session.commit()`. A
  rollback drops both. A row added after the last commit is never saved.
- `session_dependency` gives a SQLAlchemy or SQLModel `Session` or
  `AsyncSession`, on the database that holds `audit_log` and `users`.
- The route takes its session as `Depends(get_engine_session)` too, so
  FastAPI hands both the same one. With `scope="function"` or
  `use_cache=False` it would be a second session; an app that needs such a
  scope passes `audit_dependency` a function that takes the session that
  way and returns it.
- Outside a route, `Audit(session, user)` takes either kind of session. In
  a route a read key's scope opens, one built by hand logs the key's write
  as the person's own: pass the key's label
  (`Audit(session, user, getattr(request.state, "read_key_label", None))`),
  or use `get_audit`.
- `unlogged_write_routes(app)` counts a route that asks for it as logged.

Upgrading: bump the pin with the npm package, run the migrations the
[changelog](https://github.com/Tristan2828/ui-foundation/blob/main/CHANGELOG.md)
names for that release, then `npm run verify:backend`
([`docs/consuming.md`](https://github.com/Tristan2828/ui-foundation/blob/main/docs/consuming.md)).

## In this repo

`template/backend/` depends on `ui-foundation-backend` unpinned. Install
both editable **in one pip call**, so the dependency resolves to this
folder and never to PyPI, with [`requirements-lock.txt`](requirements-lock.txt)
as constraints, so every other distribution is the version CI tested:

```bash
cd template/backend
python -m venv .venv
.venv/Scripts/python -m pip install -c ../../packages/backend-foundation/requirements-lock.txt \
  -e ../../packages/backend-foundation -e ".[dev]"   # .venv/bin/python elsewhere
```

`scripts/verify.sh` starts with `scripts/check_lock.py`: the venv must hold
exactly the lock's versions, so a transitive that floats fails here rather
than in a request. A bump in either `pyproject.toml` updates the lock in the
same change (its header says how); Dependabot's pip updates cover both.

`template/backend/requirements-lock.txt` is the other lock: what a new
app's image installs, hashed. Here it leaves `ui-foundation-backend` out
(it is installed from this folder; `create-app.sh` adds the release's own
entry) and takes its versions from this one. After changing this one, or
either `pyproject.toml`, in `template/backend`:

```bash
.venv/Scripts/python -m foundation_backend.scripts.lock_deps \
  --constraint ../../packages/backend-foundation/requirements-lock.txt
```

The template's `verify.sh` fails while the two disagree.

`template/backend/scripts/dev.sh` and the cloud session hook do this.
Installing `template/backend` on its own would pull the published version
(or fail before the first release), and its tests would run against code
that isn't this commit's.

`npm run verify:backend` (repo root) runs this package's gate,
`scripts/verify.sh` (mypy strict, then pytest over SQLite against
`tests/minimal_app.py`, an app made of the package alone), then the
template's. On its own: `cd packages/backend-foundation && pytest`.

## Releasing

`.github/workflows/release.yml` builds it (`build-py`, with the release's
version written into `pyproject.toml`) and publishes it to PyPI by trusted
publishing (`publish-py`), beside the npm package, before tagging. The
committed version in `pyproject.toml` is a floor, like
`packages/ui-foundation/package.json`'s; keep the two the same.
