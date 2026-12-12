# Entity Scaffolding: Plan

**Status:** a plan, not a build. Package 6.36.0. Five PRs, smallest
first. PR 1 can start now. PRs 2 to 5 wait on the two API-shape questions
in [`BLOCKERS.md`](../BLOCKERS.md) ("Entity scaffolding: two API shapes").
Each section below gives the recommended option as the design; if the
developer picks another, that PR's section is rewritten before it is built.

## Why

Every app copies the template's entity, file for file
([`add-an-entity.md`](../../packages/ui-foundation/conventions/docs/add-an-entity.md)
steps 5, 6, 8 and 10). One real app's module of 18 entities was measured.
These blocks were copied, not designed:

| Layer | Copied block | Copies |
|---|---|---|
| Backend | owner-scoped get-or-404 | 16 |
| Backend | the list's sort, filter and paginate block | 17 |
| Backend | soft delete and restore | 14 |
| Backend | a `field_error` helper (one 422 on one field) | 11 |
| Backend | live-id and reference checks | 5 or 6 |
| Backend | name uniqueness, checked only in the router | 7 |
| Frontend | the query-hook file and the ~50-line gateway, the template's renamed | 14 |
| Frontend | small table helpers | 10 to 18 |
| Specs | a local wrapper around `forceMswOverride` | 35 of 42 files |
| Specs | the loading, empty and error tests, copied by hand | about 135 |

The fix is three additive pieces. Each can be adopted one entity at a
time, and an entity that doesn't fit keeps its hand-written code:

1. **`foundation_backend.crud`** in `ui-foundation-backend`: helpers a
   router calls.
2. **`entityGateway` and `entityQueries`** in `@tristan2828/ui-foundation`:
   a gateway factory and a query-hook factory for the standard entity
   shape.
3. **`defineStateSuite`** in `@tristan2828/ui-foundation/testing`: a spec
   declares its screens, and the suite writes the loading, empty, error
   and not-found tests.

This is the structure track: it is built against the measured app's need,
and the template's Widgets entity moves onto each piece in the PR that
ships it. That move is the proof the piece works.

**Not in this plan:** the small table helpers (10 to 18 copies). Another
worker is changing `RelatedTable` and `DataTable` now, and the helpers
can't be named until that lands. The last PR adds a `DEFERRED.md` row for
them (see PR 5).

## The pieces in brief

| PR | Piece | Where | Blocked on |
|---|---|---|---|
| 1 | `defineStateSuite` and MSW's `once` | package `/testing`, `/mocks` | nothing |
| 2 | Record helpers: get-or-404, field errors, reference checks, uniqueness, soft delete and restore | `foundation_backend.crud` | BLOCKERS Q2 |
| 3 | List helpers: scope, deleted filter, sort, page | `foundation_backend.crud` | BLOCKERS Q2 |
| 4 | `entityGateway` | package `/gateway` | BLOCKERS Q1 |
| 5 | `entityQueries`, and the playbook on all three | package main entry | BLOCKERS Q1 |

PR 1 comes first because it is the smallest and touches no runtime code,
and because it removes the most copies (about 135 tests).

---

## Piece 3: the state-test helper (PR 1)

### API

```ts
// @tristan2828/ui-foundation/testing
export type StateScreen = {
  /** The test names' prefix: "widgets table", "widget view". */
  name: string
  /** The page to open: '/widgets', '/widgets/1'. */
  path: string
  /** The one request the screen's first render waits on. */
  api: { method?: 'get'; path: string } // '*/api/widgets', '*/api/widgets/1'
  /** Loading: this body is held, the skeleton is asserted, then released. */
  loaded: {
    body: unknown
    /** The level-1 heading once loaded. */
    heading: string | RegExp
    /** The tab's title before and after, when the screen names it. */
    title?: { loading: string; loaded: string }
  }
  /** Empty: answered with this body, then this text and (optionally) this button. */
  empty?: { body: unknown; text: string | RegExp; action?: string }
  /** Error: a 500 once. The error and Try Again show, and Try Again loads the screen. */
  error?: true | { detail: string }
  /** Not found: a 404. "Not found", this text, no Try Again, and `back` returns to `backTo`. */
  notFound?: { text: string | RegExp; back: string; backTo: string }
}

export function defineStateSuite(options: { screens: StateScreen[] }): void

// The building blocks the suite is made of, for a screen that needs a step
// the suite doesn't take (a sign-in first, a tab to open):
export function expectLoadingState(page: Page, screen: StateScreen): Promise<void>
export function expectEmptyState(page: Page, screen: StateScreen): Promise<void>
export function expectErrorState(page: Page, screen: StateScreen): Promise<void>
export function expectNotFoundState(page: Page, screen: StateScreen): Promise<void>
```

