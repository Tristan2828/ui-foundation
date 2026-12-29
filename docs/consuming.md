# Building an App on the Foundation

How an app starts, takes later releases, changes the foundation, and gets
a data source. For the design behind it, see
[`ARCHITECTURE.md`](ARCHITECTURE.md).

## Starting a new app

1. **Create it** with [`create-an-app.md`](create-an-app.md): point any AI
   tool at that file, or follow it yourself. One script copies the template
   at a release tag, installs the package at that version, and commits.
2. **Plan your first entity** in `docs/entities/<entity>.md` (format and
   supported field types: `docs/foundation/entity-plan-template.md`;
   example: `docs/entities/widget.md`), or ask your AI tool to plan it with
   you. Entities are never guessed.
3. **Build it** by having any AI tool follow
   `docs/foundation/add-an-entity.md` (in Claude Code, `/new-entity <Name>`).
   Delete the Widgets demo once your own entity works: `src/routes/widgets/`,
   `src/api/gateway/{widgets,widget-categories}.ts`, their mocks, tests,
   specs and plan, the nav entry, and the backend's widget routers and
   migrations if you're keeping the backend. First rewrite the
   `### Reference files` section of `AGENTS.md` to name your own files for
   each pattern: the playbook copies from there once the demo is gone.
4. **Choose a data source** (below) before you need real data. The UI runs
   on MSW mocks until then.

## What's the app's, what's the package's

| The app's (in its repo) | The package's (`@tristan2828/ui-foundation`) |
|---|---|
| `openapi.yaml` (except the foundation's part, `openapi/foundation.yaml`: `/auth/*`, `/environment`, `/client-errors`, `/push/*` and the error bodies), `src/` — routes, `nav.ts`, `App.tsx`, `main.tsx`, gateway modules, mocks — `tests/`, `e2e/`, `backend/` (except what `ui-foundation-backend` holds), `deps-allowlist.json`, `AGENTS.md` below the foundation block, `docs/` outside `docs/foundation/` | everything it exports ([its README](../packages/ui-foundation/README.md) "Entry points"): primitives (`/ui/*`), the composites, the app shell, login and register screens, auth, `Page`/`AppError`/`QuerySpec`, the gateway's `safeFetch`/`toAppError`, tokens and base CSS, the lint config, the Playwright suites, and what `sync` writes (the `AGENTS.md` block, `docs/foundation/`, `.claude/`/`.codex/` agent files) |

The app's column changes whenever the app wants. The package's column
changes only through a release, which reaches every app.

## Taking a later release

```bash
npm install @tristan2828/ui-foundation@<version>
npx ui-foundation sync     # rewrites the AGENTS.md block, docs/foundation/, agent files
npm run verify
```

Read the release notes between your version and the new one first
(https://github.com/Tristan2828/ui-foundation/releases, and
[`CHANGELOG.md`](../CHANGELOG.md) for anything major). Releases publish
automatically on merge, and each one's notes open with its `release-smoke`
result: a fresh app created from that release, verified. Take a release
whose notes say it passed. A failed or still-running one says so there. Patch and minor
releases don't change what the package exports in a breaking way. A major
one has a changelog entry and its upgrade steps in this file.

`verify` makes the upgrade complete. `sync --check` fails until `sync` has
run, `check-contract` fails if the foundation's part of the contract
changed, and the lint rules and types flag whatever the release changed.

An app with a backend moves its `ui-foundation-backend` pin to the same
version and relocks ("Locking the backend's dependencies" below).

## Moving an entity onto the scaffolding

Four pieces replace the code every entity used to copy from the
template: `defineStateSuite` for a screen's state tests (6.38),
`foundation_backend.crud` for a router's record and list blocks (6.38 and
6.39), `entityGateway` for the gateway module (6.40) and `entityQueries`
for the hooks file (the release after 6.40). All of it is optional. An
app that does nothing keeps working, and its hand-written entities stay
correct. Bump both pins to a release that has the piece first, and move
one entity at a time. An entity can take one piece and not the others.

1. **Specs.** Replace the entity's loading, empty, error and not-found
   tests with one `defineStateSuite` call per screen, in the same spec
   file (`add-an-entity.md` step 8 has the options). Delete the local
   override wrapper if nothing else uses it. Run the spec and compare the
   test count: every state the old tests covered is a suite test or still
   a hand-written one.
2. **Backend.** In the router, replace its own `_get_or_404` with
   `get_or_404` (the same `detail` wording), its reference checks with
   `check_refs`, its `field_error` with the package's, its name check
   with `check_unique`, and delete and restore with `soft_delete` and
   `restore`. Then the list's block with `scoped`, `live_or_deleted` and
   `page`, with `sort_pattern(SORT_COLUMNS)` in the `sort` query's
   pattern. Keep every route's signature. The entity's tests must pass
   **unedited**: a test that has to change means a behaviour changed, so
   stop and look before going on. Then `npm run verify:backend` and the
   spec conformance check.
3. **Gateway.** Replace the module's list, get, create, update, delete
   (and restore) functions with one `entityGateway` call, exporting each
   method under its old name (`add-an-entity.md` step 5). Keep its other
   requests beside it. The gateway tests must pass unedited.
4. **Hooks.** Replace the hooks file's list, record and mutation hooks
   with one `entityQueries` call, given the gateway's functions, and
   export each hook under its old name (`add-an-entity.md` step 6):
   ```ts
   const invoices = entityQueries({
     key: 'invoices', // the root the file's keys already use
     gateway: { list: listInvoices, get: getInvoice, create: createInvoice, update: updateInvoice, remove: deleteInvoice },
     name: (invoice) => invoice.number,
     withVersion, // only if the entity sends baseUpdatedAt
   })
   export const useInvoicesQuery = invoices.useList
   export const useSaveInvoiceField = invoices.useSaveField
   ```
   Keep the root the file's keys used (`['invoices', 'list', query]`,
   `['invoices', 'detail', id]`): `RelatedTable`, `useRecordUpdate` and
   other hooks' invalidations name it. A hook for another request stays
   hand-written beside the call, keyed from `invoices.keys`. No route
   file should change, and the entity's Playwright specs pass unedited.
5. `npm run verify`.

