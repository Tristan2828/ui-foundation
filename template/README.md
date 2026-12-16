# UI Foundation App

A database-backed app built on
[`@tristan2828/ui-foundation`](https://github.com/Tristan2828/ui-foundation):
the shared primitives, table and form composites, auth and design tokens
come from the package; everything in `src/` is this app's own. It starts
with a demo entity, Widgets, to copy from and then delete.

## Run it

```bash
npm install
npm run dev            # http://localhost:5180, on mock data (MSW) — no backend needed
npm run verify         # the full gate: codegen, conventions, types, lint, unit tests, Playwright
npm run verify:fast    # the inner loop, no Playwright
```

The mock API signs you in automatically. Against the real backend:

```bash
cp backend/.env.example backend/.env    # local Docker Postgres by default
bash backend/scripts/dev.sh             # Postgres + venv + migrations + API on :8000
VITE_API=real npm run dev               # in another shell: proxies /api to the backend
```

Log in with the seeded dev user, `dev@example.com` / `dev-password-123`.
On the local database `dev.sh` also writes the Widgets demo's rows
(`backend/scripts/seed_demo.py`), once; they aren't in the migrations,
which run in production too.
The local Postgres (`docker-compose.yml`) listens on `127.0.0.1:5432`
only, so other machines on the network can't reach it with the password
in that file. Its database, user and compose project are named for the
app, so another app's on the same machine is never this one's.
`npm run db:status` says whose container has the port (this app's, or
which other one), and `npm run db:down` stops this app's, keeping its
data; another's is named and left running.
Deploying: [`docs/deploy.md`](docs/deploy.md) (with `APP_ENV=production`
the backend refuses to start while that password still works). A real
database: hosted ([`docs/cloud-postgres.md`](docs/cloud-postgres.md)) or on
a server you run ([`docs/home-lab-postgres.md`](docs/home-lab-postgres.md)). Build for
production with `npm run build:real` — a plain `npm run build` bundles the
mock API.

## Working on it

- **Rules** for people and AI agents alike: [`AGENTS.md`](AGENTS.md). Its
  first block is the foundation's and is synced; this app's notes go below it.
- **Adding an entity:** write its plan in `docs/entities/<entity>.md`, then
  follow [`docs/foundation/add-an-entity.md`](docs/foundation/add-an-entity.md)
  (`/new-entity <Name>` in Claude Code).
- **Upgrading the foundation:** follow
  [`docs/foundation/upgrading.md`](docs/foundation/upgrading.md).
- **The backend** (`backend/`) is a FastAPI + SQLModel reference
  implementation of `openapi.yaml`, copied in with the template and yours
  from then on. A new entity's backend side is written by hand against the
  spec, following `backend/app/routers/widgets.py`;
  `npm run verify:backend` fails until it conforms. Every table and column
  it adds gets a `COMMENT ON` in its migration
  (`backend/migrations/versions/0005_schema_comments.py`);
  `scripts/check-backend-postgres.sh` fails on one without.