Called inside the spec file's own `test.describe`, like `defineA11ySuite`
(the testing entry's header says why). Each state is one test,
named `<name>: loading`, `<name>: empty`, and so on, so a failure names
its screen and state.

The tests it writes:

- **loading:** `forceMswOverride(page, { ...api, body: loaded.body }, { hold: true })`,
  open `path`, assert `[data-state="loading"]` (and `title.loading`),
  release, assert the level-1 heading `loaded.heading` (and
  `title.loaded`), and that the skeleton is gone. Holding the real body
  is the point: the test proves the skeleton gives way to this screen's
  content, not to whatever the mocks hold.
- **empty:** the override answers `empty.body`. Assert `empty.text`, and
  `empty.action`'s button when given.
- **error:** the override answers a 500 **once**, then the normal mocks
  answer. Assert "Something went wrong", the detail when given, and a
  Try Again button. Click it, and assert `loaded.heading` (or, for a
  list, that the skeleton and error are gone). Today only the view's
  spec tests the retry, because a forced override answers every time.
- **not found:** the override answers a 404. Assert "Not found" and
  `notFound.text`, no Try Again, click `notFound.back`, assert the URL is
  `notFound.backTo`.

### What it replaces, and what stays

It replaces the per-spec state tests and the local wrapper around
`forceMswOverride`. It doesn't replace any test that clicks, types or
checks a flow, a validation, a quick action or a sub-record. Those stay
in the entity's spec, with the override helpers they use now. A form's
states (validation, a failed save) stay too, because each form's fields
differ.

### Supporting change: `once` on an override

`MswOverride` gains an optional `once?: boolean`. `exposeMswForE2E`
passes it to the handler (`http[method](path, resolver, { once })`), so
the retry reaches the normal mocks. This is additive. An override without
`once` behaves as it does now. The init script registers the override
again on every page load, so `once` means once per page load. The
suite's error test never reloads, so that is enough.

### The template moves onto it (the proof)

- `e2e/widgets-table.spec.ts`: the loading, the first empty and the
  error test become one `defineStateSuite` screen. The filtered empty
  test stays: it uses the URL, not an override. The local
  `forceWidgetsListOverride` and `waitForMswReady` copies go.
- `e2e/widget-view.spec.ts`: loading, not found and error become a second
  screen. The view's error test gets simpler, because `once` replaces
  its `page.evaluate` handler.
- The template's test count stays the same or grows (the list's error
  test now also checks Try Again). The suite must not make any state
  weaker.

### Tests and gates

- The template's Playwright suite runs the new suite on both screens,
  desktop and `mobile-chrome` where the spec is already listed.
- `consume-test.sh --install-only` runs it in a fresh app.
- **Negative controls**, each written up in the PR: change the empty
  text in `widgets-table.tsx` and the empty test fails. Change
  `loaded.heading` to the wrong heading and the loading test fails after
  the release, not before. Drop `once` from the suite and the error test
  fails on Try Again. Make the view's 404 offer Try Again and the
  not-found test fails.
- `forceMswOverride`'s JSDoc and `add-an-entity.md` step 8 change to
  point at the suite for the four states and at the override for
  everything else. Run `docs:index`, then `sync`.

### Done looks like (PR 1)

- [ ] `defineStateSuite`, the four `expect*State` functions and
      `StateScreen` exported from `/testing`. Each function and the type
      has a JSDoc saying what it asserts.
- [ ] `MswOverride.once` in `src/mocks/override.ts`, honoured in
      `src/mocks/e2e-hooks.ts`.
- [ ] The template's table and view specs use the suite. Their local
      override wrappers are gone, and no state test is lost.
- [ ] Four negative controls run and listed in the PR description.
- [ ] `add-an-entity.md` step 8 rewritten for the suite. `docs:index` and
      `sync` run, and the synced files committed.
- [ ] `CHANGELOG.md` "Unreleased" entry (additive: a minor).
- [ ] `npm run verify` passes.

---

## Piece 1: the backend CRUD helpers (PRs 2 and 3)

