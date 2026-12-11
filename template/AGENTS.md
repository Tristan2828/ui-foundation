<!-- ui-foundation:start — synced from @tristan2828/ui-foundation by `npx ui-foundation sync`. Don't edit inside this block: your app's own notes go below it, and a change to the rules belongs in the foundation. -->

# Built on @tristan2828/ui-foundation

## Stack
Vite + React 19 + TypeScript, Tailwind v4, shadcn/ui (Base UI primitives),
React Router v7, TanStack Query. The shared layer — primitives, the
`DataTable`/`EntityView`/`EntityForm` composites, the app shell, auth,
the gateway error seam, design tokens, lint rules — is the npm package
`@tristan2828/ui-foundation`, updated by bumping its version. Everything in
`src/` is this app's own. The backend's auth and security layer (sign-in,
sessions, limits, TOTP, error reporting, deploy checks) is the pip package
`ui-foundation-backend` (`foundation_backend`), pinned in
`backend/pyproject.toml` to the same version; never copy one of its
modules into `backend/app/`.

Contract-first: `openapi.yaml` is the source of truth and is owned by this
app. In development MSW serves the contract, so there may be no backend at
all.

Pinned tool versions live in `deps-allowlist.json` (`tools`). Never use
`@latest` for a tool command. (`ui-foundation check-deps` refuses one in
`package.json`'s scripts.)

## Hard Rules
Each rule names the check that enforces it. If you hit the check, the check
is right. Do not disable, skip, or work around it. (Enforced:
`ui-foundation check-lint-disables` in verify refuses a comment that
switches off one of these rules' lint, or every rule at once.)

- NEVER copy a file out of `node_modules/@tristan2828/ui-foundation` to
  change it, and never patch it in place. Configure it through its props, or
  raise the change for the foundation (see "Changing the Foundation"). A
  copied composite is a file maintained twice with nothing saying so.
  (Enforced: lint forbids importing the package's internals, and a shipped
  primitive from anywhere but the package.)
- NEVER hand-roll a component that exists in shadcn. Import it from
  `@tristan2828/ui-foundation/ui/<name>` if the package ships it; otherwise
  run `npx shadcn@<tools.shadcn> add <name>` into `src/components/ui/`. If
  that also writes a primitive the package ships (a dependency of the one
  you asked for), delete the copy and import the package's. (Enforced: lint
  rejects `@/components/ui/<name>` for any primitive the package ships.)
- NEVER add a dependency that is not in `deps-allowlist.json`, npm or
  Python (its `python` list, for `backend/pyproject.toml`, each pinned
  with `==`). If you believe one is needed, write the case in
  `docs/BLOCKERS.md` and stop. (Enforced: `ui-foundation check-deps` in
  verify; `python -m foundation_backend.scripts.check_deps` in
  verify:backend.)
- NEVER hand-write an API type. All types come from `src/api/schema.d.ts`,
  generated from `openapi.yaml`. If a type is missing, run `npm run gen:api`.
  (Enforced: codegen diff in verify.)
- NEVER change the foundation's part of `openapi.yaml` — the `/auth/*` and
  `/environment` paths and the error envelopes. The package's code calls exactly those shapes.
  (Enforced: `ui-foundation check-contract` in verify.)
- NEVER use a raw hex value or a Tailwind palette color (`bg-blue-500`).
  Semantic tokens only: `bg-primary`, `text-muted-foreground`. (Enforced:
  the foundation's ESLint token rule; axe contrast in light and dark mode,
  `e2e/a11y.spec.ts`.) The one exception is an app's `--brand-<name>`
  tokens, for logos and brand marks only (`docs/foundation/design-language.md`
  "Logos and brand marks").
- NEVER fetch in `useEffect`. All server state goes through TanStack Query.
  (Enforced: eslint-plugin-query + the no-bare-fetch rule.)
- NEVER read auth state outside `useAuth()`. The package exports nothing
  else that knows how auth works. (Enforced: the package's exports.)
- NEVER import `@tristan2828/ui-foundation/gateway` outside
  `src/api/gateway/`. Components and hooks call a gateway module through
  TanStack Query. (Enforced: no-restricted-imports.)
- NEVER add a database table or column without a comment. The migration
  that creates it also runs `COMMENT ON TABLE` / `COMMENT ON COLUMN`,
  saying what it holds in words someone with only database access can use:
  units, what null means, which table an id points at. A second agent with
  credentials and no repo reads the schema alone. Applies to an app with a
  Postgres backend. (Enforced: `backend/scripts/check_db_comments.py`, run
  by `scripts/check-backend-postgres.sh` after `alembic upgrade head`.)
- NEVER let a backend-shaped response reach a component. Paginated data is
  `Page<T>`. Failures are `AppError`. Queries are `QuerySpec`. The gateway
  translates; nothing above it knows the wire format. (Enforced: gateway
  return types are the contracts; tsc.)
- NEVER write a gateway test by reading the gateway. Tests come from
  `openapi.yaml`. (Enforced in Claude Code: the spec-tester subagent cannot
  read `src/api/gateway/`. In other tools: write them before the gateway
  exists — `docs/foundation/add-an-entity.md` step 3.)
- NEVER name a file in PascalCase or snake_case. Kebab-case everywhere —
  routes, components, hooks, tests (`widget-form.tsx`, not
  `WidgetForm.tsx`). (Enforced: eslint-plugin-check-file.)
- NEVER edit a synced file: this block, `docs/foundation/`, and the agent
  files under `.claude/` and `.codex/` that `ui-foundation sync` writes.
  (Enforced: `ui-foundation sync --check` in verify.)

## Required States
Every data view handles: loading, empty, error, and success. Use
`<Skeleton>`, `<Empty>`, and the error boundary — `DataTable` already does,
and `EntityView` (one record) adds not found: a plain 404, never a retry.
A small widget on a hub page is a `WidgetCard`, which holds all four for
its own data, its error inside the card (folded, its `summary` follows
the same states); a hub's place (a module, with
one live number) is a `ModuleCard` in a `ModuleStrip`, the same way.
A box of several things a screen draws itself is a `FactList` with its
`emptyText` ("No guides yet."), never an empty list.
Every screen has one Playwright test per state, forced via MSW overrides
(`@tristan2828/ui-foundation/testing`).

## Design Language
Colour, tone, badges, cell patterns and density follow
`docs/foundation/design-language.md` and `docs/foundation/cell-patterns.md`.
The long docs in `docs/foundation/` open with an index of their sections
and steps, each with the lines it spans: read the index, then only the
lines you need.
A pattern the foundation lacks is worth raising there: the design language
grows in the package so every app gets it, with axe contrast coverage in
both themes.

## Timed Screens
A screen that runs on its own for minutes (a timer, a player, a paced
routine) is built from the package's parts: `SessionView`,
`useSessionClock`, `useWakeLock`, the audio cues and `useMuted`. Follow
`docs/foundation/timed-screens.md`, including its Playwright recipe
(`clock.install()` before `goto`, then `fastForward`, never `runFor`).

## Controls
A screen driven by keys or a game controller declares its controls once
(each action with its keys and pad buttons) and uses `useControls`, never
a `keydown` listener of its own; its legend is `ControlsLegend` from the
same table. Follow `docs/foundation/controls.md`, and test the pad with
`fakeGamepad` from `@tristan2828/ui-foundation/testing`.

## Reminders
A notification at a time the user chose, with the app closed, is Web
Push: `pwa()` in `vite.config.ts`, `AllowReminders` with
`usePushPermission()`, and the backend's `send_push` and reminders job.
Follow `docs/foundation/reminders.md`. Never ask for notification
permission on page load: only from the click on "Allow Reminders".

## Scope and Stopping
- Do the task you were given. Its tests, its docs and anything it breaks
  are part of it; a refactor or a feature nobody asked for is not. Ideas
  beyond the task go in the app's backlog, not in code.
- A task is done when the app's gate passes, not when it feels complete:
  `npm run verify`, unless the app's own section below names its gate. Do
  not report a task complete on a failing gate. The developer reviews
  results (the running app, a screenshot, an options page), not every
  line, so the gates are the safety net.
- If the gate cannot pass without breaking a Hard Rule, an instruction
  conflicts with current library docs, or the change would exceed the
  task's scope: stop. In a chat with the developer, ask them; working
  alone, write `docs/BLOCKERS.md` (what, why, what you tried). Do not
  guess past it, and do not widen the task to get around it.

## Correct Patterns
```tsx
// Error handling — AppError, never a raw response
const widgets = useWidgetsQuery(query)
if (widgets.error) return <ErrorState error={widgets.error} onRetry={() => widgets.refetch()} />
// Try Again shows only for the kinds a retry can fix, busy while the
// refetch runs. A form's failed save is a Notice, not an ErrorState.

// Validation — server field errors bind straight to the form
form.setError(field, { message: err.fieldErrors[field][0] })

// Color — semantic tokens only
<div className="bg-card text-card-foreground border-border" />

// Forms — FieldGroup wraps every field, never a bare <label>+<input> stack
<FieldGroup>
  <Field>
    <FieldLabel htmlFor="name">Name</FieldLabel>
    <Input id="name" {...register('name')} />
  </Field>
</FieldGroup>
```

## Tooling
Look up shadcn component APIs with `npx shadcn@<tools.shadcn> view <name>`
before guessing props — component APIs move between releases and training
data lags them. The package's own props are in its type declarations
(`node_modules/@tristan2828/ui-foundation/dist/**/*.d.ts`).

## Adding an Entity
Follow `docs/foundation/add-an-entity.md` (in Claude Code, `/new-entity
<Name>` is a shortcut to it). It builds from the entity's plan,
`docs/entities/<entity>.md`; if there's no plan, work one out with the
developer first. Never guess the fields. The files it copies are the
Widgets demo's until the app removes it; after that, the `### Reference
files` section below names the app's own.

## Upgrading the Foundation
The foundation is two packages released together at one version:
`@tristan2828/ui-foundation` (npm) and `ui-foundation-backend` (pip,
pinned in `backend/pyproject.toml`). Move both, to the same version, in
one change. An app with no `backend/` skips the backend steps.
1. **Read every release you're skipping first.** In
   https://github.com/Tristan2828/ui-foundation/blob/main/CHANGELOG.md,
   read each version's entry after the app's, up to and including the new
   one, and list what each asks of an app: a migration to copy, a file,
   prop or route to change, an upgrade section in the foundation repo's
   `docs/consuming.md`. The table at the changelog's top, "What an app
   must do, by version", lists those in one place; the entries have the
   details. A minor release can need a migration too, so read
   them all; the GitHub release notes don't carry these steps.
2. **Bump both pins:**
   ```bash
   npm install @tristan2828/ui-foundation@<version>
   ```
   and in `backend/pyproject.toml`, the `ui-foundation-backend` line to
   `==<version>` (keeping any extras, such as `[push]`), then
   `pip install -e ".[dev]"` in `backend/`.
3. **`npx ui-foundation sync`.** It rewrites this block,
   `docs/foundation/` and the agent files; commit what it writes.
4. **Copy each migration the entries name** from the installed package's
   `foundation_backend/migrations/` (its `README.md` says what each
   creates) onto the end of `backend/migrations/versions/`: renumber it,
   and set its `down_revision` to the app's current head. Then
   `alembic upgrade head` on the development database.
5. **Take every other step the entries list**, oldest release first.
6. **`npm run verify` and `npm run verify:backend`**, and
   `scripts/check-backend-postgres.sh` where Docker runs. `verify` checks
   only the frontend: a green one with the backend unchecked can still
   fail on deploy.

## Changing the Foundation
The package is shared by every app. When this app needs something it
doesn't do:
1. Prefer a prop or slot the package already has.
2. If the change is generic — another app would want it — raise it in the
   foundation repo (an issue, or a PR against `packages/ui-foundation`), and
   build this app's screen once the release ships. That's the path a fix
   takes to reach every app.
3. If it is truly this app's alone, build it in `src/` on top of the
   package's exports — a new component, not a modified copy of one.

<!-- ui-foundation:end -->

## This app

The foundation's template: a working app with one demo entity, Widgets
(`src/routes/widgets/`, `docs/entities/widget.md`), which is the reference
to copy when adding an entity. Replace this section with what the app is,
and anything an agent needs that the rules above don't cover.

- Screens: `src/routes/`; routes in `src/App.tsx`; sidebar in `src/nav.ts`.
- Data: `openapi.yaml` → `src/api/schema.d.ts` (generated) →
  `src/api/gateway/` → TanStack Query hooks beside each screen.
- Mocks: `src/mocks/` (MSW), validated against `openapi.yaml` by
  `tests/mocks/conformance.test.ts`.
- Backend: `backend/`, a reference implementation of `openapi.yaml`
  (`npm run verify:backend`; `scripts/check-backend-postgres.sh` against
  real Postgres).

### Reference files

What `docs/foundation/add-an-entity.md` copies for each pattern. Here, the
Widgets demo. Before deleting the demo, rewrite each row to name this
app's own file for that pattern, and drop a row only if no entity here
uses the pattern (the playbook then stops and asks).

| Pattern | Copy |
|---|---|
| Gateway module and its contract tests | `src/api/gateway/widgets.ts`, `tests/gateway/widgets.test.ts` |
| Query hooks, mutations, saving one field (`useSaveWidgetField` for quick actions, `useEditWidgetField` for editing in place) | `src/routes/widgets/use-widgets.ts` |
| Form schema, form ↔ wire conversion | `src/routes/widgets/widget-schema.ts` |
| Table, toolbar filters, URL state, its empty states, Show Deleted with Restore | `src/routes/widgets/widgets-table.tsx` |
| Saved views, columns per view | `VIEWS` and the "Saved views" group in `widgets-table.tsx` |
| Columns, stable column definitions, title linking to the view | `src/routes/widgets/widgets-columns.tsx`, `category-names.tsx` |
| Values shared by table and view (badge maps, formatters) | `src/routes/widgets/widget-format.ts` |
| View: sections, not-set labels, Markdown | `src/routes/widgets/widget-view.tsx` |
| Quick actions on the view (yes/no switch, ticking sub-record items) | `src/routes/widgets/widget-quick-actions.tsx` |
| Editing in place on the view (every field: title, badge, field rows, a reference, a date preset, rich-text Markdown) | `widgetEdits` in `src/routes/widgets/widget-view.tsx`; `e2e/widget-edit-in-place.spec.ts` |
| One control per field, shared by form and view; Markdown as rich text | `src/routes/widgets/widget-fields.tsx` |
| Delete with a confirm dialog, in the view's header (no Edit button) | `src/routes/widgets/delete-widget-action.tsx` |
| Form, for a new record only, in cards (`FormSection`), opening the new record's view | `src/routes/widgets/widget-form.tsx` |
| `reference` (`ReferenceCombobox`) | Category: `WidgetCategoryCombobox` in `widget-fields.tsx`, over `useSearchWidgetCategories` in `src/routes/widgets/use-widget-categories.ts` |
| `multi reference`, lookup by ids | Extra Categories in `widget-fields.tsx` (`WidgetExtraCategoriesPicker`) and `widgets-table.tsx`; `src/api/gateway/widget-categories.ts` (`getWidgetCategoriesByIds`) |
| `single choice`, option labels; a status declared once | Status in `widget-fields.tsx` (`WidgetStatusChoice`, ChoiceButtons) and `widgets-table.tsx`; `WIDGET_STATUS` (`defineStatuses`) in `widget-format.ts` |
| `multi choice`, option labels | Tags in `widget-form.tsx`, `widgets-table.tsx`, `widgets-columns.tsx`; `WIDGET_TAG_LABELS` in `widget-schema.ts` |
| `yes/no` marked `toggle` | `src/routes/widgets/in-stock-toggle.tsx` |
| `computed` | Progress (`checklistState`): `widget-schema.ts`, `widgets-columns.tsx`, the backend's `routers/widgets.py` |
| Sub-records | Checklist in `widget-form.tsx` (edited), `widget-quick-actions.tsx` (ticked on the view; the read-only markup is in `docs/foundation/add-an-entity.md`), and `checklist` in `widgetEdits` (edited in place as a list; its row shared with the form as `WidgetChecklistItemFields` in `widget-fields.tsx`) |
| Sub-records with a `reference` in each item | Pairings: `WidgetPairingItemFields` and `WidgetCategoryCombobox` in `widget-fields.tsx` (the row, shared by form and view), Pairings in `widget-form.tsx`, `pairings` in `widgetEdits` and `PairingShown` in `widget-view.tsx`; `_check_item_categories_exist` in the backend's `routers/widgets.py`, `WidgetPairing` in `models.py` and migration `0016` |
| Pictures: uploads, storage, serving; a picture in long text | `src/api/gateway/files.ts`, `tests/gateway/files.test.ts`, `src/mocks/files.ts`, `src/routes/widgets/use-upload-image.ts` (`upload` on `WidgetDescriptionEditor`), `e2e/widget-description-images.spec.ts`; the backend's `routers/files.py`, `StoredFile` and `StoredFileContent` in `models.py`, migration `0018`, `tests/test_files.py` |
| Mocks | `src/mocks/data.ts`, `src/mocks/handlers.ts` |
| Screen states and specs | `e2e/widgets-table.spec.ts`, `e2e/widget-view.spec.ts`, `e2e/widget-form.spec.ts`, `e2e/widget-edit-in-place.spec.ts` |
| Backend router, model, migration | `backend/app/routers/widgets.py`, `backend/app/models.py`, `backend/migrations/versions/` |