**Keep the hand-written code** for an entity that doesn't fit: a list
that isn't `{ items, total }` and that `toPage` can't turn into a page,
records keyed by something other than `id`, a scope that is neither one
owner nor shared (a team, a parent record's owner), a delete that does
more than mark the row, or a mutation with cache handling of its own.
Only that piece stays hand-written; the others still apply.

## Locking the backend's dependencies

`backend/requirements-lock.txt` holds everything the app's image installs,
indirect dependencies included, each at one version with its hashes, so
two builds of one commit install the same files. `pyproject.toml` still
says what the app depends on, and `deps-allowlist.json`'s `python` list
what it may. An app made from a template with the lock has all of this.

**When the `ui-foundation-backend` pin moves, or any other dependency in
`backend/pyproject.toml`,** relock, in `backend/`, with the venv's Python
(`.venv/Scripts/python`, or `.venv/bin/python`):

```bash
python -m foundation_backend.scripts.lock_deps
python -m pip install --require-hashes -r requirements-lock.txt
python -m pip install -e ".[dev]"
```

Commit `requirements-lock.txt` with the change. Versions already locked
stay where they are while they fit; `--upgrade` takes the newest of
everything `pyproject.toml` doesn't pin, which is how an indirect
dependency gets a security fix with no foundation release.

**Adopting it in an existing app** (no migration, nothing in `src/`):

1. Take the release (both pins, "Taking a later release" above), and
   `pip install -e ".[dev]"` in `backend/`, which brings the command.
2. Write the lock and install it: the three commands above. If the image
   installs an optional group (`pip install "./backend[push]"`), name it
   the first time: `lock_deps --extra push`. The file remembers it.
   Spoken cues need no group: put the extra on the pin,
   `ui-foundation-backend[voice]==<version>`.
3. **Check it in the gate.** Copy the template's
   `backend/scripts/verify.sh` line,
   `"$PY" -m foundation_backend.scripts.lock_deps --check`, after the
   `check_deps` one.
4. **Install from it.** In the `Dockerfile`, replace
   `COPY backend/pyproject.toml`, `COPY backend/app` and
   `RUN pip install ./backend` with:
   ```dockerfile
   COPY backend/requirements-lock.txt backend/requirements-lock.txt
   RUN pip install --require-hashes -r backend/requirements-lock.txt
   ```
   The app itself isn't installed: `uvicorn --app-dir backend` and
   `alembic` run in `backend/` import it from the folder. A script run
   from elsewhere that imports `app` needs `PYTHONPATH=/app/backend`.
5. **Everywhere else that installs the backend** (`backend/scripts/dev.sh`,
   as the template's has it, and the app's CI): the lock first, then
   `pip install -e ".[dev]"`. Without the first, an indirect dependency
   takes its newest version and the check fails.
6. `npm run verify:backend`, and build the image once.

## Each app's own local database (6.51)

A new app's local Postgres is its own: `create-app.sh` names its user,
password and database for the app (`game_list` for `game-list`) and its
compose project for the app (`name: game-list` in `docker-compose.yml`).
The template's `npm run db:status` says whose container publishes the
database's port, and `npm run db:down` stops only this app's;
`backend/scripts/dev.sh` stops, naming the holder, when another
project's container has the port.

An existing app keeps `ui_foundation` and needs to do nothing. Two apps
with the old names on one machine still share the same port and the same
credentials, so each can open the other's database. Moving one to its own
names is optional:

1. **Optional, without renaming: the owner check.** Copy the template's
   `scripts/database-port.mjs` into the app's `scripts/`, add
   `"db:status": "node scripts/database-port.mjs status"` and
   `"db:down": "node scripts/database-port.mjs down"` to `package.json`,
   and, in `backend/scripts/dev.sh`, `node ../scripts/database-port.mjs
   check` before `docker compose ... up`. An app with status and down
   scripts of its own asks Docker the same way: `docker ps --filter
   publish=<port>` and the container's `com.docker.compose.project`
   label.
2. **Keep the data, if you want it:**
   `docker compose exec -T postgres pg_dump -U ui_foundation --no-owner --no-privileges ui_foundation > local.sql`.
   Otherwise the migrations and `seed_demo.py` make a fresh one.
3. **Stop the old one:** `docker compose down` (no `-v`: its volume stays
   until step 7).
4. **Rename**, with `<app>` the app's name and `<db>` the same with
   underscores: in `docker-compose.yml` add `name: <app>` above
   `services:`, and change `ui_foundation` to `<db>` in `POSTGRES_USER`,
   `POSTGRES_PASSWORD`, `POSTGRES_DB` and the healthcheck, and the volume
   `ui-foundation-postgres` to `<app>-postgres` (both places). Change
   `ui_foundation` to `<db>` in `DATABASE_URL` in `backend/.env` and
   `backend/.env.example`, in `backend/scripts/dev.sh`, and in
   `scripts/check-backend-postgres.sh` (`DATABASE_URL` and `PSQL`).
5. **Start the new one:** `docker compose up -d --wait`.
6. **Load the data back** (if step 2 kept it):
   `docker compose exec -T postgres psql -q -U <db> -d <db> < local.sql`,
   or `bash backend/scripts/dev.sh` for a fresh database.
7. **Delete the old volume** once the new one has what you need:
   `docker volume ls` shows it as `<folder>_ui-foundation-postgres`;
   `docker volume rm` it.

A hosted or self-hosted database (`DATABASE_URL` pointing elsewhere) is
unaffected either way.

## Loading only the app's palette (6.47)

`styles.css` carries every palette's colours. An app with one palette
and no `palettePicker` can load only its own: in the app's CSS entry,
replace

```css
@import "@tristan2828/ui-foundation/styles.css";
```

with `core.css` and the palette's files, after Tailwind as before. For
Graphite and Silver:

```css
@import "@tristan2828/ui-foundation/styles/core.css";
@import "@tristan2828/ui-foundation/styles/palettes/graphite.css";
@import "@tristan2828/ui-foundation/styles/palettes/graphite-silver.css";
```

Another graphite palette swaps the last line for its own
(`graphite-periwinkle.css`, `graphite-amber.css`, `graphite-green.css`);
Palm LCD is `core.css` and `palettes/palm-lcd.css`. Keep `styles.css`
with `palettePicker`, or import every palette it offers. The app looks
as it did; in development, a palette whose files are missing warns on
the console, naming them. Optional: nothing else changes.

## A list through useTableUrlState's returns (6.32)

Optional, one list at a time. In place of the hand wiring:

1. Pass `defaultSort` (drop the `urlSorting.length > 0 ? … : DEFAULT_SORTING`
   fallback and `enableSortingRemoval={false}`), `search` (drop
   `useDebouncedValue`), `choices` for each fixed filter (drop `pick()`
   and stable-array helpers), `deletedFilter`, a `query` function (move
   the `filters` body of the `QuerySpec` memo into it; drop the memo and
   its dependency array) and `chips` (drop the `primaryActive`/`active`
   arrays and the clears; a filter whose "any" is its own value takes
   `clearTo`).
2. Call the gateway with `list.query`, and spread `{...list.table}` into
   DataTable and `{...list.filterBar}` into FilterBar. A prop after the
   spread still wins.
3. `empty={{ ...list.empty, noun, description, newAction }}` in place of
   an `emptyTitle` ternary; `description` is the line under "No <noun>
   yet".
4. A list with a `defaultView` that wrote its own `filtered` to leave the
   default view out can drop it: `filtered` now does that.

## A list's filters make their own chips (6.42)

Optional, one list at a time. A list whose FilterBar is given
`primaryActive`, `active`, `onClear` or `onClearAll` keeps working as it
is; these steps delete that code.

1. **Swap each filter for one that reports itself**: `FilterSelect` and
   `FilterDate` already do. A `MultiChoice` with `label`, `placeholder`
   and `aria-label` becomes `FilterMultiChoice` (`label`, `options`,
   `value`, `onValueChange`, `getLabel`; `anyLabel` for the words while
   off, "Any <label>" unless set). A control the bar doesn't know (a
   `MultiReference`, a switch of the app's) calls
   `useFilterChip(words, clear)` in a small component of its own, `words`
   `null` while it's off.
2. **Delete the chips and clears**: `primaryActive`, `active`, `onClear`
   and `onClearAll` on FilterBar, the arrays and `multiChip(...)` calls
   that built them, and, if the list used it, useTableUrlState's `chips`
   option (spreading `{...list.filterBar}` then gives only `search`). A
   `SecondaryFilters` on its own drops `active` and `onClear` the same
   way.
3. **Tests**: a chip's text is its control's words ("Status: Active"; a
   multi-choice's lists every pick, "Rooms: Hall, Office"), so a test
   that read a hand-written chip ("Out of Stock") reads those. A chip for
   a filter that mounts later (shown on a condition) comes last.

Keep `primaryActive`/`active` where a chip must say something its control
doesn't, and `onClear`/`onClearAll` where a clear does more than take the
filters off.

## Notes headings from the text (6.30)

`<Markdown>` and `RichTextEditor` now take `headingLevel` from the text's
own highest heading (`headingFrom="text"`, the default), so notes that
start at `##` sit straight under their section in the outline. Text that
starts at `#` is unchanged. Nothing looks different; only the element of
a heading in text that starts below `#` moves up (an `<h4>` under a
section's `<h2>` is now an `<h3>`).

- **Nothing to do** for most apps. Remove `headingFrom="text"` where it's
  passed: it's the default now.
- **To keep the old rule** for text whose `#` has a fixed place in an
  outline (a template whose `##` must stay `<h4>` beside other text that
  starts at `#`), pass `headingFrom="hash"`:

  ```tsx
  <Markdown headingFrom="hash">{text}</Markdown>
  <RichTextEditor headingFrom="hash" … />
  ```

- **Tests** that find a heading in such notes by its level
  (`getByRole('heading', { level: 4 })`) find it one level up.

## Moving a record off the rail (4.98)

The record standard (4.98) has no right rail: a record's short facts are
its last tab, Details, or, on a record with no tabs, the first sections
in its one column. `layout="rail"` still works, so an app moves one view
at a time:

1. In the view, delete `layout="rail"`, `mobileOrder` and `railLabel`.
   Keep `placement: 'rail'` on the facts sections: that's what makes them
   the Details tab. `railFields` still sets how their labels sit.
2. Long text in a rail section (notes, a summary written as prose)
   leaves it: drop its `placement` and give it a `tab` of its own, or
   leave it in the column. A box of short facts that belongs with one
   tab (a dose beside the notes) can stay beside it: `placement: 'rail'`
   with that `tab`.
3. A record whose facts should be named other than Details passes
   `detailsTab`.
4. Specs: the rail's landmark (`getByRole('complementary', { name:
   '<title> details' })`) is gone. On a record with tabs, open Details
   first (`getByRole('tab', { name: 'Details' })`, or go to
   `?tab=details`); on one without, Details is the first section. A
   geometry test that put Details beside the main column checks there's
   no rail and the labels sit beside their values instead (the
   template's `e2e/widget-view.spec.ts`, "wide screens").
5. The plan (`docs/entities/<entity>.md`): drop its `Layout: rail` line,
   and write the facts' Placement as `details`.

## Views that fill the filters (4.105)

Since 4.105 a list's saved views can show what they mean in the filter
bar, so a reader always sees why rows are hidden. Nothing changes until
a list opts in; move one list at a time:

1. **Write each view's whole meaning in its filters.** A view that was
   `{}` and leaned on the server's default (a Current that hides the
   stopped records) names its values instead:

   ```ts
   const VIEWS = {
     current: { label: 'Current', multiFilters: { status: [...NOT_STOPPED] } },
     stopped: { label: 'Stopped', multiFilters: { status: ['stopped'] } },
     all: { label: 'All', multiFilters: { status: [...STATUSES] } },
   }
   ```

2. **Name the view the list opens on**: `useTableUrlState(FILTERS,
   MULTI, VIEWS, { ...listOptions, defaultView: 'current' })`. At the
   plain address `multiFilters.status` is Current's statuses and its
   pill is pressed. Build the query from `filters` and `multiFilters` as
   they come: a fallback for "nothing in the URL" (`status.length ?
   status : NOT_STOPPED`) is no longer needed, and the control's
   placeholder for no picks says what no picks means ("Any status").
3. **A part no control shows is the view's `rule`**: a computed
   `overdue` or `upcoming` moves from `filters` to `rule` (`{ label:
   'Overdue', rule: { overdue: 'true' }, multiFilters: { status: OPEN }
   }`). Keep its name in the hook's filter names; the server reads it as
   before. It applies while its view is on, and the reader's first
   filter change clears it, so the rows are then what the bar shows.
4. **Hand changes need nothing.** `setFilter`, `setFilters` and
   `setMultiFilter` keep every other filter the bar shows (the default
   view's too) and the pills follow: ticking every status presses All;
   most changes press none. Emptying every filter by hand writes
   `?view=none`, so the list stays unfiltered. `applyView({})` (Back to
   the List, a "Clear filters" link) is the plain address: the default
   view.
5. **Specs**: at the plain address the default view's pill is now
   pressed and its values are in the filters. A spec that changed a
   filter while a view with a computed part was on and expected that part
   to stay expects it cleared. A link from another page that names a
   filter (`?status=active`) is the URL's own, as before.

## A date filter a view fills (4.110)

A view whose rule is a date ("Upcoming": from today on; "Overdue": due
before today) used to be a `rule` the bar couldn't show. Since 4.110 the
bar has a date filter, `FilterDate`, and the view fills it like any
other. One list at a time:

1. **Add the date to the filter names**, a single-value filter:
   `useTableUrlState(['search', 'due'], MULTI, VIEWS, options)`.
2. **Put the control in the bar**, usually behind Filters, with its chip:

   ```tsx
   const due = dateFilterText(filters.due)
   <FilterBar
     secondary={<FilterDate label="Due" value={filters.due} onValueChange={(value) => setFilter('due', value)} />}
     active={due ? [{ id: 'due', label: `Due: ${due}`, onRemove: () => setFilter('due', '') }] : []}
     onClear={() => setFilters({ due: '' })}
   />
   ```

   `presets` picks which of Before today, Today and From today it offers;
   `range={false}` leaves Between dates out.
3. **The view sets the preset** in `filters`, in place of its `rule`:
   `{ label: 'Overdue', filters: { due: 'before-today' }, multiFilters: {
   status: OPEN } }`, `{ label: 'Upcoming', filters: { date: 'from-today' }
   }`. Pressing it fills the filter and shows "Due: Before today ×"; the
   reader can change or remove it like any filter, and picking the same
   preset by hand presses the view.
4. **The query reads the bounds**: `resolveDateFilter(filters.due)` gives
   inclusive plain days, `{ from?, to? }`, read against the browser's
   today when the list loads (`before-today` is `{ to: yesterday }`), or
   null for no filter. Send them as the API's own range parameters
   (`due_from`, `due_to`); a mock filters with `dateFilterKeeps(value,
   day)`. A timestamp column compares its own day against them.
5. **Specs**: a view's address is now `?due=before-today` where it was
   `?overdue=true`, and the chip is there while it's on.

## A record's facts rail (4.106)

Since 4.106 a record's short facts can sit beside its tabs on a laptop
(`factsRail`), instead of only in Details. Move one view at a time:

1. Turn the facts section from `fields` into `facts`, one kind per fact:
   - a status: `{ label: 'Status', kind: 'status', status: KINDS[r.status], word: LABELS[r.status] }`
   - a date, a number or a person's name: `{ label: 'By', kind: 'text', text: formatDay(r.due) }`
   - a few short labels: `{ label: 'Areas', kind: 'badges', items: r.areas.map(label) }`
   - a count: `{ label: 'Open', kind: 'count', count: r.open, to: '/things?parent=3' }`
   - a link out: `{ label: 'Task', kind: 'link', href: t.url, name: t.name }`
   - another record with a short name: `{ label: 'From', kind: 'record', name: p.name, to: '/people/3', short: true }`
   - the record's emoji (4.145): `{ label: 'Emoji', kind: 'emoji', emoji: r.emoji }`

   Keep its `placement: 'rail'`, and its `edit`s: they work as on a
   field.
2. A fact that's a sentence (a closing condition, a reason, notes)
   stays a `fields` section placed `rail`. It remains in Details, the
   only thing there.
3. Linked records with long titles (a list of discussions, a log's
   entries) are never facts: they stay a tab of their own, with its
   count.
4. Add `factsRail` to the view. On a laptop the facts move beside the
   strip and the tabs, and Details shows only what's left (no Details
   tab when nothing is). On a phone nothing changes.
5. Specs: at a laptop width, read a fact in the rail (`getByRole(
   'complementary', { name: '<title> facts' })`); a spec that opened
   Details for it either does that or sets a phone width.

Since 4.145 the rail grows with Text Size (300px, 375px at Large, 420px at
Extra Large) and nothing in it is cut: a long value wraps. A spec that read
a cut value's whole text from its `title` tooltip reads the value itself.

## A list's header as wide as its table (4.106)

On a list with the framed table, move the `<ListHeader … />` into the
table as `pageHeader={<ListHeader … />}`. The header then ends on the
card's right edge above a short table, and where the page ends above a
wide one. A phone is unchanged, as is `width="full"`.

## Adding Change Password to an app (6.2)

A signed-in person changes their own password at `/account/password`:
`POST /auth/password` on the foundation's contract, the backend
package's `password_router`, and the package's `ChangePasswordRoute`
(or `ChangePasswordForm`, the card alone, for a settings page). Optional:
an app that keeps passwords the developer's to set (`set_password`)
skips all of this and still passes `check-contract`.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **Contract:** copy `/auth/password` (under `paths`) and
   `ChangePasswordRequest` (under `components.schemas`) from
   `node_modules/@tristan2828/ui-foundation/openapi/foundation.yaml` into
   the app's `openapi.yaml`, then `npm run gen:api`. `check-contract`
   checks both once the path is there.
3. **Backend:** in `main.py`,
   `app.include_router(auth.password_router, prefix="/api")`. The spec
   conformance check then finds the route.
4. **Route:** inside the `AppShell` route's children,
   `{ path: 'account/password', element: <ChangePasswordRoute />, errorElement: <RouteErrorBoundary /> }`.
5. **Menu entry:** a section at the sidebar's foot in `src/nav.ts`,
   `{ label: 'Account', placement: 'bottom', items: [{ to: '/account/password', label: 'Change Password', icon: KeyRoundIcon }] }`
   (the nav's type becomes `NavEntry[]`), or a group on the app's
   settings page holding `<ChangePasswordForm />`.
6. **Tests:** the mocks' `authHandlers` already answer `/auth/password`
   (a wrong current password is 422 on `currentPassword`; the next mock
   sign-in takes the new password). The template's
   `e2e/change-password.spec.ts` is the spec to copy. A test that adds the
   nav entry also updates any list of nav pages it keeps (the template's
   `e2e/shell.spec.ts`).

## Adding picture uploads to an app (4.149)

4.149 gives the template a reference for uploaded pictures (`/files`),
and the packages the parts it stands on: `shrinkImage` in the npm
package, `foundation_backend.uploads` in the backend package. Nothing
changes in an app until it copies the reference; an app that already
stores files its own way (Homebase) keeps its own. To add it, from the
template at the release's tag (`docs/foundation/add-an-entity.md` "An
image on a record" says what each part is):

1. **Contract:** copy `/files`, `/files/{id}` and `/files/{id}/content`
   and the `File` schema from `template/openapi.yaml`, then
   `npm run gen:api`.
2. **Gateway and tests:** `src/api/gateway/files.ts` and
   `tests/gateway/files.test.ts`. Its `uploadImage` is the `upload` for
   `ImageField` and `RichTextEditor`, through a mutation
   (`src/routes/widgets/use-upload-image.ts`).
3. **Mocks:** `src/mocks/files.ts`; add `...fileHandlers` to
   `handlers.ts` and `resetFilesData()` to `resetMockData()`. Copy the
   `/files` tests from `tests/mocks/conformance.test.ts` with its
   `validateBinary`, which checks the picture response the JSON validator
   can't read.
4. **Backend:** `backend/app/routers/files.py` (included in `main.py`
   under `/api`), `StoredFile` and `StoredFileContent` from
   `backend/app/models.py`, `FileOut` from `backend/app/schemas.py`, the
   migration (`0018_files.py`, renumbered after the app's last, with its
   `COMMENT ON`s) and `backend/tests/test_files.py`. No new Python
   dependency: the backend package's `uploads` is the standard library.
5. **Deploy:** a proxy in front of the app must let a 10 MB body through
   (`template/docs/deploy.md` "Pictures"); the database backup covers the
   pictures.
6. `npm run verify` and `npm run verify:backend`, and
   `scripts/check-backend-postgres.sh` where Docker is (it uploads a
   picture and reads it back from a real Postgres).

## Logging an app's own writes (6.11)

6.11 renames AI chats' log, `mcp_audit_log`, to `audit_log`, the log of
every write: an app's own routes write to it too, in the write's own
transaction, with a null `client_id` (a chat's rows keep theirs). Every
app with the table runs the migration; logging the app's own writes is
then the app's choice, route by route.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration, every app with the table:** copy
   `foundation_backend/migrations/0018_audit_log.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision. It runs before the new version serves: the model reads
   `audit_log`, so a chat's write fails on the old name. Its rows are
   kept; its `COMMENT ON`s are restated.
3. **Names:** tests, scripts and docs that name `mcp_audit_log` name
   `audit_log`. `McpAuditEntry` still imports (it is `AuditEntry`);
   `app/models.py` re-exports `AuditEntry` too.
4. **To log the app's own writes** (`docs/foundation/add-an-entity.md`
   "Log the entity's writes"): `audit: Audit = Depends(get_audit)` in
   each write route and the `audit.created` / `updated` / `deleted` /
   `restored` call before its commit; `Audit(session, user)` where
   `mcp_entities.py` calls a route's function; and
   `backend/tests/test_write_log.py`, asserting
   `unlogged_write_routes(app)` equals the routes left out on purpose.