The recommended shape (BLOCKERS Q2, option A) is **functions a router
calls**. The router keeps every route, its signature, its docstring and
its `responses`, so three things stay unchanged: the MCP registry
(`mcp_entities.py` calls router functions), the spec conformance check,
and an entity's own code between the helper calls.

### API: `foundation_backend.crud`

```python
from foundation_backend.crud import (
    Owned, Shared, Scope,            # who may see a row
    get_or_404,                      # PR 2
    field_error, item_field_error,   # PR 2
    check_refs, check_item_refs,     # PR 2
    check_unique,                    # PR 2
    soft_delete, restore,            # PR 2
    scoped, live_or_deleted,         # PR 3
    sort_pattern, page,              # PR 3
)

# Who may see a row. There is no default, so a call must say which.
@dataclass(frozen=True)
class Owned:
    user: User
    column: str = "owner_id"         # the model's owner column

@dataclass(frozen=True)
class Shared:                        # a table every signed-in user reads (WidgetCategory)
    pass

Scope = Owned | Shared

async def get_or_404(
    session: AsyncSession,
    model: type[M],
    record_id: int,
    *,
    scope: Scope,
    detail: str,                     # "Widget not found": the wording is the entity's
    deleted: bool | None = False,    # False: live only. True: deleted only (restore). None: no soft delete
    lock: bool = False,              # SELECT ... FOR UPDATE (a versioned update)
    deleted_column: str = "deleted_at",
) -> M: ...
```

Another user's row, a missing row and a row on the wrong side of
`deleted` are the same 404. This is the template's `_get_or_404`
behaviour, now in one place.

```python
def field_error(field: str, msg: str, *, type: str = "value_error") -> RequestValidationError
def item_field_error(field: str, index: int, item_field: str, msg: str, *, type: str = "value_error") -> RequestValidationError
# raise field_error("categoryId", "Category not found", type="value_error.foreign_key")
# loc is ("body", field) or ("body", field, index, item_field): the 422 shape
# openapi.yaml's ValidationErrorBody already describes, so the form binds it.

async def check_refs(
    session: AsyncSession,
    model: type[M],
    ids: Iterable[int],
    *,
    field: str,
    scope: Scope,                    # another user's record is as unknown as a missing one
    live: bool = True,               # a soft-deleted record is unknown too (the live-id check)
    msg: str = "unknown ids: {missing}",
    deleted_column: str = "deleted_at",
) -> None: ...

async def check_item_refs(...same, but ids: Sequence[int], item_field: str...) -> None
# One error per bad item, at its own index, as _check_item_categories_exist does.

async def check_unique(
    session: AsyncSession,
    model: type[M],
    column: str,                     # "name"
    value: str,
    *,
    field: str,                      # the wire name: "name"
    scope: Scope,                    # unique per owner, or across a shared table
    exclude_id: int | None = None,   # the record being updated
    live_only: bool = True,          # a deleted record's name is free
    msg: str = "Already in use",
    deleted_column: str = "deleted_at",
) -> None: ...
# Compares lower(trim(value)). A clash is a field_error on `field`.

def soft_delete(record: M, *, audit: Audit, table: str, out: type[BaseModel], deleted_column: str = "deleted_at") -> None
async def restore(
    session: AsyncSession, record: M, *, audit: Audit, table: str, out: type[BaseModel],
    unique: Sequence[UniqueRule] = (), deleted_column: str = "deleted_at",
) -> M
# soft_delete logs the whole record, then sets deleted_at. restore clears it, logs it,
# and refuses with a 409 when a live record has taken one of its unique values since.
```

```python
# PR 3: the list
def scoped(stmt: Select[M], model: type[M], scope: Scope) -> Select[M]
def live_or_deleted(stmt: Select[M], model: type[M], deleted: bool, *, deleted_column: str = "deleted_at") -> Select[M]

def sort_pattern(sort_columns: Mapping[str, Any]) -> str
# "^(name|status|availableFrom|price|checklistState):(asc|desc)$", in the mapping's order,
# for Query(pattern=...). The spec conformance check proves it matches openapi.yaml.

async def page(
    session: AsyncSession,
    stmt: Select[M],
    *,
    offset: int,
    limit: int,
    sort: str | None,
    sort_columns: Mapping[str, Any],
    tiebreak: Any,                   # col(Widget.id): the always-last unique order
) -> tuple[list[M], int]
# Counts the filtered statement, sorts, adds the tiebreak in either direction,
# offsets and limits. Returns (items, total). The router wraps them in its own
# Page, which stays the app's schema.
```

