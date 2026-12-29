# Deploying

The shape this foundation is built for: one process. FastAPI serves the API
under `/api` and the built SPA at `/` (`foundation_backend.spa`, from the backend's `ui-foundation-backend` package), so the app is
same-origin, needs no CORS, and uses a plain session cookie. Database setup
is in [`cloud-postgres.md`](cloud-postgres.md) (hosted) or
[`home-lab-postgres.md`](home-lab-postgres.md) (a server you run).

## Checklist

Do these in order. Steps 1 and 3–5 are enforced: with `APP_ENV=production`
the backend refuses to start until they're done (`foundation_backend.deploy_checks`).
Step 6 is a decision only you can make.

1. **Build the frontend with `npm run build:real`** — never plain
   `npm run build`. `VITE_API` is baked in at build time (`src/main.tsx`),
   so a plain build ships MSW and the deployed app serves mock data instead
   of calling the backend. `build:real` uses Vite's `real` mode
   (`.env.real`), which leaves MSW out of the bundle entirely. FastAPI
   serves `dist/` from `STATIC_DIR`. The build writes
   `dist/build-info.json` (the foundation's Vite plugin, `vite.config.ts`),
   and production refuses to start when it's missing or says `"mock"`.
   Set `BUILD_COMMIT` and `BUILD_PR` for this build too ("Which build is
   live" below).
2. **Migrate:** `cd backend && .venv/Scripts/python -m alembic upgrade head`
   against the production `DATABASE_URL`. On a fresh database, set
   `SEED_USER_EMAIL`/`SEED_USER_PASSWORD` to real values *before* this
   runs — migration `0002` seeds that account once, at migration time.
3. **Change any published default password.** If the seed account was
   created with the default (`dev-password-123`, printed in the README):
   `cd backend && .venv/Scripts/python -m foundation_backend.scripts.set_password <email>`
   (prompts twice; or pipe the password in twice). This also ends that
   account's sessions.
4. **Serve over HTTPS and set `COOKIE_SECURE=true`**, so the session cookie
   is never sent over plain HTTP.
5. **Leave `DATA_LABEL` unset.** It names data that isn't production's
   (`dev`, `local`), and the app shows it in a banner on every screen. A
   `backend/.env` copied from local development carries one.
6. **Decide whether anyone may make an account.** The template includes
   `register_router`, so anyone who finds the app can sign up, and an
   account made that way can upload pictures, render voice lines and see
   every job's schedule. The limits behind that are on by default
   (`REGISTER_MAX_PER_IP`, `FILES_MAX_MB_PER_USER`,
   `VOICE_RENDERS_PER_USER_PER_HOUR`; "Sign-in limits", "Pictures" and
   "Spoken cues" below), and running jobs is no one's until the app says
   ("Scheduled jobs"). For an app only you and people you invite use,
   close sign-up: remove `app.include_router(auth.register_router, ...)`
   from `app/main.py`, `/auth/register` from `openapi.yaml`, and pass
   `registerPath={null}` to `LoginRoute`; make each account with the
   seed or a script instead.
7. **Set `APP_ENV=production`.** Start the app; if it refuses, the error
   lists exactly what's left. `production` and `development` are the only
   values: anything else (`prod`, `Production`) refuses to start, in any
   environment.

## Installing the backend

`backend/requirements-lock.txt` lists everything the running backend
needs, indirect dependencies included, each at one version with its
hashes. Install that, never `pip install ./backend`, which takes the
newest indirect dependencies of the day. In a Dockerfile, on a Python
image (`python:3.11-slim`):

```dockerfile
WORKDIR /app
COPY backend/requirements-lock.txt backend/requirements-lock.txt
RUN pip install --no-cache-dir --require-hashes -r backend/requirements-lock.txt
COPY backend backend
```

The app itself isn't installed: run `alembic upgrade head` in `backend/`,
and `uvicorn --app-dir backend app.main:app`.

After changing a dependency in `backend/pyproject.toml`, write the lock
again and commit it (`docs/foundation/upgrading.md`, step 2, has the
commands). `npm run verify:backend` fails while it is stale. An image
that needs an optional group (`push`) locks it once with
`python -m foundation_backend.scripts.lock_deps --extra push`; the file
remembers it.

## Which build is live

The sidebar's footer names the build that's running: `Version 3655449 ·
PR #139`, linking to the PR, or to the commit when there's no PR. The
values are read at build time by the foundation's Vite plugin
(`buildInfo()` in `vite.config.ts`) from three variables, and also land
in `dist/build-info.json`:

| Variable | |
|---|---|
| `BUILD_COMMIT` | the commit being built. Unset or empty: no version entry |
| `BUILD_PR` | the PR's number, when the build comes from one |
| `BUILD_REPO_URL` | the repository's web address, `https://github.com/<owner>/<app>`. Or set `repoUrl` once in `vite.config.ts`. Without either, the commit shows unlinked |

In development (`npm run dev`) nothing is shown. Building in GitHub
Actions:

```yaml
- run: npm run build:real
  env:
    BUILD_COMMIT: ${{ github.event.pull_request.head.sha || github.sha }}
    BUILD_PR: ${{ github.event.pull_request.number }}
    BUILD_REPO_URL: ${{ github.server_url }}/${{ github.repository }}
```

A push to `main` from a merged PR has no PR number in its event; to name
the PR there, look it up first
(`gh pr list --state merged --search "$GITHUB_SHA" --json number -q '.[0].number'`)
or leave it, and the entry links to the commit. In a Dockerfile, the
same as build args, set before the build step:

```dockerfile
ARG BUILD_COMMIT=""
ARG BUILD_PR=""
ARG BUILD_REPO_URL=""
ENV BUILD_COMMIT=$BUILD_COMMIT BUILD_PR=$BUILD_PR BUILD_REPO_URL=$BUILD_REPO_URL
RUN npm run build:real
```

`docker build --build-arg BUILD_COMMIT=$(git rev-parse HEAD) --build-arg BUILD_PR=139 .`

**Which schema it migrates to.** With `alembic` (the template passes
`backend/migrations/versions`), `build-info.json` also says `schema`: the
head revision, read from the migration files. A live site whose
`/build-info.json` names the latest revision was built from those
migrations, so with `alembic upgrade head` run before the app starts, it
proves the deploy migrated. Two heads (a branch nobody merged) fail the
build, as `alembic upgrade head` would refuse them. A Docker build stage
that builds the frontend needs `backend/migrations/versions` copied in
before `npm run build:real`.

Anything else a build should say about itself goes in `extra`, a function
whose fields are merged into the file:
`buildInfo({ extra: () => ({ region: process.env.REGION ?? null }) })`.
It can't set the plugin's own fields (`api`, `commit`, `pr`, `builtAt`,
`schema`); the build fails if it tries.

The build's commit also suits `VITE_RELEASE` and `RELEASE` ("Error
reporting" below), so a report and the sidebar name the same build.

## Sign-in limits

`POST /api/auth/login` counts failed attempts in the database
(`login_failures`, `foundation_backend.login_limits`), so the counts survive a
restart and hold across worker processes. Over either limit it answers
**429** with `Retry-After` (seconds), and the login screen says so and holds
its button until then. The check runs before the password is checked, so an
answer over the limit says nothing about the password.

| Setting | Default | |
|---|---|---|
| `LOGIN_MAX_FAILURES_PER_IP`, `LOGIN_IP_WINDOW_SECONDS` | 10 in 900 (15 minutes) | one source guessing many passwords or accounts |
| `LOGIN_MAX_FAILURES_PER_ACCOUNT`, `LOGIN_ACCOUNT_WINDOW_SECONDS` | 20 in 3600 (1 hour), from any IP | one account guessed from many IPs |
| `REGISTER_MAX_PER_IP`, `REGISTER_IP_WINDOW_SECONDS` | 5 in 3600 (1 hour), made or refused | one source making accounts (`POST /api/auth/register`, when the app includes it) |

A session starting clears that account's failures, never the IP's: signing
in to an account of one's own doesn't reset the count for guessing at
another's. A wrong email counts the same as a wrong password, and the
table stores a hash of the email, never the address. A client address
longer than the table's 64 characters (a header the client wrote) is
kept as its hash.

The sign-up limit is counted in each worker's memory, as the AI chats'
limits are: a restart forgets it, and with several workers each counts its
own. Each try costs a deliberately slow password hash, which runs before
the request takes a database connection.

- **The lockout trade-off.** Anyone who knows an email can fail on purpose
  and lock that account out for up to its window (an hour by default).
  That's the usual price of a per-account limit; the window is what keeps
  it short. Lower it if a lockout costs more than guessing does.
- **Behind a proxy, uvicorn must trust it**, or every request appears to
  come from the proxy and the per-IP limit becomes one limit for everyone:
  `uvicorn app.main:app --proxy-headers --forwarded-allow-ips=<the proxy's IP>`
  (or `FORWARDED_ALLOW_IPS`). Only list the proxy itself: whoever can reach
  uvicorn directly can otherwise send any `X-Forwarded-For` they like.
- **Behind a CDN or tunnel that appends to `X-Forwarded-For`** (Cloudflare and
  `cloudflared`, most CDNs), uvicorn takes the left-most address, which the
  client wrote, so it can pick its own per-IP key and step around that limit
  (the per-account limit still holds). Set `CLIENT_IP_HEADER` to a header
  the provider always overwrites with the address it saw, e.g.
  `CLIENT_IP_HEADER=CF-Connecting-IP` (Cloudflare), `True-Client-IP`,
  `Fly-Client-IP`. The per-IP key is then that header's value, falling back
  to the usual address when it's missing. **Set it only if every request
  reaches the app through that proxy.** If the app can be reached another
  way (a published port, another proxy, a hostname that skips the CDN), the
  client can send the header itself and choose its key again, which is worse
  than the default. Unset, it's ignored.
- A rate-limit rule at a CDN or proxy in front still helps, but the
  backend doesn't rely on it.

## Caching and a deploy that doesn't show

The SPA mount (`foundation_backend.spa.SPAStaticFiles`, 4.118) tells
browsers how long to keep each file, so a deploy shows on the app's next
launch, a phone's Home Screen app included:

| Path | `Cache-Control` | Why |
|---|---|---|
| `/assets/*` (Vite's hashed build files) | `public, max-age=31536000, immutable` | a new build gives them new names |
| `index.html`, also for every client route (`/widgets/3`) | `no-cache` | kept, but checked with the server (by ETag) before every use |
| everything else it serves: `manifest.webmanifest`, `push-sw.js`, icons, `favicon.svg`, `build-info.json`, `public/` | `no-cache` | same names in every build |

A 404 (a missing file, under `/assets/` too) has no `Cache-Control`.
API routes are untouched. Nothing to configure: it's the package's
default.

**A CDN or proxy in front** (Cloudflare, a reverse proxy with caching
on) must respect the origin's `Cache-Control` for these paths. In
particular it must not cache `/` or a client route as HTML on its own
rules ("Cache Everything" with an edge TTL, say), or every phone gets
the old `index.html` from the edge however the app answers. It may cache
`/assets/*` freely. After changing a CDN's rules, purge its cache once.

**If a deploy still doesn't show** on a device: check the live
`/build-info.json` (it should name the new commit), then the headers of
`/` from outside (`curl -sI https://<your-app>/`): `cache-control:
no-cache` should be there, and an `age` header or `cf-cache-status: HIT`
on `/` means the edge is caching the page. A device that kept an old
`index.html` from before 4.118 (no header, so a guessed lifetime) catches
up once that guess runs out; clearing the site's data fixes it at once.

## Security headers

Every response the backend sends (the SPA, `/api/*`, the OAuth and MCP
routes) gets these from `foundation_backend.security_headers.SecurityHeadersMiddleware`
(`app.add_middleware` in `app/main.py`), unless the response sets the
header itself (the OAuth consent page and served pictures keep their
stricter ones):

| Header | Value |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Content-Security-Policy` | `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'` |
| `X-Frame-Options` | `DENY` |
| `Strict-Transport-Security` | `max-age=31536000`, only with `APP_ENV=production` |

So no other site can frame a signed-in page, and an injected script can't
load code or send data anywhere but the app itself.

**When the app uses an outside host** (pictures from another service, an
API called from the browser, a web font), widen the policy rather than
replace it. One setting per directive, space- or comma-separated, each
adding to the defaults:

| Setting | Adds to |
|---|---|
| `CSP_IMG_SRC` | `img-src`: `CSP_IMG_SRC=https://images.example.com` |
| `CSP_CONNECT_SRC` | `connect-src`, for `fetch` to another origin |
| `CSP_FONT_SRC`, `CSP_STYLE_SRC`, `CSP_SCRIPT_SRC`, `CSP_MEDIA_SRC`, `CSP_FRAME_SRC`, `CSP_WORKER_SRC` | those directives |
| `CSP_FRAME_ANCESTORS` | replaces `'none'`, for an app meant to be framed by a named site; `X-Frame-Options` is then left off |

Or in code, where the hosts belong to the app rather than the deployment:
`app.add_middleware(SecurityHeadersMiddleware, csp_extra={"img-src": ["https://images.example.com"]})`.
Change `e2e/content-security-policy.txt` to the new policy too:
`e2e/csp.spec.ts` loads the screens under it and fails on any violation,
and `backend/tests/test_security_headers.py` checks the file against what
the backend sends.

**A violation shows in the browser's console** as "Refused to load …
because it violates the following Content Security Policy directive". The
directive it names is the setting to widen.

**Writes from another site are refused.** The same middleware answers 403
to a request that changes something (any method but GET, HEAD, OPTIONS),
carries the sign-in cookie, and that the browser marks as sent from
another site (`Sec-Fetch-Site: cross-site` or `same-site`, which includes a
sibling subdomain). The app's own pages send `same-origin`. An app whose
pages are served from another origin than its API turns it off with
`app.add_middleware(SecurityHeadersMiddleware, cross_site_writes=True)`.

**Turning parts off:** `CSP_ENABLED=false` for a proxy that sets its own
policy (or keep both: a browser applies each); `HSTS_MAX_AGE=0` for a proxy
that sends HSTS. `nosniff`, `Referrer-Policy` and `X-Frame-Options` are
always sent.

Zod 4 checks once whether it may compile code with `Function`, which the
policy forbids; `src/lib/zod-jitless.ts` (imported first in `main.tsx`)
turns that off so the console stays clean.

## Behind a sign-in proxy

An identity-aware proxy with its own sign-in in front of the whole app
(Cloudflare Access, say) needs nothing from the app. When its session
lapses while a page is open, the app's requests get the proxy's login page
or a redirect instead of JSON; the foundation turns that into "Sign-in
expired" with a **Sign In Again** button that reloads the page, so the
proxy's sign-in runs (`docs/foundation/add-an-entity.md` "Behind a
sign-in proxy"). The app's own sign-in still runs after it, as usual. If
the proxy can answer scripts with a 401 instead of a redirect (Cloudflare
Access does for requests carrying `X-Requested-With`, which the app
sends), either is fine. AI chats need some paths let through: see "AI
chats" below.

## Pictures

Uploaded pictures (`POST /api/files`, a widget description's Image tool)
are kept in Postgres: a `files` row each and its bytes in
`file_contents` (migration `0018`). So there is no volume or bucket to
set up, and the database's own backup covers them; a restore brings the
pictures back with the rows that point at them. Size the database for
them: a picture the browser shrank is a few hundred kilobytes, one sent
whole up to 10 MB.

- **A proxy in front of the app must let a 10 MB body through.** The
  backend refuses one over 10 MB itself (a 413 the app shows); a proxy
  with a smaller limit refuses first with its own page, which the app
  can only call a failed upload. nginx's `client_max_body_size` defaults
  to 1 MB: set `client_max_body_size 11m;`. Caddy, Cloudflare's free plan
  (100 MB) and most platforms' defaults are already larger.
- **Each user may store `FILES_MAX_MB_PER_USER` in all** (500 MB by
  default). Past it an upload is refused with "You've used your 500 MB of
  uploads.", so one account can't fill the database.
- **Nothing is deleted.** A picture removed from a text, or whose record
  was deleted, stays (a deleted record can be restored with its
  pictures). Clearing out pictures nothing points at is not built yet.
- **Served behind the session**, only to the account that uploaded it,
  with headers that stop the browser running anything in it
  (`foundation_backend.uploads`). Don't put the `/api/files/` paths
  behind a CDN cache: the responses are `Cache-Control: private`.

## Two-step sign-in (TOTP)

An account can require a code from an authenticator app after its password
(RFC 6238, any authenticator app; `foundation_backend.totp`). It's per account,
off until turned on, and these apps create accounts with a script, so it's
turned on with one too:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.enable_totp person@example.com
```

It prints the `otpauth://` URI (paste it into a QR code generator, or into
the app) and the secret to type in by hand, then asks for one code from the
app. Only a right code turns TOTP on, so a mistyped secret can't lock the
account. It then prints **ten recovery codes, once**: each signs in once in
place of a code. Keep them somewhere other than the phone. Running it again
replaces the secret and the codes. `TOTP_ISSUER` names the account in the
app.

Signing in then takes the password, then the code. Between the two, no
session exists: the server holds a pending sign-in for
`PENDING_LOGIN_TTL_SECONDS` (5 minutes) with `PENDING_LOGIN_MAX_TRIES` (5)
wrong codes, after which it starts again from the password. Wrong codes
also count toward the sign-in limits above, and a right password alone
never clears them, so a known password doesn't buy more guesses at codes.

**Lost the phone and the recovery codes:** the way back in is
`python -m foundation_backend.scripts.disable_totp <email>`, run by whoever has the server. The
password alone signs in afterwards.

**Encrypt database backups.** A TOTP secret has to be readable to check a
code, so it's stored as is (`users.totp_secret`), and a database dump
contains every secret. Treat dumps like the secrets they are: encrypted
before they leave the server (restic, as in
[`home-lab-postgres.md`](home-lab-postgres.md)). Encrypting the column
itself with a key from the environment would need a crypto dependency; it's
in `DEFERRED.md` as a decision, not a default.

## Retiring an account

When someone leaves or an account is compromised, **disable it**:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.disable_user <email>
```

It stamps `users.disabled_at` and ends the account's sessions, a sign-in
waiting for its code, and AI chats' connections. From then on its sign-in
gets the same 401 as a wrong password (and counts toward the sign-in
limits), a session or token of it is refused, and reminders aren't sent
to it. Its rows stay, so shared records still show who made them; read
`disabled_at` to show a disabled account differently. `enable_user
<email>` lets it sign in again. Both exit 1 when no account has that email.

**Removing** deletes the account, for when its rows should go too:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.remove_user <email>
```

The package deletes its own rows of the account (sessions, recovery codes,
OAuth connections, push devices). The app's own rows are the app's
choice: register a handler that reassigns, anonymises or deletes them, run
in the same transaction just before the account goes:

```python
from foundation_backend.accounts import register_user_removal

@register_user_removal
async def remove_widgets(session: AsyncSession, user: User) -> None:
    await session.exec(delete(Widget).where(col(Widget.owner_id) == user.id))
```

`remove_user` imports `app.main` first, so a handler in any module
`main.py` imports is found (`--import <module>` names another). While any
row still references the account through a foreign key, it refuses,
changes nothing and lists the tables. A foreign key with `ON DELETE
CASCADE` or `SET NULL` takes care of itself; give each of the app's own
foreign keys to `users.id` the `ON DELETE` it means. The template has none
for `widgets.owner_id`, so its accounts with widgets are disabled, not
removed, until it registers a handler.

## Read keys

A read key lets **another app's server read this app's API as one of its
users**: it sends `Authorization: Bearer rk_…` on its requests instead of
a session cookie. A key reads and never writes, unless it was made for a
scope ("A key that may write" below), and it never signs in. Off
until the app sets `READ_KEYS_ENABLED=true`; with it off a Bearer header is
ignored.

Make one for the account whose records the other app reads, labelled with
what it's for:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key <email> "<label>"
```

**For another app's server, make a key limited to what it reads.** Each
`--only <path>` (repeat it for more) lets the key read that path and the
ones under it, and nothing else:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key <email> "<label>" --only /api/media/shows
```

A key with no `--only` reads every record its account can, so one leaked
from the other app opens all of them; a limited one opens only its list.
A path matches by whole segments: `/api/media/shows` opens
`/api/media/shows` and `/api/media/shows/3`, never
`/api/media/shows-private`. The paths are kept in `read_keys.only_paths`.
A limit is set when the key is made; to change one, revoke the key and
make another.

### A key that may write

An app that lets another app's server write names a **scope** in its code:
a name, and the routes it opens, each with its method and its path as the
app serves it. In `app/main.py`, after the last `include_router`:

```python
read_keys.register_scopes(app, {
    "notes": [
        ("GET", "/api/notes"),
        ("GET", "/api/notes/{note_id}"),
        ("PATCH", "/api/notes/{note_id}"),
    ],
})
```

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key <email> "<label>" --scope notes
```

- **The key opens those routes and nothing else,** reads included. Give
  `--scope` more than once for several; it doesn't go with `--only`.
- **The route the request matched is compared,** never the address's text.
  Name each method: a `GET` doesn't bring its `HEAD`.
- **A route the app doesn't have stops the app at start,** and so does a
  sign-in, `/mcp` or OAuth route in a scope.
- **A scope changes with a deploy,** for every key made for it, with no new
  key. A key can't gain a scope: make another. A scope taken out of the
  code opens nothing.
- **Removing a scope, revoke its keys too, and never reuse its name.** The
  key holds the name alone, so one left in use would open whatever routes
  the name is given later.
- **Don't also mount a scope's router** (`app.mount("/x", router)`): the key
  would open it there too. `register_scopes` refuses a mount made before
  it is called.
- **Rolling back:** `ui-foundation-backend` 6.76.0 or later refuses a scoped
  key everywhere. An older one lets it read every path its user can, so
  revoke scoped keys or set `READ_KEYS_ENABLED=false` first.
- **An app that registers no scope can't make a key that writes.**
- **`audit_log.read_key` names the key** (its label) on every row a write
  made with it logged, so a route in a scope asks for the log
  ("AI chats (MCP)", "The log").
- **Test what a key opens:** walk the app's routes and compare with
  `read_keys.scope_routes(app)`, or with a list written in the test.

It prints the key once: put it straight into the other app's settings
(a secret, never in a repo). Only its sha256 is kept (`read_keys`), so it
can't be shown again; a lost key is revoked and a new one made. A label is
used once, revoked keys included. End a key with:

```bash
cd backend && .venv/Scripts/python -m foundation_backend.scripts.revoke_read_key "<label>"
```

What a key gets, enforced in `get_current_user`:

| Request | Answer |
|---|---|
| `GET` or `HEAD` with a good key, no session cookie | As its user. `read_keys.last_used_at` is written, at most once a minute |
| Any other method with a good key made for no scope | 403, "Read keys can only read" |
| A key made with `--scope`, on a route and method its scopes name | As its user, writes included |
| A key made with `--scope`, anywhere else, reads included, or once the app no longer registers its scope | 403, "This key can't use this route" |
| A key made with `--only`, on a path outside its list | 403, "This read key can't read this path" |
| A key made with `--only`, on a path written so it could mean another: a `.` or `..` segment, a double slash, or a `%` or `\` left once the server has decoded it | 403, the same: such a key never guesses which path was meant. A trailing slash is the same path, and an encoded letter reads as the letter |
| A wrong or revoked key, or one of a disabled account | 401, as no session is |
| `/auth/*`, `/mcp`, `/oauth/*`, `/.well-known/*` (with or without `/api`) | 401: a key never signs in or opens AI chats' sign-in |
| A session cookie as well | The cookie decides, as if no key were sent |

**Wrong keys count in the sign-in limits** ("Sign-in limits"): each one is
a failure from the client's IP, as a wrong password is, and over
`LOGIN_MAX_FAILURES_PER_IP` that IP gets a 429 for keys and passwords
alike until the window frees. A key names no account, so the per-account
limit isn't touched. A good key doesn't clear the count.

The other app reaches this one best over a private network (the two
containers on one Docker network), not through a public tunnel, so the
key never crosses the internet. `remove_user` deletes an account's keys;
`disable_user` leaves them, refused while the account is disabled.

## AI chats (MCP)

Off by default. With **`MCP_ENABLED=true`** the backend lets an AI chat
(Claude on the web, phone, desktop or CLI, or any client that speaks the
Model Context Protocol) read and write the app's records, the way a
note-taking tool's own connector does: paste a record's link into the chat
and it reads it; ask it to change something and it writes back. Off, every
address below answers 404.

- **Turn it on:** `alembic upgrade head` (migration `0011`), then set
  `MCP_ENABLED=true` and **`MCP_PUBLIC_URL`** to the app's public https
  address with no path (`https://app.example.com`). Behind a proxy the app
  can't know that address, so `APP_ENV=production` refuses to start with MCP
  on and no https `MCP_PUBLIC_URL`.
- **Connect a chat:** in Claude, Settings → Connectors → add a custom
  connector with the address `https://app.example.com/mcp`. The chat
  registers itself, then opens the app's approval page. **Be signed in to the
  app in that browser first**; if you aren't, the page says so and links to
  `/login`, and you connect again afterwards. Approve, and the chat can use
  the tools. The approval page is behind the app's own sign-in, so its
  login limits and two-step sign-in apply.
- **What a chat can do:** `fetch` a record by its address
  (`/widgets/3`), `search` titles, `list` an entity with its filters, sort
  and paging, `create` and `update` a record, and `delete` and `restore`
  one that deletes softly. A chat acts as the user who
  approved, so it sees exactly that user's records. `create` and `update`
  run the entity's own router code, so the validation is the API's, and a
  refused field comes back to the chat as text. **`delete` only marks a
  record deleted** (`deleted_at`); `restore` brings it back, and `list`
  with `filters: {"deleted": true}` finds the deleted ones. It is marked
  destructive, so the chat asks before each call, and it takes one record
  per call. An entity that deletes for good (a row removed) gets no
  delete tool: leave `delete` and `restore` off its `McpEntity`.
  An entity is reachable only if it is listed in
  `backend/app/mcp_entities.py`; add each new entity there (its router
  functions, a title field, the fields shown in a list, the fields that
  point at other entities). A field only an importer or another script
  may write goes in its `script_only`: chats read it, and `create` and
  `update` refuse it (`docs/foundation/add-an-entity.md` "Fields only a
  script writes"). Its `description`, the long texts a chat edits in
  part (`text_edits`, the `edit_text` tool), the app's own server
  instructions (`register_instructions`) and a note appended to answers
  (`register_answer_note`) are in add-an-entity.md "What a chat is told
  about an entity" (4.71).
- **Addresses** are the records' pages in the app, so a link copied from
  a screen works as it is: `/widgets/3`, or the full link with the app's
  host. An entity whose pages sit under a section gives its `McpEntity` a
  `path`: with `path="/media/channels"`, a chat reads
  `/media/channels/3`, and every address the tools hand back (created,
  search, list) is that page. The API's own form (`/api/<entity>/<id>`)
  works too, so a copied request URL can be pasted; an API grouped by
  module gives the entity an `api_path` (`api_path="/api/media/channels"`
  reads `/api/media/channels/3`). An entity whose pages moved lists its
  old paths in `aliases` (`aliases=("/channels",)`): an old link still
  reaches the record, and every answer gives the new `path`
  (add-an-entity.md "Moving an entity's pages"). Two entities can't share
  a path, an alias or an API path; the backend refuses to start if they
  do.
- **The log:** every create, update (an `edit_text` included), delete and
  restore is a row in `audit_log`, whether a chat made it or a person in
  the app (`foundation_backend.audit`): the user, the chat (`client_id`;
  null for a write made in the app), the key another app's server wrote
  with (`read_key`, its label; null without one), the time, the entity and record, and
  the changed fields before and after (JSON, as the API names them; the
  whole record for a delete or restore). Nothing prunes it.
  `SELECT at, action, entity, record_id, client_id, before, after FROM audit_log
  ORDER BY id DESC LIMIT 20;` One record's history:
  `SELECT at, action, user_id, client_id, read_key, before, after FROM audit_log
  WHERE entity = 'widgets' AND record_id = <id> ORDER BY id;` Chats only:
  `WHERE client_id IS NOT NULL`. A write made in the app is logged in its
  own transaction; a chat's row for the record it acted on is written
  right after the change is saved, so a database failing between the two
  would leave that change unlogged.
  A chat reads one widget's history itself with the `history` tool
  (`McpEntity.history`; add-an-entity.md "What a chat is told about an
  entity"), so "who changed this, and when?" needs no SQL.
- **Ending a connection:** `DELETE FROM oauth_grants WHERE user_id = …`
  (or one `client_id`) ends it at once; the chat has to be approved again.
  A chat can also call `POST /oauth/revoke`. Access tokens last
  `MCP_ACCESS_TOKEN_TTL_SECONDS` (an hour); the refresh token behind them
  `MCP_REFRESH_TOKEN_TTL_DAYS` (30) and is replaced at every refresh. Any
  earlier refresh token of the connection, presented again, ends it.
- **Limits:** a chat is refused past `MCP_REQUESTS_PER_MINUTE` (120) on one
  connection, each message of a batch counted (in each worker's memory), at most `MCP_MAX_CLIENTS`
  (50) chats can be registered at once (ones never approved are dropped
  after a day, or after 15 minutes once the cap is reached, so a burst of
  registrations can't keep a real chat out), and registration and token
  requests are limited per client address.
- **Behind an access proxy** (Cloudflare Access, an identity-aware proxy,
  a VPN gateway): the AI provider's servers call `/mcp` and the OAuth
  addresses themselves, not through your browser, so a proxy that demands
  its own sign-in blocks them. Let these paths through without it (a
  bypass policy for the path, or the provider's published egress addresses,
  which its documentation lists and which change):
  `/mcp`, `/oauth/register`, `/oauth/token`, `/oauth/revoke`,
  `/.well-known/oauth-authorization-server` and
  `/.well-known/oauth-protected-resource` (and the same with `/mcp` after
  it). `/oauth/authorize` and `/login` are opened by *you* in a browser, so
  the proxy can keep protecting them. Nothing else changes: every request
  to `/mcp` still needs an access token this app issued.
- **Redirect addresses:** a chat may register only `https` addresses and
  `http` on `localhost`, `127.0.0.1` or `[::1]`, matched exactly. `/mcp`
  also refuses a browser request whose `Origin` isn't the app's own.

## Scheduled jobs

Work that runs every so often inside the app's own process: pulling from
an outside service, a nightly cleanup. A job is an async function that
gets a database session of its own and returns a short summary of what it
did (or None), registered once at import time, e.g. in the module that
defines it, imported from `app/main.py`:

```python
from datetime import timedelta
from foundation_backend.jobs import register_job

async def sync_feeds(session: AsyncSession) -> str | None:
    added = ...
    return f"{added} new"

register_job("sync-feeds", every=timedelta(minutes=15), run=sync_feeds)
# run_at_start=True: the first run soon after startup, not 15 minutes later.
# timeout=timedelta(minutes=5) is the default; a run past it fails.
# keep=timedelta(days=7): this job's runs are kept a week (JOB_RUNS_KEEP_DAYS otherwise).
```

A job takes `every=` (an interval), `at=` (set times, below) or
`every=None` (run only by hand, "A job run only by hand" below): one of
them, never two. `register_job` refuses both, or none.

**At set times:** `at=` runs a job on weekdays at a time in a time zone,
with no drift, instead of an interval:

```python
from foundation_backend.jobs import on_days, register_job

register_job("weekly-post", at=on_days("sun", "18:00", "America/Chicago"), run=post_week)
# on_days("mon,wed,fri", "07:30", "UTC"): several days. Any
# foundation_backend.recurrence.Recurrence works too (the 1st of the month,
# the last Friday, several times a day), the rules reminders use.
```

- Each run is due at the rule's next time, read in the zone: Sunday 18:00
  in Chicago is 18:00 there before and after a DST change. The wait is to
  that time, plus a jitter of a few seconds, never a span from the last
  run, so it doesn't drift.
- **Missed while the app was down:** one run soon after it starts,
  however many times were missed, then the rule's next time. A job with
  no run kept (just added) waits for its next time rather than running at
  startup; `run_at_start=True` runs it at startup too.
- Across processes it runs once per time: a tick skips when the job
  already started since the time came.
- `GET /api/jobs` shows its `everySeconds` as the span from its next time
  to the one after (a week for a weekly job).
- The zone comes from the system's time zone database, which a Windows dev
  machine has only with the `tzdata` package (`docs/foundation/reminders.md`).

- **When they run:** with **`JOBS_ENABLED`**, which is on by default with
  `APP_ENV=production` and off otherwise, so a dev server and the tests run
  a job only when asked. Each job waits `every` after its last run, plus a
  jitter (up to a tenth of `every`, at most a minute), so jobs started
  together don't fire on the same second. A restart keeps the schedule:
  the first wait is counted from the job's last run in `job_runs`, so a job
  that's due (or has no run kept) runs within its jitter of startup, and one
  that ran recently waits out the rest of `every`. A daily job still runs
  daily on an app redeployed several times a day.
- **One run at a time, once per interval, across processes.** On Postgres
  each run holds an advisory lock for the job. Another process (a second
  replica, a reload's overlap) skips rather than waits. A scheduled run
  also skips when the job started less than `every` ago anywhere. So with
  several replicas the job still runs about once per interval.
- **A failure never stops the schedule.** An exception, or the timeout, is
  logged, sent through `report_error` ("Error reporting" below, tagged
  with the job's name) and recorded; the next run comes on time.
- **What happened:** every run is a row in `job_runs` (started, finished,
  outcome `ok`/`failed`/`skipped`, the error, the job's summary, who
  started it and the parameters it ran with), kept
  `JOB_RUNS_KEEP_DAYS` (30), or the job's own `keep=`: a busy job's
  runs trimmed sooner, a job whose runs are a record kept longer. Each
  job's trim touches only its own rows. `GET /api/jobs` lists each job's schedule,
  whether it's running and its last run (skipped ones left out);
  `SELECT * FROM job_runs ORDER BY started_at DESC` shows everything.
- **Run one now:** `POST /api/jobs/<name>/run`, signed in, by an account
  the app allows (below; 403 otherwise). It starts in the
  background and answers 202 with the job running, or 409 if it already
  is. A run started by hand isn't held to the schedule. `GET
  /api/jobs/<name>` is one job, what a page polls while it runs.
- **Who may run a job, and read its runs:** no one, until the app says.
  A job runs with the whole database, and with sign-up open anyone can
  make an account. Say it once, beside the jobs, with
  `foundation_backend.routers.jobs.allow_jobs`:

  ```python
  from foundation_backend.routers.jobs import allow_jobs

  allow_jobs(run=lambda user, job: user.email == "me@example.com")
  # read= (who sees a run's log, error and parameters) is run's rule unless given.
  # any_signed_in_user, from the same module, is everyone signed in: only
  # for an app with sign-up closed.
  ```

  Everyone signed in still sees each job's schedule, whether it's running
  and how its last run ended; to anyone `read` doesn't allow, a run's
  `log` is `[]` and its `error` and `params` are null. A scheduled run
  needs no one's leave.
- **A run stopped by a restart** (a deploy mid-run) is recorded as
  `failed`, "Stopped when the app shut down.", with its log so far.

### A job run only by hand

Work too long for one request (an import of everything, rebuilding a
search index) that someone starts from a page: `every=None` is never
scheduled, even with `JOBS_ENABLED`. It can take parameters, checked
against a pydantic model, and say how far it has got and what it did:

```python
from typing import Literal
from pydantic import BaseModel
from foundation_backend import jobs

class ImportParams(BaseModel):
    scope: Literal["new", "all"] = "new"

async def import_items(session: AsyncSession) -> str | None:
    params = jobs.params()
    assert isinstance(params, ImportParams)
    items = await items_to_import(session, only_new=params.scope == "new")
    for done, item in enumerate(items):
        jobs.report(done, len(items), note=item.name)  # "Importing 34 of 90..."
        if not await import_one(session, item):
            jobs.log(f"FAILED {item.name}")
    jobs.report(len(items), len(items))
    return f"Imported {len(items)}."

jobs.register_job("import-items", every=None, run=import_items,
                  params=ImportParams, timeout=timedelta(hours=1))
```

- **Parameters:** `POST /api/jobs/import-items/run` with
  `{"params": {"scope": "all"}}`. They're checked before anything starts:
  a 422 in the validation envelope when they don't fit, or for a job that
  takes none. No body, or no `params`, is the model's defaults.
  `jobs.start_job(engine, job, params=...)` takes them too.
- **Progress:** `jobs.report(done, total, note)`. `GET /api/jobs/<name>`
  answers it as `progress: {done, total, note}` while the run goes (the
  package's `JobStatus` draws it), and null otherwise. It's kept in the
  process's memory: a run in another process shows `running: true` with
  no progress.
- **A log:** `jobs.log(line)`, kept with the run in `job_runs.log` and
  answered as `lastRun.log`, a list of lines. At most 2,000 lines are
  kept, and one more says how many were dropped. The summary stays the
  short line (500 characters); the log is the detail.
- `jobs.params()`, `jobs.report` and `jobs.log` do nothing outside a run
  (`params()` is None), so code a job shares with a script can call them.
- **Who started it, and with what:** a run started by
  `POST /api/jobs/<name>/run` keeps the signed-in user's id
  (`job_runs.user_id`, answered as `lastRun.userId`) and its checked
  parameters (`job_runs.params`, JSON, answered as `lastRun.params`). A
  scheduled run has no user and records its defaults; a job that takes
  no parameters records null. App code that starts a run for someone
  passes `jobs.start_job(engine, job, params=..., user_id=user.id)`.
- The log's column is the template's migration `0022_job_run_log.py`
  (the package's reference copy `foundation_backend/migrations/0019_job_run_log.py`),
  and the starter's and parameters' columns its `0023_job_run_starter.py`
  (the package's `foundation_backend/migrations/0020_job_run_starter.py`).

Not built in, by decision: cron expressions, queues, retries with
backoff, a separate worker process. A job that must retry does it inside
its own run.

## Reminders (Web Push)

Notifications at times users chose, reaching them with the app closed
(`docs/foundation/reminders.md`). Off by default; with it off `/api/push/*`
answers 404 and nothing else changes. To turn it on:

1. **Install the push extra** where the backend runs:
   `pip install -e ".[push]"` (PyCA's `cryptography`, with `cffi` and
   `pycparser`; prebuilt for Linux, macOS and Windows). An image installs
   it from the lock: `python -m foundation_backend.scripts.lock_deps --extra push`
   ("Installing the backend" above).
2. **Make the VAPID key pair, once:**
   `cd backend && .venv/Scripts/python -m foundation_backend.scripts.generate_vapid_keys`.
   Set the `VAPID_PRIVATE_KEY` it prints as a secret in the deployment's
   environment, never in the repo. Keep it: every device subscribes with
   its public half, so a new key stops every device's reminders until each
   allows them again.
3. **Set `VAPID_SUBJECT`** to how a push service can reach whoever runs
   the app: `mailto:ops@example.com` or an `https://` page.
4. **Set `PUSH_ENABLED=true`.** The app refuses to start, in any
   environment, while the extra, the key or the subject is missing.
5. **Serve over HTTPS.** Browsers allow push only on a secure origin
   (`localhost` counts, for development).

- **Sending** goes only to the browsers' push services:
  `PUSH_ALLOWED_HOSTS` (default `fcm.googleapis.com`,
  `updates.push.services.mozilla.com`, `push.apple.com`,
  `notify.windows.com`, each with its subdomains). The endpoint comes from
  the browser, so anything else is refused when it's saved and when it's
  sent to, and a redirect is never followed.
- **The reminders job** (`send-reminders`, every minute) is registered
  with push on and runs with `JOBS_ENABLED` ("Scheduled jobs" above).
  `GET /api/jobs` shows its last run: "2 due: 3 sent, 1 gone".
- **Check it end to end:** allow reminders in the app, then
  `.venv/Scripts/python -m foundation_backend.scripts.send_test_push <email>`. It prints
  `1 sent` when the push service took it.
- **A device that's gone** (the person unsubscribed, cleared site data or
  uninstalled) answers 404 or 410 to the next send, and its row is
  deleted. `SELECT * FROM push_subscriptions` lists every device.

## Spoken cues

A timed screen's spoken lines ("Get ready", "4", "Last one") played as
clips through the same audio as its chimes, rendered on the server by a
free voice engine (`docs/foundation/timed-screens.md` "Sound"). Off by
default; with it off `/api/voice/*` answers 404 and every line is spoken
by the browser instead. To turn it on:

1. **Install the voice extra** where the backend runs:
   `pip install "ui-foundation-backend[voice]"` (Kokoro through
   `kokoro-onnx`, with `onnxruntime`, `numpy`, `phonemizer` and
   `espeakng-loader`; prebuilt for Linux, macOS and Windows). Kokoro's
   weights are Apache-2.0; `phonemizer` and the espeak-ng library are
   GPL-3. For an image, put the extra on the pin in
   `backend/pyproject.toml` (`ui-foundation-backend[voice]==<version>`) and
   relock ("Installing the backend" above).
2. **Fetch the model, once per image or machine:**
   `python -m foundation_backend.scripts.fetch_voice_model <folder>`
   (about 120 MB, checked against pinned hashes), and set
   `VOICE_MODEL_DIR` to that folder. In a Dockerfile, run it in the
   runtime stage.
3. **Set `VOICE_ENABLED=true`.** The app refuses to start, in any
   environment, while the extra or the model's files are missing.

- **The voice** is `VOICE_NAME` (default `af_heart`, a warm American
  voice), at `VOICE_SPEED` (0.5 to 2, default 1). Changing either renders
  every line again, under new ids.
- **Clips are kept** in `VOICE_DIR`, by default `$FILES_DIR/voice`, one
  WAV per line (about 100 KB for two seconds). A line is rendered on the
  first request for it (about a second on a home server's CPU) and never
  again; deleting the folder only means rendering again.
- **The folder is capped** at `VOICE_CACHE_MAX_MB` (500): past it the
  clips asked for least recently are deleted, and rendered again if a
  screen asks for them.
- **Each user may have `VOICE_RENDERS_PER_USER_PER_HOUR` new lines
  rendered an hour** (300; a line already rendered costs nothing). Past
  it `POST /api/voice/lines` answers 429 and the screen speaks its lines
  with the browser's voice, as with the voice off. Counted in each
  worker's memory.

## Error reporting

Every 500 the backend answers, and every failure the browser sees, goes
through one function, `report_error` (`foundation_backend.error_reporting`).
It always logs. With **`ERROR_REPORTING_DSN`** set, it also sends the error to
a Sentry-compatible server, which groups them, counts them and emails you.
Unset, the default, errors are logged and nothing is sent.

- **The DSN** is the project's address from that server's settings:
  `https://<key>@<host>/<project id>`. Use Sentry itself (hosted), or run
  your own Sentry-compatible server, such as
  [GlitchTip](https://glitchtip.com): one container with Postgres and
  Redis, e.g. beside the database in
  [`home-lab-postgres.md`](home-lab-postgres.md). Its project settings show
  the DSN the same way. The backend speaks Sentry's envelope protocol over
  plain HTTP (a small JSON POST, stdlib only, no SDK), in a background
  thread, so a failed request never waits on the destination and an
  unreachable one is only logged.
- **`RELEASE`** (the backend) and **`VITE_RELEASE`** (at frontend build
  time) name the build a report came from: set both to the commit.
- **The browser's reports** come from `FoundationProviders`'
  `errorReporting` (on in this template's `src/main.tsx`). That covers a
  crashed screen, an uncaught error or unhandled rejection, and a server
  failure (kind `server`) of a query or a save. Never a sign-in refused, a
  missing record, a validation error, too many attempts, or the network.
  The page posts them to its own backend, `POST /api/client-errors`, which
  forwards them, so the DSN never ships in the bundle. It needs a session,
  so nothing is sent from a signed-out page and the public can't post into
  it. The same error from one session goes through at most once a minute,
  and a session sends at most `CLIENT_ERRORS_PER_MINUTE` (10) a minute.
  Both are counted in each worker's memory. It needs a data router
  (`createBrowserRouter`), as the template has, to know the route.
- **Noise it drops on its own** (4.29): `Script error.` from a script on
  another origin, and an uncaught error none of whose stack frames is in
  one of the app's scripts: every frame at a page's own address (a script
  the browser or an extension injected, such as Firefox for iOS's
  `__firefox__`) or in an extension (`chrome-extension://`, …). A screen
  that crashed and a failed request are never dropped this way. For a
  pattern of your own, pass `errorReporting={{ release, ignore: (report) => … }}`:
  return true to drop it.
- **After a deploy** (4.29), a tab still running the build before it can't
  load that build's lazy chunks any more. `FoundationProviders` handles
  it, reporting on or off: on Vite's `vite:preloadError` it reloads the
  page once onto the new build, and nothing is reported. If the chunk
  fails again within a minute of that reload (a file missing from the new
  build too), it's let through to the screen's error and reported. Don't
  add a listener of your own.

**What a report holds:** the error's type, message and stack; the route
**pattern** (`/widgets/:id`, `/api/widgets/{widget_id}`), never the URL; the
HTTP method and status; the release and `APP_ENV`; the user's **id**, never
their email.

**What it never holds:** request or response bodies, cookies, headers, form
values, query strings. The code building a report is never handed the
request, only those fields. Messages and stacks are scrubbed on top of
that: a query string or fragment in any URL is cut, and so is a database
error's SQL and bound parameters (which hold row values). Tests check
this: the backend package's `tests/test_error_reporting.py` sends a request with a body,
a cookie, a header and a query string and looks for each in the envelope.
An error's own message can still say something about a record ("no widget
named …"), since it's the message, so keep personal data out of exception
messages.