5. **A query of the app's own that means "what chats changed"** adds
   `client_id IS NOT NULL` once the app logs its own writes (Homebase's
   briefing reads the log by user and time).
6. `npm run verify` and `npm run verify:backend`, and
   `scripts/check-backend-postgres.sh` where Docker is.

## Keys that may write, for named routes only (6.79)

6.79 adds a column to `audit_log`, so **every app** runs a migration before
the new version serves: without it, every write that logs fails. The same
migration adds a column to `read_keys`, for an app with that table.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration, every app:** copy
   `foundation_backend/migrations/0023_read_key_scopes.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision (the template carries it as `0026`). An app without
   `read_keys` takes out the lines that name it (the two `COMMENTS`
   entries, the `add_column` and the `drop_column`). It adds
   `audit_log.read_key` and `read_keys.scopes`, both nullable, with their
   `COMMENT ON`s. Every existing key gets null and only reads, as it did.
3. **Optional, to let another app's server write:** name a scope after the
   last `include_router` in `app/main.py`
   (`read_keys.register_scopes(app, {"notes": [("PATCH",
   "/api/notes/{note_id}")]})`), then make a key with `create_read_key
   <email> <label> --scope notes`. The template's `docs/deploy.md` "A key
   that may write" has the rules; copy it and the new table rows into the
   app's. Removing a scope later, revoke its keys and never reuse its name.
   Before rolling back to a release older than 6.76, revoke scoped keys or
   set `READ_KEYS_ENABLED=false`: it would let them read everything.
4. `npm run verify:backend`, and `scripts/check-backend-postgres.sh` where
   Docker is.

## Read keys limited to paths (6.76)

6.76 adds a column to `read_keys`, so **every app with the table** (it
turned read keys on, "Read keys" below) runs a migration before the new
version serves: the package's `ReadKey` reads the column on every key.
An app without `read_keys` does nothing.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration, every app with `read_keys`:** copy
   `foundation_backend/migrations/0022_read_key_paths.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision (the template carries it as `0025`). It adds
   `read_keys.only_paths`, nullable, with its `COMMENT ON COLUMN`. Every
   existing key gets null and reads as it did.