Lower-level choices, decided here:

- **No helper commits.** The route commits, as it does now. Writes stay
  one transaction, and an MCP tool calling the route function gets the
  same boundaries.
- **A write helper takes `audit` as a required argument.** A soft delete
  or restore can't skip the log (the app rules' "Log the entity's
  writes").
- **The scope has no default.** A call without `scope=` is a type error,
  so an unscoped read can't happen by leaving out an argument. `Shared()`
  is the explicit way to say a table has no owner.
- **Filters stay the entity's own.** Every filter is a different column
  or subquery. The router keeps its `if x is not None: stmt = stmt.where(...)`
  lines between `scoped` and `page`. The block that repeats is scope,
  deleted, count, sort, tiebreak and page.
- **Uniqueness is case-insensitive and trimmed**, among live rows, per
  scope. The playbook's section on it (new, in PR 2) tells an app to add
  the matching partial unique index on `lower(name)` (`WHERE deleted_at
  IS NULL`) in its migration. The router check gives the field error.
  The index stops the race between two creates. An `IntegrityError` that
  gets past the check is a 500 that `report_error` sees. Mapping it to
  the field error too waits for a real case.
- **Typing:** the helpers are generic over `M` (a SQLModel table class),
  with a `Protocol` for `id`. The owner and deleted columns are read by
  name, checked with `hasattr` when the call starts, so a wrong name
  fails on its first test, not in production. mypy strict passes with no
  `Any` in a public signature except the column expressions SQLAlchemy
  itself types loosely.
- **Postgres and SQLite alike:** `lock` is `with_for_update` (a no-op on
  SQLite, as now). `lower()` and `trim()` exist on both.

### What stays per entity

The route functions and their signatures. The payload handling (tags,
checklists, pairings, prices). The filters. The response model and its
`Page`. The audit's `created` and `updated` calls with their snapshots
(each route's "before" differs). The version check (`check_version`,
already shared). The wording of every 404 and field error. Hard delete,
which is one `session.delete` and stays in the router. A cascade to
children on soft delete. The MCP registry entry.

### The template moves onto it (the proof)

- `routers/widgets.py`: `_get_or_404` goes (four call sites become
  `get_or_404(..., scope=Owned(user), detail="Widget not found")`).
  `_check_categories_exist` and `_check_item_categories_exist` become
  `check_refs` and `check_item_refs` with `scope=Shared()` and
  `live=False`, since WidgetCategory has no soft delete. Delete and
  restore call `soft_delete` and `restore` (PR 2). The list's scope,
  deleted, count, sort, tiebreak and page lines become `scoped`,
  `live_or_deleted` and `page`, with `sort_pattern(SORT_COLUMNS)` in the
  `sort` query's `pattern` (PR 3). The module docstring still points at
  the operationIds.
- `routers/widget_categories.py`: unchanged. Its list isn't paginated
  and is a typeahead, so it doesn't fit `page`. That is the escape hatch,
  shown in the template.
- **The proof is that nothing else changes.** `tests/test_widgets.py`,
  `test_mcp.py` and `test_write_log.py` pass unedited. Spec conformance
  passes unedited. `check-backend-postgres.sh` passes (the lock and the
  count on Postgres).
- The template has no unique name and no `field_error` call of its own.
  `check_unique` and `field_error` are proven by the package's tests and
  by the first app entity that adopts them (see "The trial"). The
  template doesn't gain a feature it doesn't need.

### Tests and gates

- `packages/backend-foundation/tests/test_crud.py` against
  `tests/minimal_app.py`, with two test-only tables (one owned and
  soft-deleted, one shared, neither in the package's models). It covers:
  another user's row is a 404 from `get_or_404` and unknown to
  `check_refs` and `check_unique`; a deleted row is a 404 unless
  `deleted=True`; `deleted=None` ignores the column; each error's `loc`;
  uniqueness ignoring case, whitespace and deleted rows, and excluding
  the record itself; restore refused with a 409 when its name was
  reused; `soft_delete` and `restore` each writing one audit row;
  `page` with ties in both directions never repeating or skipping a row
  across pages; `sort_pattern`'s output for a known mapping; a misspelt
  column name failing on the call.
- mypy strict on the package (`verify:backend`).
- **Negative controls**, in the PR: remove the owner check from
  `get_or_404` and the cross-user tests fail, in `test_crud.py` and in
  the template's `test_widgets.py`. Remove the tiebreak from `page` and
  the paging test fails. Drop the audit call from `soft_delete` and
  `test_write_log.py` fails.
- `verify:backend`, and `check-backend-postgres.sh` with Docker running.
- The package README's module list gains `crud`. `add-an-entity.md`
  step 10 and "Deleting" name the helpers, and a short new section,
  "Names that must be unique", covers `check_unique` and the index.

### Done looks like (PR 2)

- [ ] `foundation_backend/crud.py` with `Owned`, `Shared`, `get_or_404`,
      `field_error`, `item_field_error`, `check_refs`, `check_item_refs`,
      `check_unique`, `soft_delete`, `restore`. A module docstring says
      what each is for and what stays in the router.
- [ ] `tests/test_crud.py` covering the cases above. The three negative
      controls run and listed.
- [ ] The template's `widgets.py` uses them. `test_widgets.py`,
      `test_mcp.py` and `test_write_log.py` unedited and passing.
- [ ] README and the playbook updated, `docs:index` and `sync` run.
- [ ] `CHANGELOG.md` entry. `verify`, `verify:backend` and
      `check-backend-postgres.sh` pass.

### Done looks like (PR 3)

- [ ] `scoped`, `live_or_deleted`, `sort_pattern` and `page` added to
      `crud.py`, with their tests (paging ties, both directions, count
      with filters, the pattern).
- [ ] `list_widgets` uses them. Its filters are unchanged. Spec
      conformance and `test_widgets.py` pass unedited.
- [ ] The tiebreak negative control run and listed.
- [ ] Playbook step 10 updated. `CHANGELOG.md` entry. `verify`,
      `verify:backend` and `check-backend-postgres.sh` pass.

---

## Piece 2: the gateway and query-hook factories (PRs 4 and 5)

The recommended shape (BLOCKERS Q1, option A) is **two factories, the
two files kept**. The app's gateway module calls the gateway factory and
re-exports the same function names it has today. The hooks file calls the
hook factory and re-exports the same hook names. Nothing above the hooks
file changes, and the layer map and lint stay as they are.

### API: `entityGateway` (PR 4)

```ts
// @tristan2828/ui-foundation/gateway: importable only from src/api/gateway/ (lint, unchanged)
export function entityGateway<
  TRecord extends { id: RecordId },
  TCreate,
  TUpdate,
  TSoft extends boolean = false,
>(options: {
  /** The collection's path: '/widgets'. A record is `${path}/${id}`, restore `${path}/${id}/restore`. */
  path: string
  /** The entity has POST /{id}/restore. */
  softDelete?: TSoft
  /** The list's wire body to a Page. Default: the template's { items, total }. */
  toPage?: (body: unknown, query: QuerySpec) => Page<TRecord>
}): EntityGateway<TRecord, TCreate, TUpdate> & (TSoft extends true ? { restore(id: TRecord['id']): Promise<TRecord> } : {})

export type EntityGateway<TRecord, TCreate, TUpdate> = {
  list(query: QuerySpec): Promise<Page<TRecord>>
  get(id: TRecord['id']): Promise<TRecord>
  create(input: TCreate): Promise<TRecord>            // 201
  update(id: TRecord['id'], input: TUpdate): Promise<TRecord>  // PATCH, 200
  remove(id: TRecord['id']): Promise<void>            // DELETE, 204
}

/** The list's query string, exported for a gateway that doesn't fit the factory. */
export function listQueryParams(query: QuerySpec): URLSearchParams
```

Each method is the template's function as it is now: `safeFetch`, the
status check, `toAppError` on anything else. It lives in the package's
`src/api/gateway/entity.ts`, so the package's Hard Rule (only gateway
modules call the transport) holds unchanged.

The app's module after the move:

```ts
// src/api/gateway/widgets.ts
import { entityGateway } from '@tristan2828/ui-foundation/gateway'
import type { components } from '../schema'

type Widget = components['schemas']['Widget']
type WidgetCreate = components['schemas']['WidgetCreate']
type WidgetUpdate = components['schemas']['WidgetUpdate']

const widgets = entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path: '/widgets', softDelete: true })

export const listWidgets = widgets.list
export const getWidget = widgets.get
export const createWidget = widgets.create
export const updateWidget = widgets.update
export const deleteWidget = widgets.remove
export const restoreWidget = widgets.restore
```