3. **Limit a key for another app's server:** make a new one with
   `create_read_key <email> <label> --only <path>` (repeatable), give it
   to the reading app in place of the old one, then `revoke_read_key` the
   old one. The template's `docs/deploy.md` "Read keys" has the rules;
   copy its new passage and table rows into the app's.
4. `npm run verify:backend`, and `scripts/check-backend-postgres.sh` where
   Docker is.

## Read keys: another app's server reading this one (6.20)

Optional: only an app another app's server reads from needs this. An app
that doesn't turn it on needs no migration and no change.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration:** copy `foundation_backend/migrations/0021_read_keys.py`
   and, from 6.76, `0022_read_key_paths.py`, and from 6.79 the `read_keys`
   lines of `0023_read_key_scopes.py` (all of it if the app hasn't run it), into
   `backend/migrations/versions/`, renumbered after the app's last
   revision (the template carries them as `0024`, `0025` and `0026`). It creates `read_keys`
   with its `COMMENT ON`s. Add `ReadKey as ReadKey` to the app's
   `app/models.py` re-export of `foundation_backend.models`, so the table
   is on its metadata.
3. **Turn it on:** `READ_KEYS_ENABLED=true` in the app's environment (its
   compose file or `.env`), then make a key with `python -m
   foundation_backend.scripts.create_read_key <email> <label> --only <path>`
   (from 6.76; a key for another app's server is best limited to the paths
   it reads) and give it to the reading app. The template's `docs/deploy.md` "Read keys" has the
   rules and the table of answers; copy it into the app's.