**Typing through codegen**, decided here: the types are passed in
explicitly from the app's generated `components['schemas']`. Nothing is
hand-written, and the factory has no API type of its own. The factory
checks the wire no more than today's `res.body as Widget` casts do,
which is not at all. The guards stay where they are: the gateway tests
derived from the spec (playbook step 3) and the mocks' conformance test.
A version that derives the types from `paths` and the path string
(`entityGateway<paths, '/widgets'>`) would also catch a path paired with
the wrong type. It needs deep conditional types over openapi-typescript's
output, and those break when its shape changes, so it waits until a
mismatch happens in a real app (a `DEFERRED.md` row in PR 4).

**What stays per entity:** any request that isn't one of the five (the
categories' by-ids lookup, a search, an upload, a custom action). These
are written beside the factory in the same module, with `safeFetch` as
now, and can use `listQueryParams`. An entity whose list isn't
`{ items, total }` passes `toPage`. An entity that fits nothing doesn't
call the factory.

### API: `entityQueries` (PR 5)

```ts
// @tristan2828/ui-foundation (main entry: no network, no /gateway import)
export function entityQueries<
  TRecord extends { id: RecordId },
  TCreate,
  TUpdate extends Partial<TRecord>,
>(options: {
  /** The query key's root: 'widgets'. Keys are [root, 'list', query] and [root, 'detail', id], as today. */
  key: string
  gateway: {
    list(query: QuerySpec): Promise<Page<TRecord>>
    get(id: TRecord['id']): Promise<TRecord>
    create?(input: TCreate): Promise<TRecord>
    update?(id: TRecord['id'], input: TUpdate): Promise<TRecord>
    remove?(id: TRecord['id']): Promise<void>
    restore?(id: TRecord['id']): Promise<TRecord>
  }
  /** The record's name, for useRecordUpdate's toasts. */
  name: (record: TRecord) => string
  /** Saves that don't overwrite: adds baseUpdatedAt. Leave it out for an entity without a version. */
  withVersion?: (update: TUpdate, record: TRecord) => TUpdate
}): {
  keys: { all: readonly [string]; list(query: QuerySpec): QueryKey; detail(id: TRecord['id']): QueryKey }
  useList(query: QuerySpec): UseQueryResult<Page<TRecord>, AppError>       // keepPreviousData
  useOne(id: TRecord['id'], options?: { enabled?: boolean }): UseQueryResult<TRecord, AppError>
  useCreate(): UseMutationResult<TRecord, AppError, TCreate>               // seeds detail, invalidates all
  useDelete(): UseMutationResult<void, AppError, TRecord['id']>            // removes detail, invalidates all
  useRestore(): UseMutationResult<TRecord, AppError, TRecord['id']>        // seeds detail, invalidates all
  useSaveField(id: TRecord['id']): ReturnType<typeof useRecordUpdate>      // optimistic, toasts
  useEditField(id: TRecord['id']): ReturnType<typeof useRecordUpdate>     // not optimistic, no toast
}
```

Each hook is the template's hook as it is now, with the same keys, the
same cache handling and the same comments' reasons, now in one place. A
hook whose gateway function wasn't given throws when it is called, with a
message naming the entity and the missing function. TypeScript can't
remove those hooks from the result without types too deep for an app's
errors to stay readable.

The app's hooks file after the move:

```ts
// src/routes/widgets/use-widgets.ts
const widgets = entityQueries<Widget, WidgetCreate, WidgetUpdate>({
  key: 'widgets',
  gateway: { list: listWidgets, get: getWidget, create: createWidget, update: updateWidget, remove: deleteWidget, restore: restoreWidget },
  name: (widget) => widget.name,
  withVersion,
})
export const widgetsKeys = widgets.keys
export const useWidgetsQuery = widgets.useList
export const useWidgetQuery = widgets.useOne
// ...the other five the same way. Every name the routes import is unchanged.
```

**Query keys are part of the contract.** They must be identical to
today's (`['widgets', 'list', query]`, `['widgets', 'detail', id]`).
`RelatedTable`, `useRecordUpdate`'s `listsKey` and an app's own
invalidations depend on them. A unit test pins them.

**What stays per entity:** hooks for the entity's other requests (the
categories' search and by-ids hooks stay as they are), `withVersion`'s
body, and any mutation with its own cache handling. These use `keys`, so
their invalidations match.

### The template moves onto it (the proof)

- PR 4: `src/api/gateway/widgets.ts` becomes the module above.
  `widget-categories.ts` stays hand-written: two non-standard requests,
  the escape hatch shown in the template. `tests/gateway/widgets.test.ts`
  passes **unedited**. It was written from the spec, not from the code,
  which is what makes it the proof.
- PR 5: `src/routes/widgets/use-widgets.ts` becomes the file above. No
  route file changes. The whole template Playwright suite passes
  unedited, as does `msw-leave-after-save.spec.ts`, which depends on the
  detail-cache seeding.

### Tests and gates

- PR 4: package vitest for `entityGateway` with the transport stubbed:
  each method's URL, method, body and expected status; a wrong status
  becoming the `AppError` `toAppError` gives; `listQueryParams`
  (offset, sort, repeated multi-value filters, empty arrays sending
  nothing); a custom `toPage`. A type test (`tsc` on a `.test-d.ts`):
  `restore` exists only with `softDelete: true`.
- PR 5: package vitest for `entityQueries` with a `QueryClient`: the key
  shapes; create and restore seeding the detail; delete removing it;
  every mutation invalidating `[key]`; a missing gateway function's
  error; `useSaveField` and `useEditField` passing the same options
  `useRecordUpdate` gets now.
- **Negative controls:** PR 4, change the create's expected status to
  200 and `tests/gateway/widgets.test.ts` fails. PR 5, change the detail
  key to `[key, 'record', id]` and the key test fails, and so does the
  template's leave-after-save spec.
- Lint: no change to the boundary rules. The PR shows the template's
  `use-widgets.ts` importing nothing from `/gateway`.
- `consume-test.sh --install-only` builds a fresh app on both.

### Done looks like (PR 4)

- [ ] `entityGateway`, `EntityGateway` and `listQueryParams` exported
      from `/gateway`, in `src/api/gateway/entity.ts`, with JSDoc.
- [ ] Vitest and the type test as above. The negative control run and
      listed.
- [ ] The template's `widgets.ts` on the factory, with
      `tests/gateway/widgets.test.ts` unedited and passing.
- [ ] Playbook step 5 shows the factory and when not to use it.
      `docs:index` and `sync` run.
- [ ] `DEFERRED.md` row (and its file): types derived from `paths`, to
      revisit when a path and its type are mismatched in an app.
- [ ] `CHANGELOG.md` entry. `npm run verify` passes.

### Done looks like (PR 5)

- [ ] `entityQueries` exported from the main entry, with JSDoc.
- [ ] Vitest as above. The negative control run and listed.
- [ ] The template's `use-widgets.ts` on the factory. No other template
      file changes, and the Playwright suite passes unedited.
- [ ] Playbook step 6's file list says what the hooks file holds now.
      "The reference files" names the factories. `docs:index` and
      `sync` run.
- [ ] `docs/consuming.md` gains "Moving an entity onto the factories",
      for all three pieces: the steps in "Adopting one entity" below.
- [ ] `DEFERRED.md` row (and its file): the small table helpers (10 to
      18 copies in the measured app), to revisit once the
      `RelatedTable`/`DataTable` work has landed.
- [ ] `CHANGELOG.md` entry. `npm run verify` passes.

---

## Adopting one entity (what an app does)

After bumping both pins to the release that has the piece. Each part is
done on its own, one entity at a time. An entity can take one piece and
not the others.

**Specs:** replace the entity's loading, empty, error and not-found tests
with one `defineStateSuite` call per screen in the same file. Delete the
local override wrapper if nothing else uses it. Run the spec and check
the test count. Every state the old tests covered is a suite test or
still a hand-written one.

**Backend:** replace the router's own `_get_or_404` with `get_or_404`
(the same `detail` wording), its reference checks with `check_refs`, its
`field_error` with the package's, its name check with `check_unique`, and
delete and restore with `soft_delete` and `restore`. Then the list block
with `scoped`, `live_or_deleted` and `page`. Keep every route signature.
The entity's tests must pass **unedited**. A test that has to change
means a behaviour changed. Stop and look before going on. Then run
`verify:backend` and the spec conformance check.

**Frontend:** the gateway module onto `entityGateway`, re-exporting
today's names. Its gateway tests must pass unedited. Then the hooks file
onto `entityQueries`, re-exporting today's names. No route file should
change. Then the entity's Playwright specs, unedited.