4. **The reading app** sends `Authorization: Bearer <key>` on `GET`s to
   the app's API, best over a private network.
5. `npm run verify:backend`, and `scripts/check-backend-postgres.sh` where
   Docker is.

## A job's run keeps who started it (6.16)

6.16 adds two columns to `job_runs`, so **every app with the table** runs
a migration, whether or not it starts jobs by hand.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration, every app with `job_runs`:** copy
   `foundation_backend/migrations/0020_job_run_starter.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision (the template carries it as `0023`). It adds
   `job_runs.user_id` and `job_runs.params`, both nullable, each with its
   `COMMENT ON COLUMN`; rewrite the comments in the app's own words if its
   jobs are worth naming there. It runs before the new version serves:
   the model reads both columns. An app taking `job_runs` for the first
   time copies `0013_job_runs.py`, `0019_job_run_log.py` and then this one.
3. **The contract, an app whose `openapi.yaml` has the jobs paths:** take
   the template's `JobRun` (`userId`, `params`, both required and
   nullable), then `npm run gen:api`. A mock that builds a `lastRun`
   gains both; a test that compares a whole `lastRun` gains `"userId"` and
   `"params"`.
4. **App code that calls `jobs.start_job` for a person** passes
   `user_id=user.id`; without it the run records null, as one started from
   code.
5. `npm run verify` and `npm run verify:backend`, and
   `scripts/check-backend-postgres.sh` where Docker is.

## Jobs run by hand, with progress and a log (6.13)

6.13 adds a column to `job_runs`, so **every app with the table** runs a
migration, whether or not it uses the new calls. Nothing else changes for
a scheduled job.

1. **Upgrade both packages** (npm and `ui-foundation-backend`, same
   version), then `npx ui-foundation sync`.
2. **The migration, every app with `job_runs`:** copy
   `foundation_backend/migrations/0019_job_run_log.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision. It runs before the new version serves: the model reads
   `job_runs.log`. It adds a nullable column with its `COMMENT ON`.
   An app taking `job_runs` for the first time copies `0013_job_runs.py`
   and then this one.
3. **The contract, an app whose `openapi.yaml` has the jobs paths:** take
   the template's `Job` (`everySeconds` nullable, `progress`), `JobRun`
   (`log`), `JobProgress`, `RunJob`, `GET /jobs/{name}` and `runJob`'s
   optional body and 422, then `npm run gen:api`. A test that compares a
   whole `GET /jobs` answer gains `"progress": null` and `"log": []`.
4. **A job run only by hand** is `deploy.md` "A job run only by hand" in
   the template's docs: `register_job(..., every=None, params=<model>)`,
   and `jobs.params()`, `jobs.report()` and `jobs.log()` inside the run.
   An app that wants a deploy mid-run recorded calls
   `await jobs.stop_jobs(schedules)` in its lifespan's shutdown (with `[]`
   when it schedules nothing).
5. `npm run verify` and `npm run verify:backend`, and
   `scripts/check-backend-postgres.sh` where Docker is.

## End-to-end tests on the mocks

An app's Playwright suite runs on MSW: every `/api/` request is answered
by the mock service worker in the browser. Two things keep it that way.