**Stop and keep the hand-written code** when an entity doesn't fit: a
list that isn't `{ items, total }` and can't be handled by `toPage`,
records keyed by something other than `id`, a scope that is neither one
owner nor shared (a team, a parent record's owner), or a delete that
does more than mark the row. Note the reason in the trial's measurements.

## The trial: measuring the first entities

The adoption is a measured trial. For each entity moved, the app records:
lines before and after, per file and layer; tests before and after; which
escape hatches it needed; and anything that had to be edited to stay
green that the steps above say shouldn't have. This includes the
behaviour changes the unedited tests caught. The decision points:

- **After the first entity:** if a test had to change for a reason that
  isn't a bug the helper fixed, the piece's API changes here before a
  second entity moves.
- **After three entities in one layer:** if an escape hatch was needed in
  two of them, the factory's options grow to cover it, or the playbook
  says that shape stays hand-written.

The counts go in the release notes for the app (counts only), not into
this repo's docs.

## Risks

- **Typing through codegen.** Explicit type parameters can pair a path
  with the wrong schema without a type error. This is no worse than
  today's casts. The spec-derived gateway tests and the mock conformance
  check catch it at runtime, and `paths`-derived types are deferred
  until it happens (PR 4).
- **Owner scoping.** A helper that reads rows is where a leak would be
  shared by every entity at once. The mitigations: no default scope
  (`Owned` or `Shared` must be named), a cross-user test for every reading
  helper in `test_crud.py`, and the template's own cross-user tests
  passing unedited. Scopes beyond one owner (teams, a parent's owner)
  stay hand-written until an app has one.
- **Soft-delete variants.** Only `deleted_at` as a nullable timestamp is
  covered (the playbook's soft delete), with the column name
  configurable. Retired-by-status needs nothing. Hard delete stays one
  line in the router. Cascades, and a restore that must bring children
  back, stay in the router around the helper call. A restore that would
  duplicate a live unique name is refused with a 409. The restore route's
  `responses` must list 409 for an entity with unique names, and the
  playbook section says so.
- **Uniqueness races.** The router check alone lets two simultaneous
  creates through. The partial unique index the playbook asks for stops
  that. A race that passes the check becomes a 500 rather than a field
  error, which is rare and reported.
- **Escape hatches.** Every factory result is plain functions and hooks
  under the entity's own names, so an entity can replace one with a
  hand-written version without touching its callers. The template keeps
  one hand-written gateway (`widget-categories.ts`) and one router
  (`widget_categories.py`) to show this.
- **A contract that grows by accident.** Every option added to a factory
  is a promise to every app. Options are added only from the trial's
  escape-hatch measurements, never in advance (`DEFERRED.md`
  "Configuration grows from real forks").
- **The playbook drifting from the template.** Each PR updates
  `add-an-entity.md` with the code, and `consume-test.sh` (and a Fresh UI
  Build after PR 5, since the playbook changes in a way that could
  confuse a fresh agent) proves a new agent can follow it.
- **The parallel `RelatedTable`/`DataTable` work.** None of these PRs
  touches those files. PR 5 pins the query keys they rely on.

## Order and size

| PR | Contents | Version | Depends on |
|---|---|---|---|
| 1 | `defineStateSuite`, `MswOverride.once`, the template's state tests, playbook step 8 | minor | — |
| 2 | `crud.py` record helpers, the template's `widgets.py` record routes, playbook step 10, "Deleting" and unique names | minor | Q2 answered |
| 3 | `crud.py` list helpers, the template's `list_widgets` | minor | PR 2 |
| 4 | `entityGateway`, `listQueryParams`, the template's `widgets.ts`, playbook step 5 | minor | Q1 answered |
| 5 | `entityQueries`, the template's `use-widgets.ts`, playbook step 6, `consuming.md`, a Fresh UI Build | minor, finishes the feature | PR 4 |

Every PR is additive, so none needs a major. Each is release-sized: an
app can use it on its own, so each can carry its own minor bump. Whether
it does, or goes out with others, is the orchestrator's call at merge
time. PRs 1, 2 and 4 don't touch
the same code and can be built at once. They share the CHANGELOG and the
playbook, so when several are green together they go out as one release
PR (`AGENTS.md`). An app can adopt each piece as soon as its release is
out.