- **A request that bypasses MSW fails the test.** The `test` from
  `@tristan2828/ui-foundation/testing` watches each page's `/api/`
  responses and fails the test, naming each one, when any didn't come
  from the service worker (`watchMswBypass`; an app whose fixture opens
  its own page calls it and then `check()` after the test). It's off
  against the real API (`VITE_API=real`) and for a test that answers
  requests itself (`page.route`, `context.route`, `routeFromHAR`). A file
  or describe that expects a bypass opts out with
  `test.use({ mswBypass: 'allow' })`. A bypass the app healed doesn't
  count: since the mock worker can be stopped and restarted by the browser
  at any time, forgetting the page, `startMockWorker` notices a request it
  passed through, joins again and makes the request once more (#367), and
  the check sees the worker answer it.
- **A request no mock handler matches fails the test too.** In mock mode
  `startMockWorker` answers an unhandled request to the app's own `/api`
  501, with a `detail` naming its method and path, and logs that line
  with `console.error`, which the same `test` fails on (in `npm run dev`
  it's the console's red line to look for). It never reaches the server,
  whose `index.html` would read as a lost session. Add the handler; a
  test about a missing one allows the line by its text. An app in mock
  mode that wants unhandled `/api` requests passed on passes
  `{ onUnhandledFrame: 'bypass' }` to `startMockWorker`
  (`onUnhandledRequest` on MSW 2).
- **A page settles before it navigates.** The same `test`'s `goto()` and
  `reload()` (`withBootWait`) first wait until none of the page's own
  `/api/` requests has been in flight for 150 ms, at most 3 s; reaching
  the cap only ends the wait, it never fails the test. Without it, a test
  that leaves a page right after a save could fail the check above: the
  save is answered by the mocks, but its follow-up refresh is sent once
  the page has started to unload, when MSW 2 has already told the worker
  the page is gone, so it goes to the network. A navigation the test makes
  some other way (a click on a link, `location.assign`) doesn't wait;
  wait for what the save changes on screen before it.
- **The preview's `/api` proxy points at a port nothing listens on.** A
  bypassed request goes to the preview server's proxy. Pointed at your
  backend, it gets real answers (or changes real data) and the test may
  pass on them. Point the proxy at a dead port for the e2e run instead, so
  a bypass fails loudly. The template's `vite.config.ts` reads the proxy's
  target from `BACKEND_URL`, and its `playwright.config.ts` sets
  `BACKEND_URL=http://127.0.0.1:9` for the preview it starts unless
  `VITE_API=real`. An app whose proxy reads another variable sets that one
  the same way. Playwright reuses a preview that's already running outside
  CI (`reuseExistingServer`), and that one keeps whatever proxy it was
  started with.

### A sign-in that ends mid-page

`endSignIn(page)` ends the mock sign-in in an open page: every request but
signing in answers 401 until someone signs in again, whether or not the
app's own handlers check who is signed in.

```ts
import { endSignIn, expect, test } from '@tristan2828/ui-foundation/testing'

test('what was typed is saved once signed in again', async ({ page }) => {
  await page.goto('/tasks/1')
  // ...the caret in a note
  await endSignIn(page)
  await page.keyboard.type(' and the rest')
  const box = page.getByRole('dialog', { name: 'Your Sign-In Ended' })
  await expect(box.getByLabel('Password', { exact: true })).toBeFocused()
  await page.keyboard.type('dev-password-123')
  await page.keyboard.press('Enter')
  await expect(box).toHaveCount(0)
})
```

Wait for the focus before typing the password: keys pressed as the box
opens are dropped. The box hides the page from the accessibility tree, so
find what's behind it by a CSS locator, not by role. Against the real API,
`page.context().clearCookies()` ends the sign-in instead.

### Loading states: hold the answer, don't delay it

A loading test holds the request until it has seen the skeleton, then
lets it go. With `delayMs` the answer comes after a fixed time whether or
not the page has rendered: under load the page's first render can come
after it, so the skeleton is never on screen and the test flakes (a
`Skeleton` also waits 300 ms before it shows, which a delay eats into).

```ts
import { expect, forceMswOverride, test } from '@tristan2828/ui-foundation/testing'

test('loading: a skeleton shows until the list answers', async ({ page }) => {
  const list = await forceMswOverride(
    page,
    { method: 'get', path: '*/api/tasks', body: { items: [], total: 0 } },
    { hold: true },
  )
  await page.goto('/tasks')
  await expect(page.locator('[data-state="loading"]')).toBeVisible()
  await list.release()
  await expect(page.getByText('No tasks yet')).toBeVisible()
})
```

- **`release()`** (or `releaseMswOverride(page)`) answers every request
  held so far, and every later one at once, on this page and any it
  loads next. Release before the test navigates again: `goto()` and
  `reload()` wait for the page's `/api/` requests to settle first.
- **`delayMs` still works**, for a test about time itself (a spinner that
  waits before showing). With `hold` too, the delay starts at the release.
- **A state forced after load** (`window.__msw.worker.use(...)`) holds the
  same way: the handler awaits a promise the test resolves through
  `page.evaluate` (`e2e/auth.spec.ts`, "logging out drops the previous
  session's cached data").

## Changing the foundation

When an app needs something the package doesn't do, the three steps
(configure it, raise it for the foundation, build on top of it) are in the
app's own `AGENTS.md`, "Changing the Foundation"; a primitive the package
doesn't ship is in its Hard Rules
([`conventions/AGENTS.md`](../packages/ui-foundation/conventions/AGENTS.md)
here).

## Choosing a data source: Postgres or the Notion API

The UI doesn't care. It talks to `openapi.yaml` through the gateway, and
either option serves that same contract. Decide per project.

| | Postgres (the reference backend) | Notion API |
|---|---|---|
| Source of truth | This app's database | Your Notion database — Notion stays the editor |
| Status | Built and tested (`backend/`, below) | **Not built yet**, deferred until a project picks it (`DEFERRED.md`) |
| Good when | The web app replaces the spreadsheet/database; you want speed, real queries, per-user data | You still want to edit in Notion, or other tools (e.g. AI refresh jobs) already write to it |
| Watch out for | A one-time import if the data lives elsewhere today | Notion's API rate limit (about 3 requests/second), its query limits for filtering and sorting, and mapping Notion property types to the spec |

Either way there is a backend. The Notion integration token is a secret,
and Notion's API can't be called from a browser, so a Notion-backed app
needs a thin server that holds the token and translates Notion ↔
`openapi.yaml`. The frontend is identical in both cases; only what sits
behind `/api` changes.

## The backend

Every app starts with `backend/`, a FastAPI + SQLModel + Alembic reference
implementation of the template's `openapi.yaml`: auth, per-user ownership
and the Widgets demo. Most of it is **copied in** and the app's own from
then on; a fix to that part here doesn't reach an app on its own. Its auth
and security layer (sign-in, sessions, limits, TOTP, error reporting, the
deploy checks, the SPA mount, the OAuth sign-in) is the pip package
`ui-foundation-backend` since 4.25, pinned in `backend/pyproject.toml` at
the same version as the npm package and upgraded with it
([`ARCHITECTURE.md`](ARCHITECTURE.md) "backend-foundation").

- The entity playbook's step 10 builds a new entity's backend side (model,
  schemas, migration, router, tests), copied from the Widgets demo's
  `backend/app/routers/widgets.py` and its neighbours. `npm run
  verify:backend` fails until the backend matches `openapi.yaml`.
- Setup and hosting are in the app's `docs/cloud-postgres.md` (a hosted
  database), `docs/home-lab-postgres.md` (one on a server you run) and
  `docs/deploy.md`.
- Not using it (a Notion-backed app, say)? Delete `backend/`,
  `docker-compose.yml` and the `verify:backend` script.

## Adopting the backend package (4.25)

For an app made before 4.25.0, whose `backend/app/` holds its own copies of
the files the package now owns. Do it after the app is on the npm package
4.25.0 or later, and its backend has the 4.0 sign-in files (an app on 3.x
takes "Moving a 3.x app to 4.0" below first). No migration: the tables
already exist, with the same names and columns.

1. **Pin it.** In `backend/pyproject.toml`, add
   `"ui-foundation-backend==<the npm package's version>",` to
   `dependencies`, and `pip install -e ".[dev]"` in `backend/`. If the app
   checks Python dependencies against an allowlist (`deps-allowlist.json`'s
   `python` list, 4.34), add it there.
2. **Delete the copies** the package owns: `app/db.py`,
   `app/openapi_responses.py`, `app/security.py`, `app/totp.py`,
   `app/login_limits.py`, `app/rate_window.py`, `app/error_reporting.py`,
   `app/errors.py`, `app/deploy_checks.py`, `app/spa.py`,
   `app/routers/auth.py`, `app/routers/environment.py`,
   `app/routers/client_errors.py`, `app/routers/oauth.py` and
   `scripts/set_password.py`, `scripts/enable_totp.py`,
   `scripts/disable_totp.py`. First diff each against the template at the
   tag the app came from: an app's own change to one is a fork to raise
   here, not to lose.
3. **Re-export** where the app imports `app.*` names, as the template's
   files at 4.25.0 do (copy them): `app/db.py`, `app/openapi_responses.py`,
   `app/security.py`, `app/errors.py` and `app/spa.py` become re-exports;
   `app/models.py` imports `User`, `Session`, `LoginFailure`,
   `RecoveryCode`, `PendingLogin`, `OAuthClient`, `OAuthCode`, `OAuthGrant`
   from `foundation_backend.models` (as `X as X`) and keeps the app's own
   models; `app/schemas.py` the same for the foundation's schemas
   (`CamelModel`, `Page`, `UserOut`, the sign-in and error bodies);
   `app/config.py` calls `load_dotenv()`, then
   `from foundation_backend.config import *`, then keeps only the app's own
   settings (`STATIC_DIR` stays the app's: its default is relative to the
   app's file). Code that turned a plain `postgresql://` or provider URL
   into asyncpg's goes too: the package does that from 4.26. Other imports of the deleted modules
   (`from app.totp import …`, `from app.routers.auth import get_current_user`)
   become `foundation_backend.…`.
4. **`main.py`** includes the package's routers:
   `from foundation_backend.routers import auth, client_errors, environment, oauth`,
   then `auth.router`, `client_errors.router` and `environment.router`
   under `/api`, `oauth.router` at the root if the app has AI chats, and
   `auth.register_router` only if people make their own accounts (an app
   without `/auth/register` in its `openapi.yaml` leaves it out; that is
   the route a copied `auth.py` used to have deleted).
   `production_problems` comes from `foundation_backend.deploy_checks`.
5. **Tests:** delete the copies of `test_auth.py`, `test_login_limits.py`,
   `test_totp.py`, `test_environment.py`, `test_deploy_checks.py`,
   `test_error_reporting.py`, `test_spa.py`, `test_signed_in.py` and
   `tests/signed_in.py` (the package runs them); import `session_cookie`
   from `foundation_backend.testing.signed_in`. A test that changes one of
   the package's settings patches `foundation_backend.config` (or the
   module that imported it), not `app.config`, whose copy the package
   never reads.
6. **Scripts and docs:** `python -m foundation_backend.scripts.set_password <email>`
   (and `enable_totp`, `disable_totp`), run from `backend/`, replace the
   deleted scripts; point the app's deploy docs at them.
7. `npm run verify:backend`, and the Postgres check if the app has one.
   The Docker image installs the package from `pyproject.toml`; check that
   it builds.

From then on, `ui-foundation-backend` moves with the npm package: bump
both to the same version, run any migration the changelog names for it,
then `npm run verify:backend`.

## Moving to the shared MCP, jobs and push (4.35)

4.35 moves the template's MCP tools, scheduled jobs, Web Push and
reminders into `ui-foundation-backend` (#230), as 4.25 did for sign-in.
Nothing changes on the wire or in the database, so an app that keeps its
own copies keeps working; it just stops getting their fixes. To take
them (in `backend/`):

1. **Pin it.** `ui-foundation-backend==4.35.0` (with `[push]` if the app
   sends reminders, or keep its own push extra), then `pip install -e ".[dev]"`.
2. **Delete the copies** the package now owns: `app/mcp_tools.py`,
   `app/routers/mcp.py`, `app/jobs.py`, `app/routers/jobs.py`,
   `app/push.py`, `app/reminders.py`, `app/routers/push.py`,
   `scripts/check_jobs_live.py`, `scripts/generate_vapid_keys.py`,
   `scripts/send_test_push.py`, and the tests `tests/test_jobs.py`,
   `tests/test_push.py`, `tests/test_reminders.py` (the package runs
   them). Keep a test of the app's own jobs, and `tests/test_mcp.py` for
   its own entities.
3. **Re-export** the four tables from `foundation_backend.models` in
   `app/models.py` (`McpAuditEntry`, `JobRunRecord`, `PushSubscription`,
   `Reminder`) and delete their classes; the same for the job and push
   schemas in `app/schemas.py`. Delete `JOBS_ENABLED`, `JOB_RUNS_KEEP_DAYS`,
   `PUSH_*` and `VAPID_*` from `app/config.py` (its star import brings
   them). A test that monkeypatches one patches `foundation_backend.config`.
4. **`app/mcp_entities.py`** keeps only the app's entities: import
   `ListArgs`, `McpEntity` and `register_entities` from
   `foundation_backend.mcp`, delete the class definitions and
   `check_entities`, and end with `register_entities(ENTITIES)`.
5. **`app/main.py`**: import `jobs`, `push`, `reminders` from
   `foundation_backend`, the routers from `foundation_backend.routers`
   (`jobs`, `mcp`, `push`), and `app.mcp_entities` once so its entities
   are registered. The template's `main.py` at the 4.35.0 tag is the
   reference. A job of the app's own imports `register_job` from
   `foundation_backend.jobs`.
6. **Scripts:** `scripts/verify.sh`'s mypy list loses the moved scripts;
   `check-backend-postgres.sh` runs `python -m
   foundation_backend.scripts.check_jobs_live`; `docs/deploy.md`'s VAPID
   and test-push commands are `python -m foundation_backend.scripts.<name>`.
7. No migration: the tables are the same. `npm run verify:backend`.

## Adding AI chats (MCP) to a 4.x app

4.2 adds an MCP endpoint to the reference backend. The package and the
contract don't change, so an app without a backend, or one that doesn't
want chats reaching its data, does nothing.

An app on 4.35 or later has the tools, the routers and the tables from
`ui-foundation-backend`, so it does only steps 3 to 5: its own
`app/mcp_entities.py` (ending with `register_entities(ENTITIES)`),
`tests/test_mcp.py` and the settings. The first two steps are for an app
whose backend is still copied in:

1. From the template at the 4.2.0 tag, copy `app/mcp_entities.py`,
   `app/mcp_tools.py`, `app/rate_window.py`, `app/routers/mcp.py`,
   `app/routers/oauth.py`, `scripts/check_mcp_live.py` and
   `tests/test_mcp.py`. Add migration `0011_mcp.py`, renumbered onto the
   app's own chain.
2. Apply the changes to `app/models.py` (four tables), `app/config.py`
   (the `MCP_*` settings), `app/main.py` (the two routers, and the new
   `production_problems` arguments) and `app/deploy_checks.py`.
3. Rewrite `ENTITIES` in `app/mcp_entities.py` for the app's own
   entities: for each, its router functions, `out`, `title`, `summary`,
   `filters`, `sorts`, `relations` and the create/update schemas, and
   `path` (4.6) for an entity whose pages sit under a section
   (`/media/channels`). Leave
   out `create` and `update` for an entity chats should only read. Update
   `tests/test_mcp.py`'s expectations to match.
4. Read the template's `docs/deploy.md` "AI chats (MCP)", set
   `MCP_ENABLED=true` and `MCP_PUBLIC_URL`, and let the MCP paths through
   any access proxy.
5. `npm run verify:backend`.

## Moving a 5.x app to 6.0 (Graphite and Silver)

6.0 replaces Graphite and Sky with Graphite and Silver, a neutral one.
Nothing else changes, and the contract and the backend are untouched.

1. **Upgrade and sync:** `npm install @tristan2828/ui-foundation@^6.0.0`,
   set `ui-foundation-backend==6.0.0` in `backend/pyproject.toml`, then
   `npx ui-foundation sync`.
2. **Graphite and Sky.** If the app names `graphite-sky` (in
   `FoundationProviders`' `palette`, `pwa({ palette })`, or an a11y
   suite's `palettes`), tsc points at it. Pick `graphite-silver` or
   another of the four. Devices that saved Sky start on the app's
   default. If the app's own CSS reads `--palette-graphite-sky-*`, it
   is now `--palette-graphite-silver-*`.
3. `npm run verify`.

## Moving a 4.x app to 5.0 (four graphite palettes)

5.0 removes three dark palettes. Nothing else changes, and the contract
and the backend are untouched.

1. **Upgrade and sync:** `npm install @tristan2828/ui-foundation@^5.0.0`,
   set `ui-foundation-backend==5.0.0` in `backend/pyproject.toml`, then
   `npx ui-foundation sync`.
2. **A removed palette.** If the app names `indigo-cyan`, `indigo-rose` or
   `violet` (in `FoundationProviders`' `palette`, `pwa({ palette })`, or
   an a11y suite's `palettes`), tsc points at it. Pick one of
   `graphite-periwinkle`, `graphite-amber`, `graphite-sky` or
   `graphite-green`. Devices that saved a removed one start on the app's
   default.
3. **Raw palette primitives.** If the app's own CSS or code reads
   `--palette-<name>-*`: the greys are `--palette-graphite-background`,
   `-panel`, `-raised`, `-border`, `-strong-border`, `-text` and `-dim`.
   Only a main colour's five (`-accent`, `-accent-light`, `-accent-deep`,
   `-on-accent`, `-second`) stay under the palette's own name. The
   semantic tokens (`--primary`, `--card` and the rest) are unchanged.
   Run `grep -rn "palette-" src` to find any.
4. `npm run verify`.

## Moving a 3.x app to 4.0 (sign-in limits and two-step sign-in)

4.0 changes the foundation's part of the contract (`POST /auth/login`), so
`check-contract` fails until the app's spec has it. Do it as one change:

1. **Upgrade and sync:** `npm install @tristan2828/ui-foundation@^4.0.0`,
   then `npx ui-foundation sync`.
2. **The contract.** From
   `node_modules/@tristan2828/ui-foundation/openapi/foundation.yaml`, copy
   into the app's `openapi.yaml`: `/auth/login`'s new `202` and `429`
   responses, `maxLength: 1024` on `LoginRequest.password`, and the
   `LoginNextStep` schema and `RateLimitedError` response. For two-step
   sign-in also copy the `/auth/login/totp` path with `TotpLoginRequest` and
   `SignInExpiredError` (the path is `x-optional`: an app whose backend has
   no second step may leave all three out). Then `npm run gen:api`.
3. **The app's code**, where tsc points:
   - `useAuth().login` now resolves to a `SignInResult`
     (`signed-in`, `totp` or `restart`), not `void`, and the context has
     `submitTotp`. `LoginRoute` handles both steps; an app's own sign-in
     screen must handle `totp`. A hand-built `AuthContextValue` (a story, a
     test) needs `login` to return `{ status: 'signed-in' }` and a
     `submitTotp`.
   - `AppError` has a new kind, `rate_limited`, with `retryAfterSeconds`. A
     `Record<AppError['kind'], …>` needs an entry for it.
   - `ApiResponse` (from `/gateway`) has `headers`. A test fake that builds
     one needs them. `toAppError` takes them as an optional third argument;
     pass `res.headers` for a 429's `retryAfterSeconds`.
4. **The backend** (copied in, so by hand). `verify:backend`'s conformance
   check fails until the backend documents the 202 and the 429. From the
   template at the 4.0.0 tag, copy `app/login_limits.py`, `app/totp.py`,
   `scripts/enable_totp.py` and `scripts/disable_totp.py`. Then apply the
   changes to `app/routers/auth.py`, `app/models.py`, `app/schemas.py`,
   `app/config.py`, `app/openapi_responses.py` and `app/errors.py` (which
   now keeps an `HTTPException`'s headers, so the 429 gets `Retry-After`).
   Add migration `0010_login_limits_totp.py`, renumbered onto the app's
   own chain, and the tests `tests/test_login_limits.py` and
   `tests/test_totp.py`. The changes are in `CHANGELOG.md` 4.0.0.
5. **Deploy:** `alembic upgrade head`, and read the template's
   `docs/deploy.md` "Sign-in limits" (uvicorn's `--proxy-headers`, the
   lockout trade-off) and "Two-step sign-in" (the scripts, recovery, and
   encrypted backups). Then turn TOTP on per account with
   `scripts/enable_totp.py` (once the app is on the backend package, 4.25:
   `python -m foundation_backend.scripts.enable_totp`).
6. `npm run verify` and `npm run verify:backend`.

## Moving a 2.x app onto the package (3.0)

Apps created before 3.0 installed the shadcn registry and hold their own
copy of every foundation file. Moving one onto the package means deleting
those copies and importing the package instead. Do it as one change, on a
branch, with the app's `verify` green before and after.

1. **Allow and install the package.** Add `@tristan2828/ui-foundation` to
   `deps-allowlist.json`, then `npm install @tristan2828/ui-foundation@^3`.
2. **Carry forks over as configuration first.** Go through the app's
   `foundation.json` `forked` map (or its drift-check script's `FORKED`) and
   find each fork's replacement in 3.0. A fork with no replacement is either
   the app's own (build it on top of the package, step 3 of "Changing the
   foundation") or worth raising upstream before migrating.
   - `app-shell.tsx`: the nav moves to `src/nav.ts` and is passed as
     `<AppShell title nav sidebarExtra defaultSidebarOpen />`.
     `sidebarExtra` holds extra sidebar groups (external links, say).
     Reading back the sidebar cookie, the collapsed-rail footer and a
     top-centre `Toaster` are built in.
   - No self-service sign-up: render `<LoginRoute registerPath={null} />`,
     drop the `/register` route and `e2e/register.spec.ts`. The package's
     `register()` stays but goes unused, and `/auth/register` may be left
     out of `openapi.yaml`, along with `RegisterRequest` (from 3.1.0;
     `check-contract` requires only what the paths the app has reach).
   - `entity-form.tsx` delete-on-edit: `EntityForm`'s `danger` slot.
3. **Delete the foundation's files from the app.** Every file the package
   now provides:
   - `src/components/ui/` primitives the package ships (see its README).
     Keep any the app added itself.
   - `src/components/app/`, `src/components/theme-provider.tsx`,
     `src/auth/`, `src/hooks/`, `src/api/contracts.ts`,
     `src/api/query-client.ts`, `src/api/transport/`,
     `src/api/gateway/{errors,auth}.ts`, `src/mocks/e2e-hooks.ts`,
     `src/styles/theme.css`, `src/routes/{login,login-schema,register,register-schema,return-path}.ts(x)`
   - their unit tests (`tests/return-path.test.ts`, `tests/gateway/auth.test.ts`, …)
   - `scripts/check-deps.mjs`, `scripts/check-foundation-drift.mjs`,
     `foundation.json`, and the old copied `docs/add-an-entity.md`,
     `docs/design-language.md`, `docs/cell-patterns.md`,
     `docs/column-options.md`, `docs/entities/_template.md`
4. **Point the imports at the package**, starting from the template at the
   same tag for each file's shape:
   - `@/components/ui/<name>` → `@tristan2828/ui-foundation/ui/<name>`
   - composites, `useAuth`, `useTableUrlState`, `useDebouncedValue`,
     `createQueryClient`, `Page`/`AppError`/`QuerySpec` →
     `@tristan2828/ui-foundation`
   - the gateway's `./errors` → `@tristan2828/ui-foundation/gateway`
   - `src/index.css`: `@import "tailwindcss";` then
     `@import "@tristan2828/ui-foundation/styles.css";`, plus the app's own
     rules after them
   - `src/main.tsx`: `<FoundationProviders mockMode={IS_MOCK_MODE}>`, and
     `await startMockWorker(worker)` from `@tristan2828/ui-foundation/mocks`
     in place of `worker.start()` and `exposeMswForE2E(worker)`.
     Keep the *literal* `import.meta.env.VITE_API === 'real'` check around
     the MSW import, or `build:real` still bundles MSW
   - `src/mocks/`: spread `authHandlers` into the handler list and call
     `resetMockAuth()` from the app's reset. The app's own copy of the auth
     handlers and user store goes
   - `src/lib/utils.ts`: `export { cn } from '@tristan2828/ui-foundation'`
     (for primitives the app adds with shadcn)
   - `eslint.config.js`: `import uiFoundation from '@tristan2828/ui-foundation/eslint'`
     and `export default [...uiFoundation()]`
   - `e2e/a11y.spec.ts` and `e2e/mock-mode-banner.spec.ts`: the
     `defineA11ySuite` / `defineMockModeBannerSuite` calls from
     `@tristan2828/ui-foundation/testing`, each inside the file's own
     `test.describe(...)` so the spec can be selected by file (see the
     template's specs). `e2e/global.d.ts` becomes one
     line: `import '@tristan2828/ui-foundation/testing'`
5. **Scripts.** Replace `node scripts/check-deps.mjs` in `verify:fast` with
   `ui-foundation sync --check && ui-foundation check-contract && ui-foundation check-deps`,
   and drop `check:foundation`. The template's `package.json` has the exact
   lines.
6. **Sync the conventions.** `npx ui-foundation sync`. It puts the
   foundation block at the top of `AGENTS.md`. Delete the older copy of the
   foundation's sections below it, keeping only the app's own notes.
7. **`npm run verify`.** Lint names every import still pointing at a
   deleted file, `check-contract` names any drift in `/auth/*` or the error
   bodies, and the Playwright suite proves the screens still work.

## Before 3.0: apps on the registry

Tags `v1.0.0` to `v2.1.x` were a shadcn registry
(`npx shadcn add Tristan2828/ui-foundation/starter#<tag>`). Those tags still
install exactly as they did. For how 2.x apps took releases, read this file
at a 2.x tag.

## Adding soft delete to a 4.x app

4.3 makes the Widget reference soft-delete and adds `delete` and `restore`
to MCP. The package doesn't change; an app adopts it per entity, by hand,
and only for entities whose plan says "soft-deleted":

1. A migration adding a nullable, commented `deleted_at timestamptz`
   (`0012_widget_soft_delete.py`), and the field on the model.
2. In the router: DELETE sets it, a `restore` POST clears it, the list
   filters on it (`deleted` parameter), and the get/update lookup treats a
   deleted record as missing (`_get_or_404`).
3. In `openapi.yaml`: the `deleted` parameter and the `restore` operation;
   then `npm run gen:api`, the gateway's `restore`, a restore mutation, the
   mocks, and an Undo on the delete toast.
4. For MCP: set `delete` and `restore` on the entity's `McpEntity`, add
   `deleted` to its filters. From 4.35 that is all: the package's
   `foundation_backend.mcp_tools` has `tool_delete` and `tool_restore`. An
   app whose `app/mcp_tools.py` is still its own copy also copies those
   two and their definitions from the template at the 4.3.0 tag.
5. `npm run verify` and `npm run verify:backend`.
