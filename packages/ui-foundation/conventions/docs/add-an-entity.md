# Add an Entity

<!-- index: written by `npm run docs:index` in the package from the headings below; never edit it by hand -->
## Index

- [The reference files](#the-reference-files) · lines 79–114
- [Before anything: the entity plan](#before-anything-the-entity-plan) · lines 116–159
- [The steps](#the-steps) · lines 161–617
  - Step 1: Add `<Entity>` to `openapi.yaml` · lines 163–169
  - Step 2: `npm run gen:api` · lines 170–173
  - Step 3: Add gateway tests in `tests/gateway/<entities>.test.ts`, derived from the spec · lines 174–182
  - Step 4: Add MSW handlers in `src/mocks/<entities>.ts` · lines 183–188
  - Step 5: Add a gateway module in `src/api/gateway/<entities>.ts` · lines 189–232
  - Step 6: Copy the reference files, one for one, not just the two screens · lines 233–426
  - Step 7: Register routes · lines 427–449
  - Step 8: Add Playwright specs for all three screens · lines 450–556
  - Step 9: Register the nav entry and route names · lines 557–570
  - Step 10: Build the backend side · lines 571–612
  - Step 11: `npm run verify` and `npm run verify:backend` · lines 613–617
- [Step 6 in detail](#step-6-in-detail) · lines 619–1331
  - [A `reference`](#a-reference) · lines 624–629
  - [A `single choice`](#a-single-choice) · lines 631–640
  - [A `date-time`](#a-date-time) · lines 642–648
  - [A `yes/no`](#a-yesno) · lines 650–660
  - [A `multi choice`](#a-multi-choice) · lines 662–670
  - [A `multi reference`](#a-multi-reference) · lines 672–685
  - [Sub-records](#sub-records) · lines 687–736
  - [A `computed` field](#a-computed-field) · lines 738–747
  - [A `date`](#a-date) · lines 749–778
  - [A `month-day`](#a-month-day) · lines 780–800
  - [A `recurrence`](#a-recurrence) · lines 802–823
  - [An image on a record](#an-image-on-a-record) · lines 825–912
  - [A `reference` inside a sub-record item](#a-reference-inside-a-sub-record-item) · lines 914–973
  - [A `yes/no` marked `toggle`](#a-yesno-marked-toggle) · lines 975–990
  - [Keep column definitions stable](#keep-column-definitions-stable) · lines 992–1004
  - [The view](#the-view) · lines 1006–1145
  - [The view: long text and notes](#the-view-long-text-and-notes) · lines 1147–1213
  - [The view: quick actions and editing in place](#the-view-quick-actions-and-editing-in-place) · lines 1215–1282
  - [The table opens the view, and the form opens the new record](#the-table-opens-the-view-and-the-form-opens-the-new-record) · lines 1284–1296
  - [`<SelectValue>` shows the value, not the label](#selectvalue-shows-the-value-not-the-label) · lines 1298–1315
  - [Choosing how each column looks](#choosing-how-each-column-looks) · lines 1317–1331
- [How a list opens a record](#how-a-list-opens-a-record) · lines 1333–1940
  - [The record view](#the-record-view) · lines 1502–1705
  - [Forms](#forms) · lines 1707–1817
  - [Dialogs](#dialogs) · lines 1819–1862
  - [Toasts and feedback](#toasts-and-feedback) · lines 1864–1940
- [What not to copy](#what-not-to-copy) · lines 1942–1969
- [After a commit, in the backend](#after-a-commit-in-the-backend) · lines 1971–1988
- [Saves that don't overwrite](#saves-that-dont-overwrite) · lines 1990–2065
- [A list of summaries](#a-list-of-summaries) · lines 2067–2124
- [Log the entity's writes](#log-the-entitys-writes) · lines 2126–2173
- [Deleting](#deleting) · lines 2175–2224
- [Names that must be unique](#names-that-must-be-unique) · lines 2226–2253
- [Fields only a script writes](#fields-only-a-script-writes) · lines 2255–2274
- [Searching one part of the app](#searching-one-part-of-the-app) · lines 2276–2285
- [Walls between modules](#walls-between-modules) · lines 2288–2315
- [Moving an entity's pages](#moving-an-entitys-pages) · lines 2317–2336
- [Records under another record](#records-under-another-record) · lines 2338–2380
- [What a chat is told about an entity](#what-a-chat-is-told-about-an-entity) · lines 2383–2443
- [Records that live in another app](#records-that-live-in-another-app) · lines 2445–2473
- [Behind a sign-in proxy](#behind-a-sign-in-proxy) · lines 2475–2509

<!-- /index -->

The most-repeated task in this system: add a full CRUD entity — spec, mocks,
gateway, tests, table, view, form, routes — following the patterns in
`src/routes/widgets/`. This file is the only copy of the steps.

Do not skip steps or reorder them. Replace `<Entity>` with the PascalCase
entity name (e.g. `Invoice`), `<entity>` with its kebab-case form
(`invoice`) and `<entities>` with its plural (`invoices`) throughout. The
plural names what holds many, as the demo does: the folder
(`src/routes/widgets/`), the gateway, mocks and gateway tests
(`widgets.ts`), the hooks (`use-widgets.ts`), the columns and table
(`widgets-columns.tsx`, `widgets-table.tsx`) and the addresses
(`/widgets`, `/widgets/:id`); one record's files stay singular
(`widget-form.tsx`).

## The reference files

The steps name the template's Widgets demo as the code to copy:
`src/routes/widgets/`, `src/api/gateway/widgets.ts` and
`widget-categories.ts`, their mocks and tests. An app deletes the demo
once its own entity works, and from then on those names point at nothing.
So the app's `AGENTS.md`, below the foundation block, has a
**`### Reference files`** section: for each pattern (a table, a form, a
reference field, a multi choice and the rest), the app's own file to copy.

- **That section exists:** it wins. Wherever a step below names a demo
  file, copy the file the section names for that pattern instead. A
  pattern it doesn't list, and the demo is gone: stop and ask which file
  to copy. Never rebuild a pattern from this file's prose alone.
- **It doesn't, and the demo is still here:** copy the demo, as written.
- **When the app removes the demo:** write the section first, naming the
  file that now holds each pattern the demo showed. The template's own
  `AGENTS.md` has the section, filled in for the demo, as the shape.

Copy a reference file's structure, not its every word: where the demo
differs from a rule in this file or in `docs/foundation/` (a toast, a
button's label, a message's wording), this file wins.

Three of the files are one call to the package, not code to copy: the
gateway module is `entityGateway` (step 5), the query hooks are
`entityQueries` (step 6) and the screens' state tests are
`defineStateSuite` (step 8). Each step says when an entity doesn't fit
its helper; then that one file is written by hand, under the same
names, and the other two helpers still apply. A reference file the
app's section names that predates the helpers is still the shape to
follow: an entity that fits uses the helper in its place.

The demo's referenced entity is `WidgetCategory` (`/widget-categories`,
the `widget_categories` table), named for its widget so it never collides
with an app's own entity. An app whose entity is a Category builds it
alongside the demo with no rename.

## Before anything: the entity plan

**Never guess what an entity is.** Every field, type, option list and rule
comes from `docs/entities/<entity>.md` — the developer's plan, in the
format of `docs/foundation/entity-plan-template.md` (`docs/entities/widget.md`
is a filled-in example while the Widgets demo is still here).

- **The plan file exists:** it is the approved spec. Read it in full and
  build exactly what it says — no extra fields, no invented options, no
  renamed labels. If something the build needs isn't in it, stop and ask;
  don't fill the gap yourself.
- **It doesn't exist:** don't build anything yet. Work the plan out with
  the developer — ask about purpose, each field and its type, required,
  option lists, what the table shows, sorts and filters on, and ownership
  — for as long as it takes. Write `docs/entities/<entity>.md` from the
  answers, show it, and wait for an explicit go-ahead before step 1.
- **Either way, stop and raise it (don't improvise) if** the plan has an
  unresolved item under "Open questions", or needs a field type or screen
  shape the foundation doesn't support yet (the supported list is in the
  template). Write the case in `docs/BLOCKERS.md`.
- **The plan's "Screens" line names a view** (`list, view, create,
  delete`), and its "View screen" section says what the view shows. A plan
  written before the view existed has neither: ask the developer whether
  to add them before step 1. The reference files build the table *with* a
  view, where Delete lives and every field is edited in place, so there's
  no edit form and the table has no row actions unless the plan's List
  screen names some. `edit` in Screens is only for a plan whose "Edit in
  place" leaves out a field the view can't edit in place yet.
- **The plan's List screen says how a row opens its record**: a dialog,
  a dialog only, its page, the panel, or edited in its rows (`DataTable`'s
  `opens`, [How a list opens a record](#how-a-list-opens-a-record)). A
  plan that doesn't say: ask the developer before step 1.
- **`Screens: list, edited in the row`** is a small entity with no view
  and no form: build the contract, gateway, mocks and table as below, but
  no view, form or `/new`, `/:id`, `/:id/edit` routes. Its table follows
  cell pattern 18, "In a table's rows": each field's cell an
  `EditableValue` over the shared control from `<entity>-fields.tsx` and
  `useEdit<Entity>Field`, `InlineCreate` in the toolbar for create, a
  delete row action with its confirm dialog, and `width="full"` only if
  the plan's List screen says so. There's no reference file in the template
  for this shape; the pattern's code is the reference. Its specs: each
  cell kind saves, a refusal stays in its cell, one cell at a time, the
  leave prompt, create (Enter, a blank name, a taken one), delete, and
  the in-place a11y states for a cell open and refused, in both themes.

## The steps

1. **Add `<Entity>` to `openapi.yaml`** — schema, list, get, create, update,
   delete — exactly as the plan specifies: its fields, types, required
   fields, option lists (as enums) and length/format rules, and a list
   query parameter for each field the plan marks as a filter. Reuse the
   `Page` and error components already in the spec; do not redefine
   pagination or error shapes per entity, and leave the foundation's part
   of the spec alone (AGENTS.md "Hard Rules").
2. **`npm run gen:api`** to regenerate `src/api/schema.d.ts`. Never
   hand-edit it. Stage it (`git add src/api/schema.d.ts`) before running
   `verify`: `verify:fast` regenerates it and fails on any difference from
   what git holds, so a new, unstaged schema fails there too.
3. **Add gateway tests in `tests/gateway/<entities>.test.ts`, derived from
   the spec** — `openapi.yaml` and the UI contracts (`Page<T>`, `AppError`,
   `QuerySpec`) only, never the code in `src/api/gateway/`. Write
   them to fail first; the gateway that makes them pass doesn't exist yet.
   - **If your tool can run an isolated subagent, use one** that can't read
     `src/api/gateway/`. In Claude Code that's `spec-tester`
     (`.claude/agents/spec-tester.md`), whose hook *blocks* reading it.
   - **Otherwise** write the tests yourself, now, before step 5 creates the
     gateway, and don't open that folder while writing them.
4. **Add MSW handlers in `src/mocks/<entities>.ts`** and register them in
   `src/mocks/handlers.ts`. **Include one deliberately sparse row** whose
   every optional field is empty at once (see `Blank Slate` in
   `src/mocks/data.ts`); step 8 asserts it. Extend `tests/mocks/conformance.test.ts` so the
   new handlers are validated against `openapi.yaml`, the same way
   `widgets`/`widget-categories` already are.
5. **Add a gateway module in `src/api/gateway/<entities>.ts`** until step 3's
   tests pass. Wire → `Page<T>` / `AppError` translation only; no
   hand-written types (everything comes from `schema.d.ts`). A proxy's
   sign-in page or redirect never reaches it: `safeFetch` throws kind
   `proxy_auth` first ([Behind a sign-in proxy](#behind-a-sign-in-proxy)).
   - **The standard shape** (list as `{ items, total }` with offset and
     limit, get, create answering 201, update by PATCH, delete answering
     204, and a restore when it soft-deletes): call `entityGateway` from
     `@tristan2828/ui-foundation/gateway` with the generated types, and
     export each method under the name the hooks import, as
     `src/api/gateway/widgets.ts` does:
     ```ts
     type Widget = components["schemas"]["Widget"];
     type WidgetCreate = components["schemas"]["WidgetCreate"];
     type WidgetUpdate = components["schemas"]["WidgetUpdate"];

     // `true` and `softDelete: true` only for an entity with POST /{id}/restore.
     const widgets = entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path: "/widgets", softDelete: true });

     export const listWidgets = widgets.list;
     export const getWidget = widgets.get;
     export const createWidget = widgets.create;
     export const updateWidget = widgets.update;
     export const deleteWidget = widgets.remove;
     export const restoreWidget = widgets.restore;
     ```
     A hard-deleted entity drops both `true` and `softDelete`, and has
     no `restore` to export:
     `entityGateway<Supplier, SupplierCreate, SupplierUpdate>({ path: "/suppliers" })`.
     A list whose body isn't `{ items, total }` passes `toPage` (the
     body and the `QuerySpec` to a `Page<T>`). A list whose rows are a
     summary of the record passes the summary's type fifth ([A list of
     summaries](#a-list-of-summaries)).
   - **Any other request** (a search, a lookup by ids, an upload, a custom
     action) is written beside it in the same module, on `safeFetch` and
     `toAppError`, as `src/api/gateway/widget-categories.ts` does.
     `listQueryParams(query)` gives the standard list parameters
     (offset, limit, sort, each filter, a multi-value one repeated) for a
     request that takes them.
   - **Don't use `entityGateway`** when the entity doesn't fit: records
     not keyed by `id`, a list that isn't a page and that `toPage` can't
     turn into one, or a status other than the ones above. Write the
     module by hand on `safeFetch`/`toAppError`; the hooks import the same
     names either way.
6. **Copy the reference files, one for one, not just the two screens**
   (the Widgets demo's, or the ones the app's `### Reference files` names) — shaped by the plan: table columns and sortable columns from
   its "List" column, toolbar filters from its "Filter" column, form fields
   and labels from its field table, and field types by pattern. The rest
   of this step is under [Step 6 in detail](#step-6-in-detail), after
   step 11, and is part of it: a heading for each field type, then the
   view, the way between the screens and the columns. The files:
   - `src/routes/widgets/use-widgets.ts`, `use-widget-categories.ts` →
     `src/routes/<entities>/use-<entities>.ts` (TanStack Query hooks over the
     new gateway module). For the standard shape the file is one
     `entityQueries` call from `@tristan2828/ui-foundation`, given the
     gateway module's functions, with each hook exported under the
     entity's own name, as `use-widgets.ts` does:
     ```ts
     const widgets = entityQueries({
       key: 'widgets',
       gateway: { list: listWidgets, get: getWidget, create: createWidget, update: updateWidget, remove: deleteWidget, restore: restoreWidget },
       name: (widget) => widget.name,
       withVersion, // only for an entity with a version ("Saves that don't overwrite")
     })
     export const useWidgetsQuery = widgets.useList
     export const useWidgetQuery = widgets.useOne
     export const useCreateWidgetMutation = widgets.useCreate
     export const useDeleteWidgetMutation = widgets.useDelete
     export const useRestoreWidgetMutation = widgets.useRestore
     export const useSaveWidgetField = widgets.useSaveField // quick actions
     export const useEditWidgetField = widgets.useEditField // editing in place
     ```
     It takes no type parameters: the record, create and update types come
     from the gateway's functions. Give only the functions the gateway
     has, and export only the hooks the screens use: no `useSaveField`
     without quick actions, no `useEditField` without editing in place,
     no `useRestore` for a hard-deleted entity. Leave `withVersion` out
     unless the entity's update body has `baseUpdatedAt`. When a write
     changes other queries too (a hub's `['hub', 'widgets']`, a related
     list that shows these records), list their keys in
     `alsoInvalidates`: each is invalidated after every accepted write,
     the field saves included. A hook exists only for a function given (no `restore`, no
     `useRestore`), and `tsc` refuses a call to one that doesn't. The
     keys are `[key, 'list', query]` and `[key, 'detail', id]`, and
     `widgets.keys` has them for a hook of the entity's own. Any other
     request (a search, a lookup by ids) gets a hand-written hook beside
     the call, keyed from `widgets.keys` or, for its own resource, its
     own root, as `use-widget-categories.ts` does. **Don't use
     `entityQueries`** when the gateway is hand-written for a shape it
     can't take (records not keyed by `id`, a list that isn't a
     `Page<T>`), or a write needs cache handling of its own (an update
     that moves the record to another entity's lists): write those hooks
     by hand, with the same names.
   - `src/routes/widgets/widget-schema.ts` →
     `src/routes/<entities>/<entity>-schema.ts` (zod schema mirroring
     `<Entity>Create`/`<Entity>Update`, plus the form ↔ wire conversion
     functions — see `widgetToFormValues`/`formValuesToWidgetCreate` for
     the shape. A Markdown long text is checked with `refine`, never
     trimmed, like Widget's `description`: a trim rewrites text nobody
     touched, a leading indent that makes a code block or the text's
     own ending)
   - `src/routes/widgets/widget-format.ts` →
     `src/routes/<entities>/<entity>-format.ts` (the lookups and formatters
     both the columns and the view render values with: badge variant maps,
     date and number formatters, the done-count)
   - `src/routes/widgets/widgets-columns.tsx` →
     `src/routes/<entities>/<entities>-columns.tsx` (column defs: the plan's
     title field is a link to the record's view, cell pattern 16, and
     no row actions unless the plan's List screen names some: then
     DataTable's `rowActions`, cell pattern 25, never a hand-made Actions
     column)
   - `src/routes/widgets/widgets-table.tsx` →
     `src/routes/<entities>/<entities>-table.tsx` — thin consumer of the
     foundation's `<DataTable>`. Swap the type, columns, and toolbar
     filters. **Wire the list through `useTableUrlState`'s returns, never
     by hand**: give it the sort the list opens in (`defaultSort`), its
     `search`, each fixed filter's `choices` and a `query` that turns the
     URL's filters into the API's, then spread what it returns. `query`
     needs no `useMemo`: it keeps its identity while its value is the
     same. The toolbar is `FilterBar` with the filters that name
     themselves (`FilterSelect`, `FilterMultiChoice`, `FilterDate`), which
     make their own chips, Clear and Clear All: write no chips and no
     clears.

     ```tsx
     const list = useTableUrlState(FILTERS, MULTI_FILTERS, VIEWS, {
       defaultSort: [{ id: 'name', desc: false }],
       search: { filter: 'search', placeholder: 'Search names and notes', label: 'Search <entities>' },
       choices: { status: STATUSES, tags: TAGS },
       deletedFilter: 'deleted',
       query: ({ filters, multiFilters, searchTerm, deletedShown }) => ({
         search: searchTerm || undefined,
         status: filters.status || undefined,
         tags: multiFilters.tags,
         categoryId: /^\d+$/.test(filters.category) ? Number(filters.category) : undefined,
         deleted: deletedShown || undefined,
       }),
     })
     const <entities> = use<Entities>Query(list.query)
     const { filters, multiFilters, setFilter, setMultiFilter } = list

     <DataTable
       {...list.table}
       empty={{ ...list.empty, noun: '<entities>', description: 'Add …', newAction: <AddButton /> }}
       toolbar={
         <FilterBar
           search={list.search}
           primary={<>
             <FilterSelect label="Status" options={STATUS_OPTIONS} value={filters.status}
               onValueChange={(value) => setFilter('status', value)} />
             <FilterMultiChoice label="Tags" options={TAGS} getLabel={(tag) => TAG_LABELS[tag]}
               value={multiFilters.tags} onValueChange={(tags) => setMultiFilter('tags', tags)} />
           </>}
           secondary={<FilterSelect label="Category" options={CATEGORY_OPTIONS} value={filters.category}
             onValueChange={(value) => setFilter('category', value)} />}
         />
       }
       …
     />
     ```

     `table` is the paging, sort, views and grouping props; `search` is
     the bar's search box; `empty` is `filtered` and Clear Filters. Each
     filter names itself ("Any Status", "Status: Active"), so there are no
     captions over the controls. More than three filters (search, saved
     views aside): keep the most used in `primary` and put the rest in
     `secondary`, behind the bar's Filters button, as the template does
     with Extra Categories, Progress and Stock. A control the bar doesn't
     know (a `MultiReference`) reports its chip with `useFilterChip`, as
     the template's `ExtraCategoriesFilter` does. A list on the list page
     standard adds `views`, `columnsMenu`, `rowActions` and `phoneRow` on
     the DataTable (cell-patterns.md 25).

     **The table takes its query** (`query={widgetsQuery}`), never
     `data`, `total`, `isLoading`, `error` and `onRetry` wired from it by
     hand: its rows are the page's `items`, the pager's count its
     `total`, and loading, the error with Try Again and empty come from
     it. `EntityView`, `Board` (the board's query, or one per column)
     and the charts take theirs the same way. A prop given beside
     `query` wins, for the rare screen that shows other rows.

     **The list's header is a `ListHeader`**, passed to the framed
     table as `pageHeader`, never a heading and a New button of your
     own: the title, the count, New and the page's other actions in
     ⋯, as wide as the table (cell-patterns.md 25, "The framed look").
     The table hands it its `total` as the count. Give it `deleted`
     when the entity has soft delete ("Show Deleted" in ⋯):

     ```tsx
     <DataTable
       look="framed"
       pageHeader={
         <ListHeader
           title="<Entities>"
           newAction={{ label: 'New <Entity>', to: '/<entities>/new' }}
           deleted={{ shown: deletedShown, onShownChange: showDeleted, noun: '<entities>' }}
         />
       }
       …
     />
     ```
   - `src/routes/widgets/widget-view.tsx` →
     `src/routes/<entities>/<entity>-view.tsx` — thin consumer of the
     foundation's `<EntityView>`. Swap the title, badges and sections for
     the plan's "View screen" (below).
   - `src/routes/widgets/widget-quick-actions.tsx` →
     `src/routes/<entities>/<entity>-quick-actions.tsx`, **only when the
     plan's "View screen" lists `Quick actions`**: one component per
     control the plan names (below).
   - `src/routes/widgets/widget-fields.tsx` →
     `src/routes/<entities>/<entity>-fields.tsx`: **one control per field**
     (the plan's `Edit in place` names them all), shared by the form
     (through a `Controller`) and the view (through `editInPlace`), and
     the Markdown long text's `RichTextEditor` (on the form whether or
     not it edits in place), given a `placeholder` and `maxLength` (the
     schema's limit, one constant both read, like Widget's
     `DESCRIPTION_MAX_LENGTH`) and an `onProblem` prop it passes on. **On
     the form, bind `onProblem`** as `widget-form.tsx`'s
     `onDescriptionProblem` does: the message becomes the field's error
     (`setError`, type `refused`) and submit is refused while it stands.
     An edit the editor can't save without rewriting text nobody touched
     never reaches `onChange`, so a form without it would send the last
     text that could be saved and say it worked. (An editor given no
     `onProblem` says it inside the field itself.) A field edited in place
     through an `inPlace` preset keeps the package's control inline in the
     form, as `widget-form.tsx`'s Available From (`DateField`, and
     `inPlace.date` on the view) does.
   - `src/routes/widgets/delete-widget-action.tsx` →
     `src/routes/<entities>/delete-<entity>-action.tsx` (Delete in the
     view's header: the foundation's `DeleteAction` with the entity's
     delete and restore mutations, then `onDeleted` leaves for the list;
     its own file, a fast-refresh hazard otherwise)
   - `src/routes/widgets/widget-form.tsx` →
     `src/routes/<entities>/<entity>-form.tsx` — thin consumer of the
     foundation's `<EntityForm>`, for a new record only: a saved one is
     edited in place on its view. Swap the zod schema and fields, each a
     `FormField` with its `size` and `required` ("Forms" below). Adding
     opens the new record's view (below).
7. **Register routes** for `/<entities>`, `/<entities>/new` and
   `/<entities>/:id` (the view) in `src/App.tsx` (`/<entities>/:id/edit`
   only when the plan's Screens names `edit`), and add a nav
   entry to `src/nav.ts`. Its label names the browser tab on the list and
   every page under it ("Widgets · <app>"; the home entry, '/', gives the
   app's name alone). For a list that should open on one of its saved
   views, `to` carries that view's query string
   (`/widgets?status=active`): the entry is still matched on its path, so
   it stays current on the list and the records under it. New routes go
   above the shell's last child, `{ path: '*', element: <NotFoundRoute /> }`:
   an address no route matches then shows the foundation's not-found page
   inside the shell, not React Router's stock error page (`home` sets its
   way back when that isn't Home at `/`), and `defineNotFoundSuite()` from
   `@tristan2828/ui-foundation/testing` in `e2e/shell.spec.ts` keeps it so.
   A page that
   belongs to a module already in the nav (its categories, its channels)
   goes in that module's entry's `children`, not a new top-level entry:
   it shows under the module while you're in it.
   If the plan says records **open in a dialog** over the list (`opens`
   kind `dialog` or `dialog-only`), the view's route is the list route's
   child instead (or, for a list at `/<entities>/list`, its sibling under
   `listPath`; a sub-record opens over its parent's page the same way):
   see [How a list opens a record](#how-a-list-opens-a-record).
8. **Add Playwright specs for all three screens**: the table's and the
   view's loading, empty, error and not-found states are one
   `defineStateSuite` call per screen, from
   `@tristan2828/ui-foundation/testing`, inside the spec's own
   `test.describe` (copy the call in `e2e/widgets-table.spec.ts` and in
   `e2e/widget-view.spec.ts`). Give each screen its path, the one request
   its first render waits on, the body it loads with and its level-1
   heading (for a list, a row's `text` too, since a list's heading shows
   while it loads), the empty body, text and Add button, `error` (`true`,
   or the detail to show), and for the view the not-found text and the way
   back. When the page reads the same path for something else first (the
   app shell's own read of the list, with other query parameters), give
   the screen's request its parameters as `api.query`
   (`{ sort: 'name:asc' }`), so each state's answer, the error's one 500
   included, goes to the screen's request alone. It writes one test per state, named `<screen>: <state>`: loading
   holds the request until the skeleton has shown, error answers a 500
   once so Try Again reaches the normal mocks and loads the screen, and
   not found checks there is no retry. A screen that needs a step first
   (signing in, opening a tab) calls `expectLoadingState`,
   `expectEmptyState`, `expectErrorState` or `expectNotFoundState` from
   its own test instead, and a screen whose first render waits on more
   than one request, or on none, keeps hand-written state tests.
   Everything else, the form's states (validation,
   a failed save) and every flow, is a test of its own, forced through
   MSW overrides: `forceMswOverride`, `waitForMswReady` and the
   `window.__msw` handle from the same entry, and
   `e2e/widget-form.spec.ts` for the pattern. Import `test` and `expect`
   from there too, not from `@playwright/test`. Beside the suite, the
   view's states are success (every section, each value as its cell
   shows it) and the sparse record showing its "not set" labels and no
   blank value; the table's, nothing matching its filters (Clear
   Filters). The view's flows: the table's title link
   opens it, adding opens the new record's view, cancelling the form goes
   back to the list, the header has no Edit, and Delete confirms then lands on the list
   (a soft-deleted entity's toast also has an Undo that restores it; a
   hard-deleted one's confirm says "This can’t be undone.", with a curly
   apostrophe as the screen draws it, its toast has no Undo, and the row
   is gone from the list).
   Each quick action gets its own tests (copy `quick action: …` in
   `e2e/widget-view.spec.ts`): the change shows and the PATCH carries it
   (a list item sends the whole list), a server-side effect shows once the
   save answers if the plan has one, a refused save (an MSW override
   answering 422 with the reason on the field) goes back with the toast,
   the "Saving" spinner shows while nothing is disabled, and, for a
   list, two quick changes both land. Fields edited in place get their
   own spec (copy `e2e/widget-edit-in-place.spec.ts`): only the plan's
   fields offer it; each kind saves (Enter, a pick, Ctrl/Cmd+Enter,
   leaving) with the PATCH it should send and "Saving…" while it waits;
   unchanged sends nothing; Esc restores; the schema's refusal is never
   sent; a 422 (an MSW override, the reason on the field) and a 500 stay
   open with the draft and the reason; opening a second field saves the
   first, or doesn't open if that fails; and leaving the page with
   unsaved text asks first. A list edited in place gets its own block
   (copy `the checklist edited in place`): three items added by keyboard
   alone and still there after leaving and coming back, an item edited
   (Enter) and given up (Esc), move and remove with the PATCH each sends,
   a blank item never sent, a refused change, and a tick plus an add both
   landing. Add it to `mobile-chrome`'s `testMatch`. If
   the plan has Markdown long text, a test forces a record whose text has
   a heading, a list, a table, a link and raw HTML, and asserts the HTML
   shows as text. Add the view's spec to `playwright.config.ts`'s
   `mobile-chrome` `testMatch`, with a test that at phone width the
   facts (the section placed `rail`) keep each label beside its value
   (`railFields`, `beside` by default), the facts come first and nothing
   scrolls sideways (copy `phone width: …` in `e2e/widget-view.spec.ts`),
   and another on a wide screen that there's no rail (copy
   `wide screens (…)`).
   **A loading test holds the answer, never delays it:**
   `forceMswOverride(page, override, { hold: true })` returns
   `{ release }`; assert the skeleton, `await release()`, then assert the
   data, so the test waits on nothing but its own steps. A `delayMs` can
   run out before the page first renders under load, and the skeleton is
   never seen. The suite's loading test does this; a hand-written one (a
   section that loads on its own) does the same. Keep `delayMs` for a
   test about time itself.
   States forced via a first-load init script (a load-time state the
   suite doesn't cover) need `page.addInitScript` before navigation; states forced after the
   page is already up (a mutation's error response) can use a
   post-navigation `worker.use()` call after `waitForMswReady(page)`. To stub what an
   `<img>` loads (a cover or avatar cell), give the override `bodyBase64`
   and `contentType` instead of `body` — a JSON body makes the image fire
   `onError` — and stub it through the override, never `page.route`,
   which cannot see requests the MSW service worker makes
   (`e2e/msw-contract.spec.ts` has an example).
   **Forcing a mutation's success forces its refetch too.** A mutation
   invalidates its queries when it answers, and the refetch reads the
   mock store, which the override never changed, so the screen goes back
   to the old record and the test fails on a value it just saw. Answer
   the follow-up GET with the record the mutation answered:

   ```ts
   // The record as the server would save it: what the PATCH answers.
   const saved = { ...WIRELESS_MOUSE, status: 'archived' }
   await waitForMswReady(page)
   await page.evaluate((saved) => {
     const { worker, http, HttpResponse } = window.__msw
     worker.use(
       http.patch('*/api/widgets/1', () => HttpResponse.json(saved)),
       // The invalidation refetch: without this it shows the old status.
       http.get('*/api/widgets/1', () => HttpResponse.json(saved)),
     )
   }, saved)
   ```

   Answer the list's GET the same way if the screen shows the list. Only
   a forced error needs no GET: a refused mutation changes nothing to
   read back.
9. **Register the nav entry and route names** in `e2e/shell.spec.ts`'s
   `NAV_ENTRIES` so the shell smoke test covers the new screen, add
   `/<entities>/new` to `e2e/a11y.spec.ts`'s `formRoutes`, and add the view
   of a full record and of the sparse one to its `viewRoutes` (the table
   page comes from `src/nav.ts`, which the suite is given as `nav`; the
   form and the view aren't in the nav). An app
   with one a11y spec per module (`e2e/a11y-<module>.spec.ts`) adds them
   to its module's file instead, which passes only that module's nav
   entries with `checkSidebar: false`; one file keeps the whole nav and
   the sidebar check. With fields edited in place, copy `e2e/a11y.spec.ts`'s
   "editing in place" block for them: a field open, saving and refused,
   the rich-text editor, an open list, a list edited in place (an item
   open, one being added, a refused change), and the leave prompt, in
   both themes.
10. **Build the backend side**, if the app has a `backend/` (an app
    without one, a Notion-backed one say, skips this step). Copy the
    Widgets demo's backend the same way as step 6, one for one, shaped by
    the plan: the model in `backend/app/models.py` (with `owner_id` and
    `updated_at`), the wire schemas in `backend/app/schemas.py`, a
    migration in `backend/migrations/versions/` after the app's head,
    with a comment on the table and every column (AGENTS.md "Hard
    Rules"), the router (`backend/app/routers/widgets.py`) included in
    `backend/app/main.py`, and its tests (`backend/tests/test_widgets.py`),
    signed in for real. The router calls the helpers in
    `foundation_backend.crud` rather than copying the blocks every
    entity repeats: `get_or_404(session, Widget, id, scope=Owned(user),
    detail="Widget not found")` for one record (another user's, a
    missing one and a deleted one are the same 404), `check_refs` and
    `check_item_refs` for the ids a write refers to, `field_error` (or
    `item_field_error`) for any other 422 on one field, `check_unique`
    for a name ([Names that must be unique](#names-that-must-be-unique)),
    `soft_delete` and `restore` ([Deleting](#deleting)), and for the
    list `scoped` and `live_or_deleted`, then the entity's own filters,
    then `await page(session, stmt, offset=..., limit=..., sort=...,
    sort_columns=SORT_COLUMNS, tiebreak=col(Widget.id))`, which counts,
    sorts, adds the unique tiebreak (paging never repeats or skips a row
    that ties) and returns `(items, total)` for the router's `Page`; the
    tiebreak descends under a descending timestamp sort, so rows saved
    in one clock tick still come newest first. A list that orders ties
    by something before the id (a name) gives those terms in turn as
    `then=[func.lower(Widget.name)]` (a bare term ascends; `.desc()` for
    the other way). The
    `sort` query's `pattern` is `sort_pattern(SORT_COLUMNS)`. Each names
    its scope: `Owned(user)` (the row's `owner_id`, or `column=`) or
    `Shared()` (a table every signed-in user reads, as `WidgetCategory`).
    None commits, and `Owned(user)` reads `user.id`, so call them before
    the route's commit. Every route, its signature, its docstring, the
    payload handling and the filters stay the entity's own, and an
    entity whose scope is neither one owner nor shared, or a list that
    isn't paged (`widget_categories.py`'s typeahead), keeps its own
    code. Every write keeps to the sections after
    [What not to copy](#what-not-to-copy): read by the saved `user_id`
    after a commit, check the version on update, log the write, delete
    the way the plan says. An app with AI chats gives the entity its
    `McpEntity` in `backend/app/mcp_entities.py`
    ([What a chat is told about an entity](#what-a-chat-is-told-about-an-entity)).
11. **`npm run verify` and `npm run verify:backend`**, and
    `scripts/check-backend-postgres.sh` where Docker runs (it applies the
    migration, checks the comments, and runs `alembic check`, which fails
    on a model column the migration doesn't make). Fix until they pass. Then stop
    (AGENTS.md "Scope and Stopping").

## Step 6 in detail

The rest of step 6: each field type the plan can name, then the view,
the way between the screens, and the columns.

### A `reference`

A `reference` field copies Category: the package's `ReferenceCombobox`
(`WidgetCategoryCombobox` in `widget-fields.tsx`), its `search` the app's
own through TanStack Query (`useSearchWidgetCategories`) and its `label`
the picked record's name from the lookup by id.

### A `single choice`

A `single choice` copies Status's `ChoiceButtons` (two to four short
options; five or more are an `OptionSelect`, "Forms" below) — each option shows its label,
never its wire value, from one table read by the options, the trigger
(through `<SelectValue>`'s children, which otherwise shows the raw value),
the toolbar filter and every badge. For a status that table is
`defineStatuses` (`WIDGET_STATUS` in `widget-format.ts`: `options`,
`labelOf`, `mark`); for any other choice, a `Record<value, label>`
(`WIDGET_TAG_LABELS`).

### A `date-time`

A `date-time` whose time doesn't matter copies Available From: the form
holds its day as `DateField`'s `'YYYY-MM-DD'` and sends it at UTC midnight
(`dayToAvailableFrom` in `widget-schema.ts`), with `quickPicks` for a day
ahead. A `date` (a day, no time) is the foundation's `DateField` too (see
below).

### A `yes/no`

A `yes/no` copies In Stock — a `Switch`
(`@tristan2828/ui-foundation/ui/switch`) in a horizontal `Field` with its
label beside it on the form, cell pattern 12 (the word Yes/No) in the table,
and a three-way toolbar `FilterSelect` whose URL value is
`'true'`/`'false'` ('' for either) and whose `filters` value is a real
boolean, so `false` reaches the wire. Name it by the field's noun and let
its options say what each value means (`label="Stock"`, options In Stock
and Out of Stock: "Stock: Out of Stock"), never `label="Active"` with
options Active and Inactive ("Active: Inactive").

### A `multi choice`

A `multi choice` copies Tags — the `<MultiChoice>` control from the
foundation on the form, `<FilterMultiChoice>` as a toolbar filter via
`useTableUrlState`'s multi filters, badges in the table, and a `filters`
array the gateway sends as a repeated parameter; each option shows its
label, never its wire value (`quick_win` reads "Quick win"): one
`Record<value, label>` (`WIDGET_TAG_LABELS`) feeds the `getLabel` of both
and the badges.

### A `multi reference`

A `multi reference` copies Extra Categories: the `<MultiReference>` control
on the form and as a toolbar filter (reporting its chip with
`useFilterChip`, `ExtraCategoriesFilter`), an array of ids on the wire, a repeated
any-of list filter, and names from a **lookup by id** on the referenced
entity (`GET /widget-categories?ids=1&ids=3`, `getWidgetCategoriesByIds`,
`useWidgetCategoriesByIdsQuery`), and `searching` from the search query's
`isPlaceholderData` so Enter waits for the results that match what was
typed. Add that `ids` parameter to the referenced entity's list endpoint if
it lacks one. Never name a picked id from search results alone: a saved pick
the current search doesn't return would show without a name. The table looks
up every id on its page in one request; the backend rejects an unknown id as
a 422 on the field, never a foreign-key 500.

### Sub-records

Each **sub-records** list copies Checklist: an array of item objects on the
wire, read and written whole and in order (no item ids), a child table with
a `position` column, react-hook-form's `useFieldArray` feeding the
foundation's `<ListEditor>` on the form in a card of its own
(`<FormSection title="Checklist">`, the card's title naming it) on a form
of eight fields or more, as Widget's is, or a `FieldSet`/`FieldLegend`
on a shorter form, which has no cards,
each row's controls named by position ("Item 2 text"), a per-item
`FieldError` (a server 422 at `["body", "checklist", 2, "text"]` arrives as
`fieldErrors["checklist.2.text"]` and binds to that row). Then a summary in
the table, never the items (an item with a `reference` field copies
Pairings, below). What else `ListEditor` takes, and when (each prop's
comment in the package has the details):

- **`itemNoun="item"`** names the rows ("Move item 2 up", "Remove item 2")
  and Add ("Add item"), lower case. `itemName` and `addLabel` only for
  names a noun can't make.
- **`summary={(i) => …}` and `invalid={(i) => !!errors.<list>?.[i]}`**
  for items of three or more fields, or a list that runs to ten or more:
  one line per item that opens to its fields, one at a time, and an item
  the save refuses opens to show why.
- **``onDuplicate={(i) => insert(i + 1, { ...getValues(`<list>.${i}`) })}``**
  for items that repeat with small changes (a workout's sets), leaving out
  any saved id; the copy lands after its original and opens.
- **`max`** when the API caps the list (`maxItems`): Add and Duplicate
  stop there.
- **`add`** only in place of Add with a control of the app's own (editing
  in place's Add box, an upload).
- **A list that isn't a field array** (a value and its `onChange`: a
  setting, a list a parent holds) is `useListRows(value, onChange, {
  newItem })`, spread into the editor (`<ListEditor {...rows} … />`; drop
  its `onDuplicate` to leave Duplicate out). It keeps a key per item, so
  the value needs none and a row's fields move with it. Never
  `items={value.map((_, i) => ({ id: String(i) }))}`: keyed by place, a
  moved row's box stays where it was.

On a phone each row shows its item and one ⋯ button whose menu holds Move
Up, Move Down, Duplicate and Remove, so a long item keeps the row's width;
from 48rem up the buttons sit beside it. Up and Down keep the focus at
either end, a move is announced, and Remove hands the focus to the next
row. Rows the app draws itself (a settings table, a list of its own) take
the same order buttons from `<RowOrder index count name onMove />`, never
hand-made Up and Down.

Rows that are records of their own, each saved alone by the server (an
account's balances, an item's prices), aren't sub-records: they're the
record's own rows, a `RelatedTable` on its view with `limit={null}` and
`add` ([cell pattern 26](cell-patterns.md#a-records-own-rows)).

### A `computed` field

A `computed` field copies Progress (`checklistState`): `readOnly` in
`openapi.yaml` and absent from `<Entity>Create`/`<Entity>Update`, one SQL
expression in the router that the filter and sort use (correlated `EXISTS`,
or a scalar subquery for a count, so they hold across pages), a Python
mirror on the model for the value each row reads back with, a test that the
two agree for every value, the mocks recomputing it on every write and
ignoring any client-sent value, a read-only column and a filter, and nothing
on the form.

### A `date`

**A `date`** (a day with no time: when something was finished, a
due day) is `type: string, format: date` in `openapi.yaml`, so the
wire, the generated type and the form all hold `'YYYY-MM-DD'`, and
`''` on the form for an optional one not set (sent as `null`). No
`Date` object anywhere, so no time zone can move the day. On the form
it's the foundation's `DateField` in a `Controller` (`clearable` when
optional); the schema is the string (`z.string().min(1, …)` when
required). The table and the view show `formatPlainDate(value)`
("Sep 2, 2026"), the not-set label when empty. `DateField` is typed: a box that reads "3/14", "Mar 14", "2026-03-14" or "today",
with the calendar on its button, and something unreadable says "Try a
date like 3/14 or Mar 14" and gives `''`. Editing in place is
`inPlace.date({ value, save })`: Enter or leaving saves the day typed,
a day picked in the calendar saves at once. (`typing={false}` is the
button alone; in place then `editInPlace({ kind: 'choice', ... })` with
`defaultOpen`, `modal={false}` and `onChange={(day) => props.commit(day)}`.) The calendar's weeks
start on Monday. An app whose weeks start on Sunday gives `DateField`,
`inPlace.date`, `FilterDate` and `FillInField` `weekStart="SU"`, the
`weekStart` it gives `MonthCalendar` and `RecurrenceField` (a `Calendar`
of its own takes react-day-picker's `weekStartsOn={0}`). The plan says
whether each day is ahead or past. A day **ahead** (due, start, review,
closing) gets `quickPicks` on `DateField` and on `inPlace.date` (Today,
Tomorrow, This Weekend, Next Week over the calendar; design-language.md
"A date field's quick picks"); a day **past** (when something happened)
gets none. Never the browser's own `<Input type="date">` (or
`"datetime-local"`): it looks different on each browser and phone, and
`uiFoundation({ warnRawDateInputs: true })` in `eslint.config.js` warns on
one. A list's filter by day is `FilterDate`. The backend column
is a SQL `date` (`datetime.date` in the model).

### A `month-day`

**A `month-day`** (a day that comes round every year, with no year:
when a season starts, a yearly deadline) is `type: string` with
`pattern: '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'` in
`openapi.yaml`, so the wire, the generated type and the form all hold
`'MM-DD'` (`'03-14'`), and `''` on the form for an optional one not set
(sent as `null`). It sorts as text in calendar order. On the form it's
the foundation's `MonthDayField` in a `Controller` (`clearable` when
optional); the schema is the string with
`.refine((v) => v === '' || isMonthDay(v), 'Pick a month and day')`
(`isMonthDay`: February 29 is a day, February 30 isn't), `min(1, …)`
too when required. The table and the view show `formatMonthDay(value)`
("Mar 14"), the not-set label when empty. Editing in place is
`inPlace.monthDay({ value, save })` (cell pattern 18, "Presets"). The
backend column is `varchar(5)` (`str` in the model) and the router
refuses a day the month can't have as a 422 on the field (the pattern
alone lets `02-30` through). Values typed before as free text are
rewritten to `'MM-DD'` by a migration; one it can't read stays as
written, and the field shows it as written with nothing picked, refused
until a day is picked.

### A `recurrence`

**A `recurrence`** (how something repeats: a chore, a reminder, a
task) is the foundation's `Recurrence` schema: copy it from the
package's `openapi/foundation.yaml` into `components.schemas` (it's
`x-optional`, so `check-contract` holds it to the foundation's shape
once it's there) and reference it, nullable when it may not repeat.
On the form it's the foundation's `RecurrenceField` in a `Controller`
(presets, a phrase read as it's typed, and a preview of the next five);
the schema checks it with `recurrenceProblem(value)`, and a phrase the
field can't read gives `null`, so a required one is refused. The table
shows `formatRecurrence(value)` and a Next column (cell pattern 27);
editing in place is `inPlace.recurrence({ value, save })`. A record
whose times are fields of its own (an event's start and end) gives the
field and the preset `times={false}`: dates only, no "at". An app whose
weeks start on Sunday gives them `weekStart="SU"`, which adds
`WKST=SU` to the weekly rules they build (reminders.md "Repeating
reminders" says when that moves a day). The backend
column is JSON, read and checked with
`foundation_backend.recurrence.Recurrence` (a 422 on the field for a
rule it refuses); `next_after` and `occurrences` say when it falls
(reminders.md "Repeating reminders").

### An image on a record

**Pictures are stored once, for the whole app**, by the template's
reference: copy it whole the first time an entity needs one.
- *Contract:* `openapi.yaml`'s `/files` (`uploadFile`: the request body
  is the picture itself, no multipart form; 201 a `File`, 413 over
  10 MB, 422 on `file` for anything not a JPEG, PNG or WebP), `/files/{id}`
  (`getFile`) and `/files/{id}/content` (`getFileContent`, the bytes, with
  a `size` it takes and ignores). Another user's file is a 404.
- *Gateway:* `src/api/gateway/files.ts`. `uploadImage(file)` is the
  foundation's `ImageUpload`: it calls `shrinkImage(file)` first (redrawn
  upright, at most 2560 px on its long edge, as WebP, with no EXIF and so
  no location; the original file where the browser can't), sends it with
  `uploadFile`, and resolves to `{ id, thumbUrl, url }` (the
  `ImageUploadResult`), the 422's reason as its `message`.
  `fileContentUrl(id)` is the address, `/api/files/{id}/content`; text
  holds it as `![](/api/files/{id}/content)`. Its tests are
  `tests/gateway/files.test.ts`.
- *Mocks:* `src/mocks/files.ts`, reset by `resetMockData()`; read the type
  from the bytes as the backend does.
- *Backend:* `app/routers/files.py`, `StoredFile` and `StoredFileContent`
  in `app/models.py`, migration `0018` (a `files` row, the bytes in
  `file_contents` so reading the row never loads them). The type sniff,
  the read with a limit and the serving headers are the backend
  package's `foundation_backend.uploads` (`image_type`, `read_upload`,
  `image_response`), never the app's own code: served with `nosniff`, an
  inline `Content-Disposition` named from the id, `default-src 'none';
  sandbox`, `same-origin` and a private, immutable cache. Nothing deletes a
  file: a soft-deleted record can come back with its pictures.

**Pictures in long text** (a notes field): the description editor's
`upload` is that function, through a mutation
(`src/routes/widgets/use-upload-image.ts`, `upload={useUploadImage()}` on
`WidgetDescriptionEditor`); a picture pasted, dropped or picked with the
Image tool goes in as its address. `e2e/widget-description-images.spec.ts`
is its spec.

**An image on a record** (a photo of it) is its file's id on the wire
(`photoFileId`, `integer`, nullable), and on the form the foundation's
`ImageField` in a `Controller` (`z.number().nullable()`), `field.value`
and `field.onChange` passed straight through. Its `upload` gives the id
as the record keeps it: an `ImageUpload<number>` in the gateway beside
`uploadImage`, `(file) => uploadImage(file).then((stored) => ({ ...stored,
id: Number(stored.id) }))`, through a mutation as `useUploadImage()` is.
`thumbFor={(id) => fileContentUrl(id, 'thumb')}` shows a saved photo, and
`viewFor={(id) => fileContentUrl(id)}` makes its thumbnail open the photo
large. Inside `EntityForm` or `FormDialog`, Save waits while a photo
uploads ("Waiting for Photo…"), with nothing to wire; `onBusyChange` is
for a form of the app's own. The backend column is a foreign key to
`files.id`, checked as the record's other references are (another
user's file is a 422 on the field).

**On the record's view, the photo is a `PhotoTile`**, the view's side
of an image as `ImageField` is the form's, never a button around an
`<img>` of the app's own. It opens the photo large in ImageViewer, with
Replace Photo beside it there; empty, it's a dashed tile that adds one.
Both open a small dialog holding `ImageField`, and the new photo (or
none, on Remove) saves the moment it's stored, through the record's
single-field save:

```tsx
<PhotoTile
  value={item.photoFileId}
  thumbFor={(id) => fileContentUrl(id, 'thumb')}
  viewFor={(id) => fileContentUrl(id)}
  alt={`Photo of ${item.name}`}
  caption={item.name}
  save={(photoFileId) => update.mutateAsync({ photoFileId })}
  upload={uploadImage}
/>
```

`size="thumb"` (the default, a 96px square) is the header's `leading`
beside the title; `size="large"` (the photo whole, up to 320px tall) is
a Photo section's `content`, whose pencil is `edit: photoInPlace({
value, save, upload, thumbFor })` (ImageField in place, saving at once).
A view whose viewer shows more than the photo (its image attachments
after it) passes `onOpen` to open that instead, and opens the tile's
dialog from its own Change Photo action with `picking` and
`onPickingChange`.

The types it takes default to JPEG, PNG and WebP; never add SVG or
HTML, which run script when served from the app's own domain. An app's
own types and size limit are set once, `FoundationProviders images={{
accept, maxSize }}`, not on each field (a field's props override them).
Don't set `maxSize` to the server's limit: the size checked is the picked
file's, before `shrinkImage` makes it smaller. `<Markdown>` shows an image only
from a web address or a path on the site, so `url` is one of those.

### A `reference` inside a sub-record item

**A `reference` inside a sub-record item** (a list whose items each
point at another entity's record) copies Pairings, Widget's
`pairings`: Checklist's list, with a reference in each item.
- *Wire:* the item carries the referenced id only, named as a
  top-level reference is (`{ categoryId, note }`, `seriesId` for a
  Series), never a name or a nested record. Every name, on the form
  and on the view, comes from the other entity's lookup by id
  (`GET /<other>?ids=…`), as for a `multi reference`. An optional text field beside it
  is a required `string` that is `""` when empty (`note`), so an item
  never holds a null. `openapi.yaml` describes the item as its own
  schema (`WidgetPairing`), with `maxItems` on the list.
- *Backend:* a child table like the checklist's (`widget_pairings`:
  `position`, and a foreign key to the referenced table, commented),
  replaced whole on every write. Before saving, the router checks every
  item's id in one query (`_check_item_categories_exist`): one that
  isn't there, or, for a per-user entity, isn't this user's, is a 422 at
  the item's own path, `["body", "pairings", 2, "categoryId"]`, never a
  foreign-key 500. Its tests: order kept with repeats, replace and
  clear, the note trimmed, an unknown id refused at its item on create
  and on update with nothing saved, `null` and too many refused.
- *The mocks* refuse an unknown id at the same path, and trim the note.
- *The form's row* is one component shared with editing in place
  (`WidgetPairingItemFields` in `widget-fields.tsx`): the referenced
  record's combobox (`WidgetCategoryCombobox`, the form's Category
  combobox with its own search per row, a lookup by id for the picked
  record's name, and the picked name not counted as a search, so
  opening the list offers every record) and the other fields, each
  named by position ("Pairing 2 category"). On the form it sits in a
  `Controller` over `<list>.<i>.<field>Id`, the rest `register`ed, and
  a server 422 at that path (`fieldErrors["pairings.2.categoryId"]`)
  binds to that row's picker. A new row starts with no pick, which the
  schema refuses on that row ("Pick a category or remove the
  pairing"), so a blank item is never sent.
- *The view* shows each item as the referenced record's name, from the
  view's one lookup by id (add every item's id to the ids it already
  looks up), then its other fields. The name links to the record's
  view when that entity has one (`<Link to={`/<other>/${id}`}>`);
  WidgetCategory has none, so Pairings shows it as plain text.
- *Editing in place* is `editInPlace({ kind: 'list', ... })` like
  Checklist's (`pairings` in `widgetEdits`): `renderItem` is the
  form's row, `renderShown` the item as the view shows it, `newItem`
  starts with no pick. In the row, Enter in the open list picks
  without saving; Enter in the row's text box saves the item, as does
  leaving the row (a click on an option is still inside it), and the
  item being added opens again after an Enter, as Checklist's does.
- *Specs* (copy the `pairings` tests): on the form, saved picks load
  by name, a pick found by searching saves, a row with no pick is
  caught on that row, and a server 422 at the item's reference binds
  to that row's picker; on the view, the names and the sparse record's
  not-set label; in place (`the pairings edited in place`), an item
  added from the keyboard (search, Enter picks, Enter saves) with the
  PATCH sending ids, an item's reference changed by a click, move and
  remove, no pick never sent, and a refused id staying open with the
  reason; and the in-place a11y block for a row open and refused.
- *Not built:* a "New …" option in the item's picker that creates the
  referenced record inline. Create it on its own screen (or the
  table's `InlineCreate`) first. AI chats (MCP) print an item's
  reference as its id, not its name.

### A `yes/no` marked `toggle`

**A `yes/no` marked `toggle`** copies In Stock's cell
(`in-stock-toggle.tsx`, cell pattern 15): a `Switch` in its own
component that PATCHes the one field through `useSaveWidgetField`, the
entity's wrapper of the foundation's `useRecordUpdate` (the row and the
record's view update at once and go back if the save is refused, with
a toast naming the row and the server's reason; the lists refetch
after). Its specs cover a flip that saves, the keyboard, and a failed
save putting the switch back. Copy `useSaveWidgetField` whenever the
plan has a `toggle` or any quick action, and only then. It finds the
record under the entity's own detail and list keys: on a screen that
holds it in a query of its own, a plain change (`{ field: value }`) is
still sent but only shows once that query refetches, and a change
built from the record (`(record) => …`) is refused, with a console
warning naming the keys searched.

### Keep column definitions stable

**Keep column definitions stable.** Build them once
(`useMemo(() => build<Entity>Columns(), [])`) from nothing that loads
later. TanStack's `flexRender` treats each column's `cell` as a
component, so rebuilt columns remount every cell: focus is lost and the
table flickers when, say, reference names arrive after the rows. Data
that arrives later reaches the cells through context, as
`category-names.tsx` does for category names. With
`uiFoundation({ requireStableColumns: true })` in `eslint.config.js`, an
array or a call written straight into a table's `columns`
(`columns={[...]}`, `columns={buildColumns()}`) fails lint; a module
constant or a `useMemo` result passes.

### The view

**The view** is the read-only page for one record, at `/<entities>/:id`
(apart from the plan's quick actions and fields edited in place, if it
lists any).
`<EntityView>` owns its loading skeleton, its not-found state (another
user's record is the same plain 404, with a way back to the list and
no retry) and its error state with retry, all from the record's query
(`query={widgetQuery}`). The screen supplies what the
plan's "View screen" section lists:

- **Title and badges.** The plan's title field is the page's `<h1>`.
  Its badge fields sit on its line, after it (`badges`), each the same
  `Badge` and variant map as its table cell. The delete action goes in
  `actions`: the entity's `DeleteAction` (its trigger is the Trash2
  `IconAction`, named "Delete <name>"; "Toasts and feedback"). No Edit:
  every field is edited where it's shown ("The record view").
- **The way back is a trail.** `back={{ to: '/widgets', label:
  'Widgets', trail: [{ label: 'Inventory', href: '/inventory' }, {
  label: 'Widgets', href: '/widgets' }] }}`: the crumbs above the
  record, from the module down to its list; the record's title follows
  them. In `AppShell` it is the trail in the bar ("The sidebar and the
  phone's bar" in design-language.md), and the page has no back link;
  on a phone the header's back arrow goes to the list. Without `trail`
  the view keeps its "← Widgets" link. `to` and `label` are still the
  not-found state's way out. Give `to` (and `onDeleted`'s destination)
  as `useListReturnPath('/widgets')`: the list as it was left in this
  tab, its search, filters, sort and page with it (useTableUrlState
  remembers it), or `/widgets` when it hasn't been shown. Any other page below a nav entry (a
  record's sub-page, a step of a task) names its trail with
  `usePageTrail([...crumbs, { label: 'This page' }])` in place of a
  back link. Once the record has loaded, call
  `useRecentRecord({ title, to: `/widgets/${id}`, detail: 'Widget' })`
  too, so search lists it before you type.
- **The browser tab** reads the record's title once it loads
  ("Wireless Mouse · <app>"): `EntityView` sets it from `title`, and
  puts the nav's ("Widgets · <app>") back while loading, on an error
  and when you leave. Nothing to add. `documentTitle` names the tab
  otherwise, when the title alone wouldn't say what the tab is (a
  record named by a date, say: `documentTitle={`Entry ${title}`}`);
  `false` leaves the nav's. Any other screen names its tab with
  `useDocumentTitle('New Widget')`, which wins over the nav's while the
  screen is mounted.
- **Sections**, one per row of the plan's section table, in order.
  Fields are label/value rows (`fields`), labelled as on the form. A
  section that holds one long text or one sub-record list is a block
  (`content`) with no label of its own, since a label would only repeat
  the heading.
- **Layout** (the record standard: no right rail). Pass no
  `layout`: the default, `tabs`, is every record's shape. Give the
  section of short facts (the plan's Placement `details`) `placement:
  'rail'`: on a record with tabs it's the last tab, Details, and on
  one without, it stays in the column in its place, its labels beside
  their values. Widget's view has no tabs, so its Details comes first
  in the one column. A few short facts that explain one tab (a dose
  beside the notes) can sit in a small box beside that tab's
  sections, under them on a phone: `placement: 'rail'` with that
  `tab`. Short facts only, never free text. Never `layout="rail"` in a
  new view.
  Never re-order `sections` by the window's width yourself.
- **A subtitle** (`subtitle`), only when the plan names a line that
  says what the record is for (a goal, a one-line summary): under the
  title in muted body type. When the plan marks it editable, wrap it
  in `<EditableValue label=… edit={editInPlace(…)} layout="inline">`.
- **Key numbers** (`strip`), only when the plan names a few figures
  read before anything else (done of total, time left, the next
  date): `<KeyStats stats={[{ label, value, hint? }]} />`, under the
  header, as wide as its numbers, so on a phone it comes before
  the sections. Three to five; more belong in a section. `value` is the
  figure as its cell formats it (`formatMoney(x)`, `formatDay(d)`, a
  count) with nothing around it: the strip sets the type and the
  tabular figures. A figure edited in place takes `edit` in place of
  `value` (`{ label, edit: inPlace.number(…) }`), as a rail fact does,
  and the strip draws it and its empty dash. Pass the view
  `stripFigures` (how many figures) and `strip={<KeyStats … />}`, so the
  loading skeleton keeps the strip's place; a strip fed by its own query
  passes `loading` while that query is out.
- **A value over time** (a price checked daily, a weight, a balance),
  where the plan names one: a `LineChart` in a section, with the page's
  own `formatX` and `formatY` and a `mark`; several series or parts of a
  whole are its siblings (design-language.md "Which chart"). Never a
  hand-drawn chart or a table of dates in its place.
- **A value against named marks** (a reading against its thresholds, a
  price against a target), where the plan names one: a `MarkedScale` in
  a section, with the marks and band the plan gives and the page's own
  `format` for the value (design-language.md "A value against named
  marks"). Never a hand-drawn bar or a row of numbers.
- **A notice** (`notice`), only when the plan names a state that
  decides what you do with the record (held, overdue, archived and
  read-only): a `<Notice tone=…>` saying what it means and what to do,
  with at most one action. It goes under the header, across the page.
  Pass `null` when the state doesn't hold; the view announces it
  appearing or clearing. A badge still shows the state itself; the
  notice is for the few states a badge is too quiet for.
- **A source credit** (`footer`), only when the record's data comes
  from an outside service whose terms ask for one (many free APIs
  do: a film database, a games catalogue): `<SourceCredit sources={[{
  name, href, note, icon }]} />`, with `note` the sentence the terms ask
  for, word for word, and `icon` the service's mark when the app has
  one (the same component it shows for that service elsewhere; drawn
  before the name, which stays the link's text). Logos and their rules
  are the app's own.
- **Every value renders the way its table cell does**: badges, names
  of linked records, a done-count, from the shared lookups in
  `<entity>-format.ts`. Never re-derive one for the view.
- **An empty value is passed through as it is** (`null`, `''`, or
  `list.length > 0 && …`), and `EntityView` shows a dash (read as "Not
  set"), never a blank. A field's `emptyLabel` replaces it only where
  words say more ("No budget yet"). A yes/no is never empty: it reads
  Yes or No (cell pattern 12).
- **A reference links to the referenced record's view** when that
  entity has one: the name, from the same lookup by id the table uses,
  inside `<Link to={`/<other>/${id}`}>`. Without a view, the plain name
  (Widget's categories have none).
- **Sub-records are read-only** unless the plan's `Quick actions`
  names the list: the done-count, then each item in order with its
  state as a glyph and words, never a checkbox. Widget's checklist is
  a quick action, so this is the markup to use:

  ```tsx
  <div className="flex flex-col gap-2">
    <p className="type-caption tabular-nums text-muted-foreground">{checklistDoneCount(items)}</p>
    <ul aria-label="Checklist items" className="flex flex-col gap-1.5">
      {items.map((item, index) => (
        <li key={index} className="flex items-start gap-2">
          {item.done ? (
            <CircleCheckIcon role="img" aria-label="Done" className="mt-0.5 size-4 shrink-0 text-success-text" />
          ) : (
            <CircleIcon role="img" aria-label="Not done" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          )}
          <span className={item.done ? 'text-muted-foreground' : undefined}>{item.text}</span>
        </li>
      ))}
    </ul>
  </div>
  ```

  A list of links: each an
  `<a target="_blank" rel="noreferrer">` with an `ExternalLinkIcon`
  and a visually hidden "(opens in a new tab)".

### The view: long text and notes

- **Long text the plan marks Markdown** renders through the
  foundation's `<Markdown>`: headings, lists, tables, callouts
  (`> [!NOTE]`) and links, links opening in a new tab; raw HTML shows
  as the characters typed, never as markup. The app needs no Markdown dependency of its own. Plain
  long text renders as text (`whitespace-pre-line` keeps its line
  breaks). Give `<Markdown>` and `RichTextEditor` a `headingLevel` for
  where they sit: the default (3) in an `EntityView` section,
  `headingLevel={2}` for a `RichTextEditor` on a form straight under
  the page's `<h1>`. Text that's imported or pasted from another
  tool (often starting at `##`) needs nothing more: the text's own
  highest heading takes `headingLevel`.
- **A checklist kept in the text** (`- [ ] item`, `- [x] done`) is
  ticked where it's read wherever the notes are edited in place (an
  `EntityView` section with a long-text `edit`, an `EditableValue`
  around the `<Markdown>`): each box a checkbox named for its item, and
  a tick saves the whole text with only that box flipped, through the
  section's own save, with nothing to wire. `tasks: false` on the
  section keeps the boxes pictures (a checklist filled in elsewhere).
  Notes read where nothing edits them pass the field's save
  themselves, `<Markdown onTasksChange={save}>`; without it the boxes
  are pictures and the text stays read-only. A list's "2/5" column counts them
  with `countTasks(text)` (`{ done, total }`; `total` 0 for none).
- **Pages in the notes** (a record's notes linking to pages of their
  own, each a title and its own Markdown at its own URL, and a page's
  notes linking to pages under it, to any depth): the app keeps the
  pages (a table, an API, a screen per page); the foundation only
  draws and makes the links. A page is linked by an ordinary Markdown
  link, `[Getting Started](/notes/12/pages/3)`, so the notes stay
  Markdown and nothing about how they're stored changes. Give
  `<Markdown>` and `RichTextEditor` the same `pageLink={(href) => …}`:
  return `{ title, removed, onRestore }` for an address that is one of
  the app's pages (look it up in the record's pages, already loaded),
  `null` for any other link. A page link shows the page icon and the
  page's title and opens it in this tab; alone on its line it's a row
  of its own; a removed page (soft-deleted) shows "Page removed" and,
  with `onRestore` (the app's undelete, returning its promise),
  Restore. Give the editor `onCreatePage={(title) => createPage(title).then((page) => pagePath(page))}`
  too: "/page" (and Turn Into Page on selected words) asks for a
  title, awaits the new page's address and puts in the link; a
  rejection shows in the title box in the gateway's words and leaves
  the text as it was. The page's own screen puts `PageTrail` above its
  title (`crumbs`: the list, the record, every page above this one,
  then this one, last, with no `href`): it folds the middle into a "…"
  menu when it doesn't fit. A page's notes take the same two props, so
  nothing assumes one level: the app decides where a new page lives
  (under the record, or under the page whose note it's in).
- **Notes worth taking on paper** (a visit's prep and questions, a
  guide, a checklist to tick by hand): mark each of those sections
  `print: true`. The header gets a Print Notes icon (`printLabel`
  renames its tooltip and name) that prints the marked sections alone, under the title
  and subtitle: no rail, no shell, no buttons, light paper in either
  theme, headings and bullets as written, nothing folded, tables
  ruled with room in their empty cells. `print: { answerSpace: true }`
  also leaves space under each item of the section's numbered lists,
  for questions answered by hand. A section's own content that should
  print differently (a list of sub-items as plain text) reads
  `usePrinting()`, true in the printed copy. The browser's own print
  (Ctrl+P) still prints the whole page. A page of the app's own that
  isn't an EntityView (a note always being edited) prints the same way
  with `PrintNotes`: `title` and `sections`, a section with no `title`
  printing its content straight under the name. From a menu item
  instead of a button (a tab's right-click menu, a row's ⋯ in
  `rowActions`), `usePrintNotes()`: its `print(notes)` in the item's
  select handler, its `copy` rendered once on the page
  ([design-language.md "Printing a page of the app's own"](design-language.md#printing-a-page-of-the-apps-own)).

### The view: quick actions and editing in place

- **Quick actions: only the fields the plan's `Quick actions` line
  names**, each a control that saves on its own (cell pattern 17,
  `widget-quick-actions.tsx`). A `yes/no` is a
  `Switch` with its words (`WidgetInStockSwitch`); a sub-record list's
  yes/no item field is a checkbox per item in a named group
  (`ChecklistItem`), whose change is a function of the record
  (`(current) => ({ checklist: ... })`) so quick ticks build on each
  other. Each control calls `useSave<Entity>Field(id)` itself and shows
  its own "Saving" spinner; nothing is disabled. A control goes where
  the field already shows (`badges`, a field's `value`, a section's
  `content`): `EntityView` needs nothing new. **With no `Quick actions`
  line, every value is read-only** and there is no quick-actions file:
  the view is exactly the read-only one above.
- **Edit in place: only the fields the plan's `Edit in place` line
  names** (cell pattern 18). Build them from the form: `const form =
  formEdits({ values: <entity>ToFormValues(record), schema:
  <entity>FormSchema, toWire: formValuesTo<Entity>Update, save: (update)
  => edit.mutateAsync(update) })` (`widgetEdits` in `widget-view.tsx`),
  then `form.edit('<field>', { kind, control })` for each field: its
  value, its rule (in the form's words) and its save come from the form,
  and a save sends only the keys that changed (`together` for keys that
  travel as a pair). `form.preset('<field>', inPlace.select({ … }))`
  takes a preset's control and look instead; `form.save('<field>')` is a
  field's save on its own (a switch). By hand it's `editInPlace({ kind,
  value, control, schema, save })`:
  `value` is what the form's control starts from, `control` is the
  shared control from `<entity>-fields.tsx` given the props it's
  handed (`readOnly={props.disabled}`, `aria-label={props.label}`,
  `aria-describedby={props.describedBy}`), `schema` is the form's own
  rule (`<entity>FormSchema.shape.<field>`), and `save` is
  `useEdit<Entity>Field(id).mutateAsync({ <field>: value })` (copy
  `useEditWidgetField`: the single-field save with `optimistic: false,
  toastOnError: false`). `kind` follows the control: `text` (one line;
  a number or integer too), `long-text` (Markdown, `RichTextEditor`
  with `onProblem={props.onProblem}`; notes are `inline: true` by
  default, the control passing `inline={props.inline}` and
  `toolbar="floating"` (on the form too: "Forms" below) with no
  `autoFocus`, as Widget's Description does; a short one opened by a click is
  `autosave: true` with `autoFocus`), `choice` (a
  select or a single reference: its list opens with the field,
  `defaultOpen`, non-modal, `onChange={(v) => props.commit(v)}`,
  `onOpenChange={(open) => !open && props.cancel()}`; a yes/no switch
  commits on change), `multi` (a multi reference; `isEqual` comparing
  ids as a set; a field the plan marks `small` is `MultiPick`, on the
  form too, every option loaded once, and saves each click itself:
  `value` is the record's, `onPick` the single-field save as a
  function of the record, cell pattern 18 "A small set"). A plain
  text, number, money, date, single choice or single reference whose
  form control is a plain box (no control of the entity's own) can be
  the package's preset instead, one line with no control to wrap:
  `{ label, edit: inPlace.money({ value, save }) }` (cell pattern 18,
  "Presets"); a link with a label is `inPlace.link`, and two fields
  that must agree are `inPlace.fields` with its `rule`. A field gets `edit`, a `content` section gets `edit`,
  the title gets `titleEdit={{ label, ...edit }}`, and a header badge
  wraps itself in `<EditableValue label edit layout="inline">`. The
  shown value stays exactly as before. A sub-record list the line
  names is `editInPlace({ kind: 'list', ... })` on its `content`
  section (cell pattern 18, "A list of sub-items"; copy `checklist` in
  `widgetEdits`): the form's row as `renderItem`, from one component
  shared with the form (`WidgetChecklistItemFields`), the item as the
  view shows it (its quick action, if any) as `renderShown`, the list's
  schema, and `save: (change) => edit.mutateAsync((current) => ({
  <field>: change(current.<field>) }))` (an item with a reference:
  copy `pairings` in `widgetEdits`, above). **With no `Edit in place`
  line, nothing is editable in place** and none of this is copied.
  Never a computed field.

### The table opens the view, and the form opens the new record

**The table opens the view, and the form opens the new record.** The title
column's link is the way in (a `yes/no` marked `toggle` stays in its
row). Adding opens the new record's view (the id the create returns);
cancelling goes back to the list. Each navigates with `{ replace: true }`,
so Back from the view doesn't reopen the form. (An edit form, where the
plan has one, goes back to the record's view on saving or cancelling.)
The create and restore mutations put the saved record into its detail
cache (`setQueryData`), so the view shows the save at once, and the
delete mutation drops it (`removeQueries`), so the view it leaves never
refetches a record that's gone. `entityQueries` does all three; a
hand-written hooks file must too.

### `<SelectValue>` shows the value, not the label

**`<SelectValue>` shows the value, not the label.** Base UI renders the
raw *value*, and `placeholder` only applies when the value is `null`.
Any `Select` whose "nothing chosen" state is a sentinel rather than
`null` therefore displays that sentinel on screen unless you pass the
children function. That's a toolbar filter, where "no filter" is
`'all'` — copied straight from `widgets-table.tsx`: a label constant
read by both the trigger and its `<SelectItem>`.

**An optional `single choice` field** is never a hand-written `Select`
with a sentinel: it's the package's control, which holds "nothing
chosen" as `null` and shows its words itself. Five or more options are
an `OptionSelect` (its first item "Not set", `emptyLabel` for other
words); two to four are `ChoiceButtons` with `clearable`, pressing the
picked one again to clear it. The zod schema takes `null` for unset
(`.nullable()`) and sends it as it is. Step 8's specs assert the
**unset** display, not only a picked one.

### Choosing how each column looks

**Choosing how each column looks.** The plan says what a field *means*,
not how its cell should render. For most columns plain text is right and
there is nothing to decide. Where there is:

- [`cell-patterns.md`](cell-patterns.md) is the catalogue, each
  pattern with the parts a first attempt gets wrong.
  They are markup to copy, not components to import.
- If the developer doesn't have a preference, don't pick for them and
  don't guess: follow [`column-options.md`](column-options.md) to build
  a short page of numbered options over the same sample rows, and let
  them choose.
- Any colour involved: [`design-language.md`](design-language.md). Most
  values should stay grey, and colour is never the only signal.

## How a list opens a record

Every list opens its records one of a few ways, and says which on its
`DataTable` with `opens`, so a change to how the foundation opens
a record reaches every list on the next upgrade. With
`uiFoundation({ requireTableOpens: true })` in `eslint.config.js` (the
template has it), a `DataTable` without `opens` fails lint. The plan
picks one per list (`docs/entities/<entity>.md` "List screen"):

| `opens.kind` | The record opens | Use it for |
| --- | --- | --- |
| `dialog` | in a dialog over the list, with Open Full Page; the record also has its page | most records |
| `dialog-only` | in a dialog over the list, and has no page of its own | a small record with no notes, where a page would only repeat the dialog |
| `page` | on its own page, `/<entities>/:id` | a record too big for a dialog: a drawing, an ordered sub-list, long writing |
| `panel` | in the panel beside the list (`detailPanel`) | reading records one after another |
| `rows` | nowhere: every value is edited in its row (cell pattern 18) | a record of a field or two |

A list's title, column headers, menus, view pills and buttons are Title
Case ("Rows per Page", "Show Deleted", "View All"); its empty state and
messages are sentences ("No books yet") ([design-language.md "Words on screen"](design-language.md#words-on-screen-title-case-and-sentence-case)).

**The empty states are the table's, from a noun**: `empty={{
...list.empty, noun: 'books', description: 'Add the books on the
shelves.', newAction: <Button>Add Book</Button> }}`, with `list.empty`
from useTableUrlState. It says "No books yet" with the description and
New, "No books match your filters" with Clear Filters, or, while the
deleted records show, "No deleted books". At a list's plain address its
default view's filters aren't the reader's, so it says "No books yet"
there. Never a ternary of `emptyTitle`s; those props stay for words
these can't say.

**Show Deleted, for an entity with soft delete**: useTableUrlState's
`deletedFilter: 'deleted'` returns `deleted`, given to ListHeader
(`deleted={{ ...deleted, noun: 'books' }}`, "Show Deleted" in ⋯) and to
DataTable (`deleted={{ ...deleted, onRestore: (book) =>
restore.mutateAsync(book.id) }}`). While they show, each row's action is
Restore ("Restored <name>"), rows don't open and the views step aside.

Whichever it is, the record edits in place (cell pattern 18, EntityView's
`edit`) rather than through an Edit button and a form page, wherever the
plan allows it.

```tsx
// The list: `to` is the record's absolute address.
<DataTable opens={{ kind: 'dialog', to: (row) => `/<entities>/${row.id}` }} … />
<DataTable opens={{ kind: 'rows' }} … />

// src/App.tsx, for `dialog` and `dialog-only`: the list route wraps its
// element, and the view becomes its child.
{
  path: '<entities>',
  element: <RecordDialogRoute list={<<Entity>sTableRoute />} label="<Entity>" />,
  // dialog-only: <RecordDialogRoute fullPage={false} … />
  errorElement: <RouteErrorBoundary />,
  children: [{ path: ':id', element: <<Entity>ViewRoute />, errorElement: <RouteErrorBoundary /> }],
},
{ path: '<entities>/new', element: <<Entity>FormRoute /> },        // unchanged siblings

// A list that isn't a DataTable (a board's cards): a link that opens over it.
<Board renderCard={(item) => <RecordLink to={`/<entities>/${item.id}`}>{item.name}</RecordLink>} … />
```

**A list that isn't the record's parent route** (the list at
`/<entities>/list`, the record at `/<entities>/:id`): the route the two share
wraps them, with `listPath`. The list's own route has no element (the
`list` prop draws it), and every other child is a record. Opened from
the list, the record is the dialog over it; closing goes back to
`/<entities>/list`; a deep link is the full page, as above.

```tsx
{
  path: '<entities>',
  element: <RecordDialogRoute list={<<Entity>sTableRoute />} listPath="list" label="<Entity>" />,
  children: [{ path: 'list' }, { path: ':id', element: <<Entity>ViewRoute /> }],
},
```

**A sub-record over its parent's page** (a parent's documents,
`/<parents>/7/<children>/31`): the same dialog one level down. The
parent's page is the `list`, the sub-record its child, and
`fullPage={false}`, so a reload of the sub-record's address is the dialog
over the parent again. The parent's table of sub-records says
`` opens={{ kind: 'dialog-only', to: (row) => `/<parents>/${row.parentId}/<children>/${row.id}` }} ``,
and the sub-record's view is its ordinary `EntityView` (`back` to the
parent). Keep the parent's other routes (its `edit`) siblings of
`<parents>/:id`, not its children: every child of the route is drawn in
the dialog.

```tsx
{
  path: '<parents>/:id',
  element: <RecordDialogRoute list={<<Parent>ViewRoute />} label="<Child>" fullPage={false} />,
  children: [{ path: '<children>/:childId', element: <<Child>ViewRoute /> }],
},
{ path: '<parents>/:id/edit', element: <<Parent>FormRoute /> },   // a sibling, not a child
```

**A new record over its list**, for a create form of up to about
8 fields (a longer one is its own page, `<entities>/new` beside the list as
above): the list's `new` child route, named by `newPath`, is a
`FormDialog` over the list, from the list's New button
(`<RecordLink to="/<entities>/new">` or `useOpenRecord()`) and from a deep
link alike. Closing goes back to the list as a record's dialog does, and
after the save `useNewRecordDialog().openRecord(to)` opens the new record
over the same list, in the form's history entry.

```tsx
{
  path: '<entities>',
  element: <RecordDialogRoute list={<<Entity>sTableRoute />} label="<Entity>" newPath="new" />,
  children: [
    { path: 'new', element: <New<Entity>Route /> },
    { path: ':id', element: <<Entity>ViewRoute /> },
  ],
},

// New<Entity>Route: the form's own fields and react-hook-form, in FormDialog (no `open`).
const created = useNewRecordDialog()
<FormDialog
  title="New <Entity>"
  submitLabel="Add <Entity>"
  onSubmit={form.handleSubmit(async (values) => {
    const saved = await create.mutateAsync(values)
    created?.openRecord(`/<entities>/${saved.id}`)
  })}
  form={form}
  isSubmitting={create.isPending}
  submitError={create.error}
>
  …fields (FormField)…
</FormDialog>
```

- **The row opens it**: a click on the row, Enter on it, ↑/↓ between
  rows. So does a click on a link in the row to the record's own address
  (the name cell can stay a plain `<Link>`), and in a card layout a click
  on a card's link to it; a modified click still opens that link in a new
  tab. Other links and controls in a row keep their own click.
  `onRowClick`, when given, wins over `opens`.
- **Knowing which row a key opens**: `onKeyOpen={(row, event) => …}` is
  called as Enter is about to open a row (a table's row or its title
  link, a phone's row, a card's link), in the press's own task, before
  anything opens; never for a click. Use it when the next key must not be
  lost, such as a list whose records open on an editor
  (`holdKeysForNextEditor({ fromText: true })`).
  `event.preventDefault()` leaves the opening to the app, which then
  opens the record itself (`navigate(to, { flushSync: true })`, drawn
  before the next key).
- **The history entry decides dialog or page.** `opens`, `useOpenRecord`,
  `<RecordLink>` (a `<Link>`) and `recordDialogState(location)` (for a
  `<Link>`'s own `state`) put the list's address in the entry's state;
  the record's route then draws as a dialog over the list. **A deep link**
  (pasted, bookmarked, reloaded in a new tab) has no such state and **is
  the full page**, back link and all, as is a record opened from a page
  other than its list (a link on the home page). With `fullPage={false}`
  there is no page: a deep link or a link from another page opens the
  dialog over its list, at the list's plain address.
- **The view is unchanged.** `EntityView` sees the dialog: its title
  names the dialog (`label` names it while loading or on an error), the
  back link gives way to the dialog's bar, and not found's "Back to …"
  closes the dialog. Loading, error with Try Again, and the plain 404
  show inside it. A screen that isn't an `EntityView` can read
  `useRecordDialog()` (null on the full page) for its `close`, as a
  Delete should, rather than navigating to the list:
  `onDeleted={() => (dialog ? dialog.close() : navigate('/<entities>'))}`.
- Specs: the package's own cover the
  dialog. An app's spec opens a record from the list, checks the
  address, closes it with Escape, and checks the list's filter survived.

### The record view

Every record a list opens is an `EntityView`, the same one in a dialog
and on its page, and every one has the same shape, so a change to the
view reaches them all. Its field labels, tab names and buttons are Title
Case ("Print Notes", "Hide Empty"); an empty value's words and its
messages are sentences ("Not set") ([design-language.md "Words on screen"](design-language.md#words-on-screen-title-case-and-sentence-case)).
A record uses the parts it has, in this order:

- **Header**: the title, edited in place (`titleEdit`); under it a
  one-line summary field, edited in place (`subtitle`: a goal, a
  description); beside it the status as a quick action (a picker saved
  at once), drawn as its `StatusMark` (icon, colour and word), and
  other status-like fields as badges, edited in place. A
  record with a face or a mark of its own (a person's avatar, a
  service's logo, a cover) puts it left of all that (`leading`).
  `actions` holds the record's own commands in words (Run, New Visit),
  then Delete (soft, with Undo) as an `IconAction`, never Edit. Print
  notes is an icon of EntityView's own.
- **Strip**: the record's key numbers and ratings (`strip`, a
  `KeyStats`, as wide as its numbers), each edited in place
  where it's shown (a stat's `edit`). An inline `EditableValue` there keeps its pencil's room
  at rest, so nothing moves on hover; an app's own wrapping row of
  inline values passes `keepPencilRoom` for the same.
- **Sections** (no right rail): one column. The label/value facts
  are placed `rail`, which makes them the last tab, Details, on a record
  with tabs, and keeps them in the column on one without; the long text
  (notes, a body) is folded by its toggle headings (`foldKey`, built
  with `foldKeyFor(app, entity, id, field)` and the same on the
  `<Markdown>`, its editor and its Outline;
  `## Safety {toggle="true"}`, the only headings that fold) with an
  Outline for a long one and Print Notes (`print`). A small box of short
  facts may sit beside the one tab it explains (placed `rail` with that
  `tab`), never free text. Every value edited in place (`edit`), a
  sub-item list included (`editInPlace({ kind: 'list' })`).
- **A section with nothing in it, or that failed to load**: one quiet
  line, never a box or a hand-written `<p>`. Empty is `<PartEmpty
  size="line" text="No linked notes yet." action={{ label: 'Add a Note',
  to }} />` (the action when there's a way to start); failed is
  `<ErrorState size="line" error={error} onRetry={refetch} />`, which
  keeps Try Again and Sign In Again.
- **Tabs**, for a main column with **three or more groups of
  long content** (the steps, where it's used, the reasoning): a `tab` on
  each main section groups them under a tab list, the selected one in
  `?tab=`. Give each tab that holds records its count (`tabCounts={{
  Updates: updates.length }}`); the bar sticks as the record scrolls,
  with the record's name above it. Fewer groups stay one scroll, folded by headings. A record's
  Notes stay outside the tabs, above them, unless they are one tab's
  content; the strip never goes in a tab, and the facts are a tab of
  their own (Details, `detailsTab` to name it otherwise).
- **Facts beside their labels** (`railFields`, `beside` by default), so the short facts read as a list of pairs rather than a column
  of labels; keep labels to a word or two.
- **The facts rail**: `factsRail` on the
  view puts the record's short facts in a narrow column beside the
  record's body where the view has room (60rem at the default Text Size,
  more at Large and Extra Large as the rail grows: a laptop's page, a
  record dialog), so the page doesn't end 900px in. The strip stays above it at
  full width, and the rail starts level with the first content under the
  strip: the open tab's first section (beside the tab's content, not its
  bar), or the first card when cards come before the tabs. Beside
  the rail the record's cards fill the column up to it, as wide as the
  tab bar (Details too, which elsewhere keeps a 42rem reading width), and
  their rows keep a compact 10rem label so the values get the rest.
  Only short values go in it,
  and the API holds to that: a rail section is `facts`, not `fields`,
  each fact one of a few kinds, never free markup:

  ```tsx
  { title: 'Facts', placement: 'rail', facts: [
    { label: 'Status', ...TASK_STATUSES.fact(record.status) },
    { label: 'By', kind: 'text', text: formatDay(record.due) },
    { label: 'Areas', kind: 'badges', items: record.areas.map(areaLabel) },
    { label: 'Flags', kind: 'badges', items: [{ label: 'Pinned', icon: PinIcon, tone: 'info' }] },
    { label: 'From', kind: 'record', name: provider.name, to: `/providers/${provider.id}`, short: true },
    { label: 'Open Tasks', kind: 'count', count: record.openTasks, to: `/tasks?project=${record.id}` },
    { label: 'Task', kind: 'link', href: task.url, name: task.name },
  ] }
  ```

  - `text` is a date, a number or a person's name. `badges` are a few
    short labels. `emoji` is the record's emoji (`{ label: 'Emoji', kind:
    'emoji', emoji: record.emoji }`), drawn as Noto's picture.
  - **Nothing in the rail is ever cut**, at any Text Size: a value
    too long for its line wraps onto another (text, a badge inside its
    badge, a link, a record, a list item), and unbroken text breaks
    anywhere. The same in Details. The rail is 300px, 375px at Large and
    420px at Extra Large, so a short value still keeps one line.
  - A link to another record is `record`, and must say `short: true`:
    the app vouches its names are short (a person, a place). Records
    with long titles (a list of discussions, a log's entries) never go in
    the rail: they're a tab of their own, with its count.
  - Anything else (a sentence, a closing condition, notes) is a
    `fields` or `content` section: in Details, never the rail.
  - What's in the rail isn't repeated in Details. A Details tab left with
    nothing isn't drawn. On a phone (or a view under 60rem) the rail's
    sections are back in Details, as rows.
  - `edit` works on a fact as on a field; at rest it's drawn by its kind.
  - **The status first**: a record's status is the first fact at
    the top of the right rail, edited in place there; a status that
    changes only through an action stays read-only, with the action as a
    small button under it and a tooltip saying why. Mark it
    `recordStatus: true` and the view puts it first, wherever it is in
    `facts`:

    ```tsx
    { label: 'Status', recordStatus: true, ...TASK_STATUSES.fact(record.status),
      // Editable in place:
      edit: inPlace.select({ ... }),
      // Or, changed only by an action (closing records a date and a reason):
      hint: 'Changes when the record is closed.',
      action: { label: 'Close…', render: (button) => <CloseRecord record={record} trigger={button} /> } }
    ```

    `action` is a small button under the value: `onClick`, or `render`,
    which is given the button so the app's own action (its dialog) opens
    from it with the same look (`<DialogTrigger render={button} />`).
    `hint` is an info button after the value, its words in a tooltip on
    hover and keyboard focus, and a line under the value on a touch
    screen. Both are drawn in Details too, where the rail folds.
  - A `badges` item may be `{ label, icon }`: the icon (a
    component or a node) before the label, in the muted tone. With
    `tone` (`success`, `warning`, `info`, `destructive`) a label
    that is a state ("Pinned", "Overdue") is the outline badge in that
    tone, its icon too; the word still says it. A flag that's set reads
    at a glance this way, edited in place as any badges fact (its `edit`
    picks the flags; at rest each is drawn in its tone), and the tone
    comes along where the rail folds into Details on a phone. Untoned
    items are the plain outline. Give each state its tone from the design
    language's badge tones, never a colour of the app's own:

    ```tsx
    const FLAG_BADGE = { blocked: { label: 'Blocked', tone: 'destructive' }, needsYou: { label: 'Needs you', tone: 'warning' } } as const
    { label: 'Flags', kind: 'badges', items: record.flags.map((flag) => FLAG_BADGE[flag]), emptyLabel: 'None',
      edit: editInPlace({ kind: 'multi', value: record.flags, save: (flags) => save({ flags }), control: (props) => <MultiPick options={FLAGS} value={props.value} onValueChange={props.onChange} aria-label={props.label} aria-describedby={props.describedBy} /> }) },
    ```
  - **A rating** is `kind: 'rating'`, drawn as the list's cells
    draw it, never as "4 of 5" text: stars (the default) or hearts for a
    score out of `max` (5), the step bar for a quality level. `null` is
    empty (its `emptyLabel`). A score the person gives (my rating) is
    edited in place with **`inPlace.rating`**: the stars are then
    the value, a click on one saves it, a second press on the set one
    saves `null`, and an empty one shows five empty stars to click rather
    than its `emptyLabel`. A score that isn't the person's to set (a
    critics' average) stays read-only:

    ```tsx
    { label: 'My Rating', kind: 'rating', value: record.rating,
      edit: inPlace.rating({ value: record.rating, save: (rating) => save({ rating }) }) },
    { label: 'Loved', kind: 'rating', look: 'hearts', value: record.loved,
      edit: inPlace.rating({ value: record.loved, glyph: 'heart', save: (loved) => save({ loved }) }) },
    { label: 'Quality', kind: 'rating', look: 'bar', value: QUALITY[record.quality].value, word: QUALITY[record.quality].word },
    ```

    A quality level drawn as the step bar is an enum, not a score: edit
    it with `inPlace.select` over its levels.
  - **A yes/no** is `kind: 'switch'`, a switch toggled where it
    is, named by the label, never a two-choice select. Return the save's
    promise: the switch shows the new state while it runs and goes back
    if it fails, the reason and Try Again on a line under it. `on`/`off`
    words are optional (both or neither):

    ```tsx
    { label: 'Shared', kind: 'switch', checked: record.shared, on: 'With the team', off: 'Only me',
      onCheckedChange: (shared) => save({ shared }) },
    ```
  - **The strip's values** take `info` (a tooltip on an info button) and
    `action` (a small button under the value) as rail facts take `hint`
    and `action`; a stat's `hint` stays its caption line. A
    header button that needs a short line under it ("12 searches left")
    is wrapped in `<ActionHint hint="…">`. Inline-edited header badges
    keep their pencil's room on their own.
- **A tiny record** (a few fields and no notes, like a lookup's
  row) opens as a small card: `RecordDialogRoute look="card"`, usually
  with `fullPage={false}`. A 420px dialog (a sheet on a phone), its
  title, Delete, Open full page and Close on one line, its facts as
  plain rows. The view's `strip` (KeyStats) is left out in the card;
  `cardStrip` keeps it, and the record's own page still shows it.
- **Empty fields folded** (`emptyFields="fold"`): each card shows
  what's known, then "N empty" opens the rest, still edited in place.
- **A few equal things** (a plan's phases, a price at each store, a
  handful of options) are one `EqualItems` in a section, one look
  per set: `cards` for little to say about each, `table` for things
  compared on the same values, `featured` when one is current or best,
  `panels` when each has several details, `stepper` for a
  sequence with a current step whose items are looked at one at a time
  (numbered steps picking the one panel shown; design-language.md "A few
  equal things"). The same steps read only, on a list card with a
  caption under the current one ("Day 12"), are `StepTrack`.
  Never hand-made cards, a grid or a stepper of their own. An item
  edited or removed on its own carries its editor as `content` and its
  Edit and Remove as `actions`, `wide` while the editor is open;
  never an editor put in a field's value.
- **A big record's own parts** (a drawing, a player, a checklist of
  documents) are sections in the view, not a screen of their own.
- **Its history** (who changed what, and when), where the plan asks for
  it, is a History tab, last: a `ChangeHistory` fed by a route of the
  app's own that reads `read_history` (below, "Log the entity's
  writes"), loaded only once the tab is open. The app passes `noun`
  ("the game") and `describe`, each key's label and its value's words
  from the page's own formatters; a key it returns null for (bookkeeping,
  a person's own values) isn't shown. Its error stays inside the tab.

Edit and its form page stay only for a field the view can't edit in
place yet; the plan says which, and the gap is raised for the package.

### Forms

Every create and edit form is an `EntityForm` (a page) or a `FormDialog`
(up to about eight fields, over its list), and every one has the same
shape:

- **One column, short fields sharing a row.** Give each `Field` its
  `size` and the form lays the rows out itself, from the order: `s` a
  number or a short code, `m` a date, a status, a choice of two to four
  or a rating, `l` a name or a pick of a record, and no `size` (`full`)
  for long text, a list or anything that needs the row. Consecutive short
  fields share a row, up to three, as wide as their sizes; a long one
  takes one short partner (Series and Number). `<Field solo>` keeps a
  short one alone where a pairing would read wrong. Under 48rem every
  field takes its own row but two dates or two numbers (`DateField` says
  so itself; a date picker of your own with `kind="date"`). A choice
  (`ChoiceButtons`, found by itself, or a `ToggleGroup` that is the
  field's own control) shares a row only with another
  choice, two to a row; on a phone two stay side by side while both
  groups fit, and go one per row when they don't. Never a hand-made
  `sm:grid-cols-2` row. The picked option is in the theme colour;
  a status choice gives each option its `kind`, so its icons are
  `StatusMark`'s in their colours (below).
- **Order:** required first, the status next, long text last.
- **Notes** (a Markdown long text: notes, a description, a body) are a
  `RichTextEditor` with `toolbar="floating"` on the form as in place.
  Give it the app's `upload` (the one
  `ImageField` takes) for the Image button and for pasted and dropped
  pictures, which go in as `![](url)`; a refused or failed picture says
  why in a toast. A picture's description (its alt text) is set from the
  button on it once it's selected. Without `upload` there's no Image button, and a picture
  can't go in at all. `imageButton={false}` leaves the button off and
  keeps paste, drop and "/image"; `fullScreenButton={false}` leaves Full
  Screen off (cell pattern 18).
- **Required:** `<FieldLabel required>` (an asterisk, and `aria-required`
  on the control it names). Nothing on an optional field: never
  "(optional)".
- **Labels** above the box, in Title Case ("My Rating"), and the form's
  title, section titles and buttons too ("Save Changes"); help text,
  placeholders and messages stay sentence case ([design-language.md "Words on screen"](design-language.md#words-on-screen-title-case-and-sentence-case)).
  Help text (`FieldDescription`) only where the label can't say it, one short line.
  A placeholder only for a format the box needs (`https://`), never an
  example that looks like a value.
- **Messages say what to do**, in the app's voice: "Give it a title",
  "Enter a full address, starting https://", never "Title is required".
- **A status** is an `OptionSelect` with the same `render` (its
  `StatusMark`) as its cell and the record: `inPlace.select`'s
  `{ value, label }` options. A status of two to four is `ChoiceButtons`
  with each option's `kind`, its status kind:
  `{ value: 'done', label: 'Done', kind: 'done' }` draws the kind's icon
  in its colour before the word, the same as the record's `StatusMark`
  (`icon` overrides the kind's icon; an `icon` with no `kind` stays
  uncoloured). Declare the enum's kinds and words once with
  `defineStatuses` (design-language "Status marks") and take the
  options from it: `options: TASK_STATUSES.options`.
  A status of five or more is an `OptionSelect` with the same `kind` on
  each option: the kind's icon in its colour before the words, on
  the trigger and on each item in its list (`inPlace.select` passes them
  through). With `kind`, leave out a `render` that draws its own icon
  (a `StatusMark`), or the option shows two.
  A status picked several at once (a multi-value status filter, a
  "statuses" field) is a `MultiChoice` given those same options:
  `options={STATUS_OPTIONS}` in place of bare values, so each option's
  kind icon (or `icon`) is drawn before its words in the list, on its
  chip, and on a filter's summary ("Status: ● Active +1"), and its
  `label` names it with no `getLabel`.
- **The controls**: a choice of two to four short options is
  `ChoiceButtons` (`inPlace.choice` in place), five or more an
  `OptionSelect`. A date is `DateField`. A single reference is
  `ReferenceCombobox` (`inPlace.reference` in place), several are
  `MultiReference`, and a set the app loads whole (tags, a few dozen
  records from its list query) is `MultiPick`, whose chips wrap and which
  shows 30 before "Show All". Where a missing record stops the form, give
  the reference `onCreate(name)`: open the other entity's `FormDialog`
  with the name filled in, and resolve with the record it saves (or
  `null` on Cancel), through `usePickerCreate`.
- **Cards** (`<FormSection title>`) only on a form of eight fields or
  more, never in a dialog; a short form is one run of fields. There,
  each sub-record editor (`ListEditor`) sits in a card of its own, titled
  by the list; on a shorter form it's a `FieldSet` with its `FieldLegend`.
- **Pass `form={form}`** (react-hook-form's `useForm()`). From it,
  leaving (a link, Back, the sidebar, Cancel) asks "Discard your
  changes?" once something is typed and a reload asks the browser;
  navigating while saving (the save's own move to the record) doesn't;
  a refused Add moves to the first problem and the bar says "2 to fix".
  `dirty`, `errors` and `isSubmitting` read from it; pass one only to
  say something else (`isSubmitting={create.isPending}`, a mutation's
  own). The form draws a failed save as a `Notice` with Try Again in its
  bar, which sticks to the window's bottom on a long form.
- **Each field is a `FormField`**, bound by its name: the label (with
  `required`'s mark), the control, the hint and the error under it, in
  one element. It finds the form from `form={form}`; outside
  EntityForm and FormDialog, give it `control` or a `FormProvider`.

  ```tsx
  <FormField<BookValues, 'title'> name="title" label="Title" required size="l">
    {({ field, id, aria }) => <Input id={id} {...aria} {...field} />}
  </FormField>
  <FormField<BookValues, 'status'> name="status" label="Status" required size="m">
    {({ field, id, invalid }) => (
      <OptionSelect id={id} options={STATUSES} value={field.value} onValueChange={field.onChange} invalid={invalid} />
    )}
  </FormField>
  ```

  A plain input spreads `aria` (`aria-invalid`, and `aria-describedby`
  for the hint and the error); the package's controls take `invalid`.
  `Field`, `FieldLabel`, `Controller` and `FieldError` by hand stay for
  what FormField can't hold (a `FieldSet` of options, a list).
- **The words:** "New Book", "Add Book" (the word Add on every create
  form), and the toast after it "Added The Long Walk".

### Dialogs

Every dialog is one of three widths, `DialogContent`'s `size`:

| `size` | Width | On a phone (under 48rem) | Use it for |
| --- | --- | --- | --- |
| `confirm` | 420px | a sheet from the bottom, the buttons full width, the action above Cancel | a question with two answers: a delete, "Discard your changes?" |
| `form` | 640px | the whole screen, the title and buttons pinned | a small form (`FormDialog`, which is this size) |
| `record` | 1,120px | full width, with a 1rem margin round it | a record over its list (`RecordDialogRoute`, which is this size) |

A tiny record (a few fields, no notes) opens in the `confirm` width
instead, as a small card: `RecordDialogRoute look="card"`.

- **A dialog's title and buttons are Title Case** ("New Book", "Keep
  Editing"); a question or a message in it is a sentence ("Discard your
  changes?") ([design-language.md "Words on screen"](design-language.md#words-on-screen-title-case-and-sentence-case)).
- **Never a width of its own** (`sm:max-w-…` on `DialogContent`). A
  confirm's buttons go in `DialogFooter`, Cancel first, so the phone's
  sheet stacks the action on top.
- **A dialog with something typed asks before it closes**:
  `DialogContent dirty` (react-hook-form's `formState.isDirty`) makes Esc,
  ✕, a click outside and Cancel ask "Discard your changes?" first;
  nothing typed, nothing asked. Closing it from code after a save
  (`open={false}`) never asks. `DiscardChangesDialog` is that prompt on
  its own, for any other way of leaving with something unsaved.
- **A dialog that asks for one name is a `NameDialog`**: a list's New
  for a record that is only a name ("New Topic"), Rename, and a
  reference's `onCreate(name)` when the other entity is only a name
  (`defaultName={name}`). It trims and requires the name ("Give it a
  name"), shows a 422 on `name` under the field and any other failure in
  the dialog with Try Again, and closes once `onSave` resolves.
- **A form in a dialog is a `FormDialog`**: the title, the fields
  scrolling between it and the pinned Cancel and Add, a failed save as a
  destructive `Notice` above the buttons with Try Again, and `dirty`.
  An edit refused because the record changed elsewhere is its
  `conflict` instead ("Saves that don't overwrite").
  Opened from a page with `open`/`onOpenChange`; as a list's `new` route
  with neither (above).
- **A form is always a dialog, never a side panel**, except a phone's
  filters (a bottom sheet of controls for the list behind it). The panel
  beside a table (`detailPanel`) is for reading a row, never a form: a
  record read beside its list (`opens.kind: 'panel'`, cell pattern 23),
  or more of a record's own row (cell pattern 26), whose values may still
  be edited in place there, one at a time.

### Toasts and feedback

What the app says after something happens.
The rule: **a toast is for what happened out of
sight.** What happened where the person is looking says so there.

| What happened | What says so |
| --- | --- |
| A delete (soft: with Undo) | `DeleteAction`'s toast, "Deleted The Long Walk" |
| A record made, landing on its own page | a toast, "Added The Long Walk" |
| A record made where the person stays (a dialog over a page of tiles) | a toast with Open, "Added The Long Walk" · Open (`notify.done`'s `open`) |
| An edit in place, a quick action, a toggle | the value itself and its "Saved" (cell pattern 18). **Never a toast** |
| An action that failed, its button still there | `ActionError` beside the button: the reason and Try Again |
| The same, a small button in a table row, a list row or a form row | `ActionError look="line"` under it: a red line with Try Again |
| A pick that was refused, on a control that stays (a switch, a select, an emoji, a toggle group) | `SaveOnPick` round the control: it goes back, the same line under it (cell pattern 29) |
| An action that failed after its page was left | a toast that stays until it's closed (`useAction` does this) |
| A job that takes a while | `JobStatus` beside its button: "Checking 3 of 12…", then the result stays |
| A job that finished after its page was left | a toast (`useAction`'s `doneAway`) |
| A list or record still loading | skeletons, after 300ms (`Skeleton`'s `delay`; `DataTable`'s are) |
| The server can't be reached | `OfflineNotice` across the top (`AppShell` has it) |

- **One delete: `DeleteAction`.** `name`, `kind` (`soft` or `hard`),
  and the record's mutations: `id`, `remove` and, for a soft one,
  `restore` (each a `useMutation` result; DeleteAction calls
  `mutateAsync(id)` and awaits it, so Undo still works once the page or
  the row has gone). `onDelete` and `onRestore` stay for anything else
  (a delete with a reason). Its confirm asks "Delete <name>?"; the
  button is the filled destructive one; a failed delete keeps the dialog
  open with the reason. `verb="Retire"` for a retire.
- **The confirm's sentence is built from facts, never written.** By
  `kind`: "It goes to Deleted, and Restore brings it back." or "This
  can't be undone."; a soft delete on a list with no Deleted view
  (`deletedView={false}`) says "You can undo this right after." instead.
  `keeps="Its items stay."` comes first, `instead="archive it"` last
  ("To keep it, archive it instead."). `description` replaces the lot:
  only for something these can't say.
- **A row's delete** in a table's ⋯ menu is a `rowActions` entry with
  `delete` in place of `onSelect`, DeleteAction's props for that row
  (`name` is the row's `rowName` unless given): `{ label: 'Delete', icon:
  Trash2Icon, tone: 'destructive', delete: { kind: 'soft', id: row.id,
  remove, restore } }`. The table opens the confirm; no `open` state or
  wrapper of your own. A row's own icon is the same component
  (`size="sm"`).
  Never a delete without a confirm, never a hand-written dialog. Its icon
  is named "Delete <name>", so several on one page (a record's,
  each of its rows') are told apart; its tooltip says "Delete". A test
  finds one by `getByRole('button', { name: 'Delete The Long Walk' })`.
- **A delete that asks a reason: `DeleteAction reason`**. One
  optional field between the sentence and the buttons, a "Why" box:
  `reason={{ label: 'Why remove it?', hint: 'Kept with its history.' }}`
  and `onDelete={(why) => remove({ id, reason: why })}`, `why` trimmed
  and `''` when nothing's typed. The rest is the same confirm: 420px, a
  bottom sheet on a phone, Cancel then the filled destructive button, a
  refusal in the dialog with Try Again (sending the same words), and
  closing with something typed asks "Discard your changes?" first. One
  field only: a confirm that needs more is a `FormDialog`.
- **A toast's words come from `notify.done(verb, name, { undo })`**: the
  verb first, "Deleted The Long Walk", "Added Paper Atlas"; Undo, when
  given, then says "Restored The Long Walk". Never "X deleted", never
  "Book deleted". Toasts last 4 seconds, Undo's too.
- **A record made without leaving the page gets Open:**
  ``notify.done('Added', book.title, { open: `/books/${book.id}` })``.
  When saving closes a dialog and stays put (a homepage of tiles, a
  `FormDialog` opened from a page), the toast says "Added The Long Walk"
  with an **Open** link to the new record; never a hand-built sonner
  toast. `open` is a path (anything `Link`'s `to` takes) or
  `{ to, label }` for another word ("View"). With `undo` too, both show, Open first.
- **An error stays beside what failed**: `const save = useAction(mutation)`,
  `save.run(…)` on the button (`disabled={save.pending}`, a `Spinner` in
  it), `<ActionError action={save} />` next to it. The error stays while
  Try Again runs. Never
  `toast.error` from a screen: `notify.failed` is the fallback
  `useAction` uses when the component is gone.
- **Where a toast shows**: top centre on a laptop; at the bottom on a
  phone, above the shell's bottom bar, a form's stuck bar
  (`--toast-bottom-offset`) and an open dialog or sheet, or its buttons. The
  shell's `Toaster` does this; never a `<Toaster>` of the app's own.

## What not to copy

- Quick actions and editing in place (their files, hooks, specs and the
  in-place a11y block) unless the plan has the line, and then only for
  the fields it names (step 6).
- `width="full"` on `DataTable` unless the plan's List screen says
  `Width: full` (`content`, the default, is right for almost every list).
- The saved-views row in `widgets-table.tsx` (`VIEWS`, the "Saved views"
  button group and `visibleColumns`) unless the plan's List screen lists
  saved views. When it does, copy it: `useTableUrlState`'s third argument
  takes the views, `activeView` says which one the filters are, and that
  view's `columns` go to `DataTable`'s `visibleColumns` (the table's own
  default list when no view is active, or `undefined` for every column).
  Views fill the filters: write each view's whole meaning in its
  `filters` and `multiFilters` (a "Current" view names its statuses, never
  `{}` with the server's default doing the rest), name the one the list
  opens on with `defaultView`, and put what no control can show (a
  computed "overdue") in the view's `rule` (cell-patterns.md "Saved views
  are pills"). The default view's `sort` is its plain address's too:
  pressing it writes no `?sort=`, and the rows keep that order. A view the plan says
  shows a count gets `count` from the app's own query, passed to
  `DataTable`'s `views` (cell-patterns.md "A view can carry a count").
- `src/api/gateway/widgets.ts`, `src/mocks/data.ts`, `src/mocks/handlers.ts`
  are demo-domain content — write the entity's own versions rather than
  adapting these by find-and-replace.
- The composites (`DataTable`, `EntityForm`, `EntityView`, `Markdown`,
  `ErrorState`, `AppShell`): never copied into `src/` to change one
  (AGENTS.md "Hard Rules" and "Changing the Foundation").

## After a commit, in the backend

A router reads who's signed in from the `User` that `get_current_user`
loaded in the request's own database session. `session.commit()` expires
every object in that session (`expire_on_commit`, on by default), the user
included, and reading an expired attribute is a lazy load, which under
asyncio is a `MissingGreenlet` and a 500.

- **After a commit, read by a `user_id` saved before it, never by the
  `User`.** Take `user_id = user.id` at the top of the handler and use that
  from then on; or `await session.refresh(user)` first, as `_start_session`
  in `foundation_backend/routers/auth.py` does to return it.
- **Test signed in for real.** The backend's `client` fixture
  (`tests/conftest.py`) holds a `sessions` row and sends its cookie,
  so the real `get_current_user` runs (`session_cookie` from
  `foundation_backend.testing.signed_in`). Never stand
  a `User(...)` in for `get_current_user` in an override: a detached user
  never expires, so the test passes and the route fails live.

## Saves that don't overwrite

A record edited in more than one place (a laptop tab, a phone, an AI chat
through MCP) needs a version, or the last save wins. The fix is optimistic concurrency, the same for every entity:

- **The record carries its version: `updatedAt`** (`updated_at`, a
  `timestamptz` every write sets with `foundation_backend.versions.touch()`,
  never null, commented in its migration). It's compared for
  equality, never ordered, so clocks don't matter.
- **An update may send the version it was built on: `baseUpdatedAt`**, an
  optional field of `<Entity>Update` that isn't a column. The router locks
  the row, calls `check_version(record.updated_at, base)` before changing
  anything, and sets `updated_at = touch()`. A version that's no longer the
  record's is a **409** (`ConflictError`, `VersionConflict`): nothing is
  written. No version sent: no check, so older clients and scripts keep
  working. `responses=VERSIONED_UPDATE_RESPONSES` documents it, and the
  PATCH in `openapi.yaml` lists `"409": ConflictError`.
- **The client sends it with every single-field save:** `useRecordUpdate`'s
  `withVersion: (update, record) => ({ ...update, baseUpdatedAt:
  record.updatedAt })`. The record it gets is the latest the server
  returned (a burst of saves chains through each answer's version), so a
  save never conflicts with the tab's own. The gateway needs no change:
  `toAppError` makes the 409 an `AppError` of kind `conflict`, and
  `useRecordUpdate` refetches the record.
- **Another field's change stops no edit in place.** The version is the
  whole record's, so a record renamed on a phone refuses the next save of
  its notes here. `useEditField` (`optimistic: false`) then compares the
  field it sends in the record it was built on and in the refetched one:
  the same, and it saves again on the newer version by itself, three times
  at most, each judged on a new read; changed, and the field asks, below.
  It compares by name, so a field the record doesn't return under the name
  it's sent by always asks.
- **What the person sees.** A quick action's toast gives the 409's reason,
  and the refetch shows what the other writer saved. A field edited in
  place asks: "This changed elsewhere", with **Keep Mine** and **Show
  Saved**, and nothing saves until a pick. Long text's Keep Mine keeps
  both, block by block (`rebaseMarkdown`); when both changed the same
  paragraph it says so, and only a second Keep Mine replaces theirs. Any
  other field's Keep Mine saves what's typed over theirs. An `editInPlace`
  takes its own `rebase`, or `rebase: false`.
- **An edit form, where the plan has one, sends it too: `useFormVersion`**, with the same
  `withVersion`. `useFormVersion({ record: query.data, withVersion,
  refetch: query.refetch })` keeps the record the form opened with: the
  form's `values` come from `version.record`, so a refetch in the
  background never resets what's typed, and the save sends
  `version.send(update)`, that record's version. In the save's `onError`,
  `if (version.refused(error)) return` first: a 409 is the hook's (it
  fetches the newer version), anything else the form's as before. Pass
  `conflict={version.conflict}` to `EntityForm` (or `FormDialog`, for an
  edit in a dialog): the bar shows a warning Notice, "Changed elsewhere",
  saying nothing was saved and what's typed is still there, with **Keep
  Mine** (saves the form as it is over theirs, built on the newer
  version) and **Show Saved** (the form takes their record; the Notice
  says the typing goes). Never Try Again: the same save would be refused
  again. A form that stays open after a save (a dialog) calls
  `version.saved(record)` in `onSuccess`, so its next save builds on it.
  Keep Mine sends the whole form, so a field they changed and the form
  didn't goes back to the form's value.
- **An app's own dialog** that saves a record with a version (one
  `FormDialog` doesn't hold) uses the same Notice, never its own copy:
  `<FormConflictNotice show={conflict !== null} pending={saving}
  onShowSaved={…} onKeepMine={…} />`, rendered every time (`show` says
  when it has something to say), so its own status region is already
  there and the refusal is read out when it appears.
- **A chat** gets the same check through the entity's `McpEntity.update`:
  the `update` tool tells it to send the `updatedAt` it read as
  `baseUpdatedAt`, and a 409 comes back as a refusal that says to fetch
  the record again. `edit_text` sends the version it read itself, so an
  edit over a save made meanwhile is the same refusal.
- **Copy:** `backend/app/routers/widgets.py` (`update_widget`),
  migration `0017_widget_updated_at.py`, `WidgetOut.updated_at` and
  `WidgetUpdate.base_updated_at` in `backend/app/schemas.py`, the PATCH mock in
  `src/mocks/handlers.ts`, `withVersion` in `use-widgets.ts`, and the
  "two writers" specs in `e2e/widget-edit-in-place.spec.ts`. Widget has no
  edit form: an edit form's `useFormVersion` follows the bullet above,
  and the package's `e2e/form-conflict.spec.ts` shows its Notice.

## A list of summaries

An entity with a long text (a note's, a guide's) doesn't send it in every
list row: a page of 25 would carry 25 whole texts to show 25 names. Its
list answers a **summary**, a schema of its own holding what a list shows,
and the record is what get, create, update and restore answer. Only for a
long text: an entity whose fields are short lists its records, as Widget
does.

- **The contract:** `<Entity>Summary` in `openapi.yaml`, with `id`, the
  fields the list, its phone row and its row actions show, the version
  (`updatedAt`) when the entity has one, and anything only a list has (the
  line a search matched: cell-patterns.md "The line that matched"). The
  list response's `items` are these. A field both have is the same type
  and value in both. The long text isn't in it, not even cut.
- **The backend:** the list route's `response_model` is the page of
  summaries. The query is as it was (`crud.page` gives the records), and
  the router builds each row's summary from its record. A chat's list
  (`McpEntity`) that needs whole records builds its own page from the same
  query.
- **The gateway:** the summary is `entityGateway`'s fifth type, and only
  `list` changes:

  ```ts
  type NoteSummary = components["schemas"]["NoteSummary"];
  const notes = entityGateway<Note, NoteCreate, NoteUpdate, true, NoteSummary>({ path: "/notes", softDelete: true });
  ```

- **The hooks:** `entityQueries` takes `summaryRows: true`, which `tsc`
  asks for when `list` and `get` differ. `useList` is typed by the row.
  `name` and `withVersion` may be given a row, so they read only what both
  have:

  ```ts
  const withVersion = (update: NoteUpdate, note: Pick<Note, 'updatedAt'>) => ({ ...update, baseUpdatedAt: note.updatedAt })
  const notes = entityQueries({
    key: 'notes',
    gateway: { list: listNotes, get: getNote, update: updateNote },
    summaryRows: true,
    name: (note) => note.title,
    withVersion,
  })
  ```

  A hook written by hand on `useRecordUpdate` passes `summaryRows: true`
  to it.
- **What a save does then.** One from a row (a rename, a switch) sends the
  row's version, as from any list. In every list page the row takes the
  fields it has from the saved record and keeps its others (a matching
  line) until the lists refetch, a moment later. A row is never taken for
  the record: it isn't put in the record's query, and a change given as a
  function (`(note) => ({ … })`), which is built from the record, is
  refused where only a row is loaded. From a row, send the fields.
- **A row action that needs the long text** (Print, Copy) loads the record
  first, by its detail query.
- **The mocks and tests:** the mock list returns summaries (the
  conformance test then refuses a row with the text in it), and a gateway
  test says a list row has no long text.

## Log the entity's writes

Every write is a row in `audit_log` (`foundation_backend.audit`): who, when,
which chat if one, and the fields before and after as the API names them.
A null `client_id` means the write was made in the app itself. Each route
adds its row to its own session before its commit, so the row is saved
with the write or not at all, and a refused write (a 409, a 422) has none.

- **Each write route asks for the log:** `audit: Audit = Depends(get_audit)`,
  its last parameter. A record as the API shows it is
  `snapshot(<Entity>Out, record)`.
- **An app that keeps a session of its own** (synchronous code it carries,
  on its own engine) builds the log over that session's dependency, once:
  `get_engine_audit = audit_dependency(get_engine_session)`. Its routes ask
  for that in `get_audit`'s place, and add the row before that session's
  commit ("The write log over an app's own session" in
  `ui-foundation-backend`'s README).
- **Update:** `before = snapshot(...)` straight after the row is loaded,
  before anything changes; then the route's changes; then
  `await session.flush()`, `await session.refresh(record)`,
  `audit.updated("<entity>", record_id, before, snapshot(...))`, then the
  commit. Only the keys that changed are stored, never `updatedAt`
  (`ignore=` names more bookkeeping keys); nothing changed adds no row.
- **Create:** add the row, flush and refresh it (for its id and its values
  as stored), `audit.created(...)`, commit.
- **Delete and restore:** `audit.deleted(...)` with the record as it was,
  `audit.restored(...)` with it as it is, before the commit. Both hold the
  whole record.
- **A change to another record** (a removed option taken off records that
  had it) is that record's own `audit.updated`, with only the keys that
  matter: `audit.updated("<other>", other_id, {"genre": old}, {"genre": new})`.
  A bulk `UPDATE` or `DELETE` reads which records it touches first.
- **`mcp_entities.py`** calls a route's function directly, so it passes
  `Audit(session, user)` as the `audit` argument. The chat tools then keep
  a chat's write to one row per record, with the chat's id.
- **The check:** `tests/test_write_log.py` asserts
  `unlogged_write_routes(app)` (`foundation_backend.testing.audit`) equals
  the write routes left out on purpose, each with its reason. A new write
  route fails it until it logs or is named there. Each logged route's
  test checks its row: the action, a null `client_id`, and `after` equal
  to the response for the changed keys.
- **Reading it back** is `read_history(session, "<entity>", record_id)`, a
  function, not a route: who may see a record's history is the app's rule.
  A screen draws it with `ChangeHistory` (above, "The record view"); a
  chat reads it with the `history` tool once the entity's `McpEntity`
  sets `history` (below, "What a chat is told about an entity").
- **Copy:** `backend/app/routers/widgets.py` (every write),
  `backend/app/mcp_entities.py`, `backend/tests/test_write_log.py`.

## Deleting

The plan's "Deleting" line says which of three. The Widget reference is the
soft one; copy it.

- **Retired by a status:** no delete endpoint, screen or action. The
  status field and its filter do the job.
- **Soft-deleted:**
  - *Model and migration:* a nullable `deleted_at timestamptz`, commented
    in the migration (null means live; set by DELETE, cleared by restore).
    It is never on the wire. `backend/app/models.py`,
    `backend/migrations/versions/0012_widget_soft_delete.py`.
  - *Router:* `DELETE /<entities>/{id}` sets `deleted_at`; `POST
    /<entities>/{id}/restore` clears it and returns the record (404 unless
    it is deleted); the list leaves deleted records out unless asked
    (`deleted=true` lists only them); get and update of a deleted record
    are a 404. `backend/app/routers/widgets.py`, with
    `foundation_backend.crud`: `get_or_404` finds the record (its
    `deleted=True` for restore), then `soft_delete(record, audit=audit,
    table="widgets", out=WidgetOut)` logs the whole record and sets
    `deleted_at`, and `restore(session, record, audit=..., table=...,
    out=...)` clears it and logs it. The route commits. An entity with
    a unique name passes `unique=[UniqueRule("name", Owned(user))]` to
    `restore`, which refuses with a 409 when a live record has taken the
    name since; that restore route lists `CONFLICT` in its `responses=`
    and its 409 in `openapi.yaml`. A cascade to children (and bringing
    them back on restore) stays in the router around the call.
  - *Contract, gateway, mocks:* `restore<Entity>` in `openapi.yaml`, the
    gateway's `restore<Entity>`, a `useRestore<Entity>Mutation`, and mocks
    that move the record aside (`deletedWidgets` in `src/mocks/data.ts`).
  - *Screens:* `DeleteAction kind="soft"` with `restore`
    (`delete-widget-action.tsx`; "Toasts and feedback"). The list has
    **Show Deleted** in its header's ⋯ (useTableUrlState's `deletedFilter:
    'deleted'`, sent as `deleted=true`), where the confirm's "Restore
    brings it back" happens: DataTable's `deleted` with `onRestore` makes
    each row's one action Restore ("Restored <name>"), rows don't open and
    the views step aside; the columns show the name as plain text and
    nothing to edit in place (`widgets-table.tsx`, `widgets-columns.tsx`'s
    `deleted`).
  - *MCP:* give the entity's `McpEntity` `delete` and `restore` (and add
    `deleted` to its filters). Chats then get `delete(url)`, marked
    destructive so the chat asks before each call, and `restore(url)`.
    Both are logged with the whole record.
- **Hard-deleted:** `DELETE` removes the row. The contract has no
  restore path, so the gateway has no `restore` (step 5) and the hooks
  no `useRestore` (step 6). The screens use
  `DeleteAction kind="hard"` ("Toasts and feedback"), with no `restore`. Give the entity no `delete`
  in `mcp_entities.py`: a chat that read planted instructions would
  destroy data that only a backup returns. The router keeps the one
  `await session.delete(record)` after `get_or_404`.

## Names that must be unique

When the plan says a name (or a code, an email) is unique, it is unique
among live records in the record's scope, compared trimmed and ignoring
case: "Garden" and " garden" clash, and a deleted record's name is free.

- *Router:* before the create's and the update's write,
  `await check_unique(session, Project, "name", payload.name,
  field="name", scope=Owned(user), exclude_id=...)` (`exclude_id` is
  the record being updated; on update, only when the name was sent). A
  clash is a 422 on the field (`value_error.unique`, default message
  "Already in use", or `msg=`), so the form shows it under the input.
  A shared table passes `scope=Shared()`. The restore route passes the
  same rule to `restore` ([Deleting](#deleting)).
- *Migration:* the partial unique index that matches it, so two creates
  at once can't both pass the check:
  `op.create_index("ix_projects_owner_name", "projects", ["owner_id",
  sa.text("lower(trim(name))")], unique=True,
  postgresql_where=sa.text("deleted_at IS NULL"),
  sqlite_where=sa.text("deleted_at IS NULL"))`, commented like any other
  index. A create that races past the check meets the index and is a
  500 that `report_error` sees.
- *Contract and mocks:* the 422 is already in the create's and update's
  `responses`; the mocks refuse the clash the same way, so the form's
  error shows in the harness.
- *Tests:* a clash on create, on update, with a different case and
  spaces, another user's same name allowed, the record keeping its own
  name on update, a deleted record's name reused, and the restore's 409.

## Fields only a script writes

Some fields the API takes on create and update are for a script, not for
the people or chats using the app: an importer that runs again and again
stores each record's id in the source it came from, so a re-run finds the
record even after it's renamed. A chat that changed or cleared it would break the matching.

- *MCP:* list the field's wire name in the entity's `McpEntity`
  `script_only` (`script_only=("sourceId",)`). Chats still read it
  (`fetch` shows it), but `create` and `update` refuse a call that names
  it, by its wire name or its snake_case one, before the entity's own
  function runs: `Nothing was saved.` and `- sourceId: set by a script,
  not through MCP`, with no audit row. It's left out of the two tools'
  descriptions, so a chat isn't invited to send it. The backend refuses
  to start if a name isn't a field of the create or update schema, or if
  create requires it (a chat could then never create one).
- *Screens:* the form leaves the field out, for the same reason.
- Don't use it for a field the server works out itself (`computed`) or
  one that's never on the request: those aren't in the create or update
  schema to begin with.

## Searching one part of the app

An app built of parts (modules, areas) gives each entity's `McpEntity` a
`group`, the part's name in lowercase words joined by -
(`group="health"`). `search` then takes an optional `group` and looks only
in that group's entities, so a chat that searches "band" for a health
question isn't handed purchases and comics too. The tool's description
lists each group's entities, and `group` is offered only when some entity
has one; an unknown group is a refusal naming the ones there are. An
entity with no group is searched only when no group is given.


## Walls between modules

An app of walled modules keeps each in a folder of its own under one
folder (`src/modules/<module>/`), and an entity's screens go in its
module's. `eslint.config.js` holds the walls (off unless set):

```js
...uiFoundation({
  moduleWalls: {
    dir: 'src/modules',
    entries: ['module.tsx'],
    importers: ['src/app-modules.ts'],
  },
})
```

- **`dir`:** a file in one module never imports from another. What two
  modules need goes in a shared folder outside `dir`.
- **`entries`** (optional): a file outside `dir` imports a module only
  through these files, written from the module's own folder. An
  `index.ts` entry is also the folder itself. Left out, any file.
- **`importers`** (optional): the only files outside `dir` that may
  import from a module, such as the registry that lists them. Every other
  one imports nothing from a module. Left out, any file may.

It covers `@/` and relative paths, dynamic imports and re-exports, in
`src/` only: a test in `tests/` or `e2e/` may import what it tests. A
comment that switches the rule off fails `check-lint-disables`.

## Moving an entity's pages

A chat reaches a record by its page's address (`McpEntity.path`, `/<name>`
when empty), so a link pasted into a note or a to-do is an address a chat
will be handed later. When an entity's pages move (from `/shelves` to
`/library/shelves`, say), set the new `path` and list the old one in
`aliases`:

```python
McpEntity(name="shelves", ..., path="/library/shelves", aliases=("/shelves",))
```

An address under an alias (`/shelves/3`, or the full link) still reaches
the record in every tool that takes one (`fetch`, `update`, `edit_text`,
`delete`, `restore`), but no answer or tool description ever gives it:
addresses handed back are always under `path`, so a chat copies the new
one from then on. Keep the alias for as long as old links may be pasted.
The backend refuses to start on an alias that is any entity's path (its
own included) or another alias, or that is under `/api`. An entity that
never moved leaves `aliases` empty.

## Records under another record

A record the app shows under its parent (a task's pages at
`/tasks/<task>/pages/<id>`, say) is linked there in the parent's notes, so
that's the address a chat is handed. List the app's form in
`nested_paths`, with the parent's id as `{field}`: a field of `out` by
its wire name, holding that id as a whole number:

```python
McpEntity(
    name="task-pages",
    ...,
    path="/tasks/pages",
    nested_paths=("/tasks/{taskId}/pages",),
    address_nested=True,  # optional: answers give /tasks/<task>/pages/<id>
)
```

- **The address opens the record by its own id**, in every tool that takes
  one but `restore` (`fetch`, `update`, `edit_text`, `delete`), as a path
  (`/tasks/80/pages/5`) or a full link, with a query or a trailing `/`.
  `path` (`/tasks/pages/5`) and the API's form still reach it.
- **The parent is checked against the record:** `/tasks/81/pages/5` for a
  page whose `taskId` is 80 is refused ("No page at /tasks/81/pages/5:
  page 5 isn't under task 81."), with nothing of the record and nothing
  written. A segment that isn't a number is no record address.
- **`restore` takes `path`'s address only.** A deleted record can't be
  read, so its parent can't be checked; `delete`'s answer names that
  address when it differs.
- **`address_nested`** (optional) makes answers give the first nested
  path, filled from the record: `fetch`, `list`, `search` and every
  write's answer. A record whose field is null, and a relation's link to
  one (where only its id is known), are given under `path`. Left off,
  answers use `path`, as before. The tools' descriptions and the server's
  instructions name the nested form either way.

The backend refuses to start on a nested path that isn't lowercase
segments and `{field}`s, starts with a `{field}`, names none (an old page
path is an alias), is under `/api`, or names a field of `out` that isn't
a whole number (or is `id`). Also on one that can be the same address as
any entity's `path`, alias or other nested path (`/tasks/{taskId}/pages`
and a path `/tasks/80/pages`, say), and on `address_nested` with no nested
path.


## What a chat is told about an entity

Five more things an app sets for AI chats, each in
`backend/app/mcp_entities.py`:

- **`description`** on the `McpEntity`: what the entity is, in a sentence
  (`description="A purchase: what was bought, where and for how much"`).
  It's shown beside the entity's name in the `search`, `list` and
  `create` tools, so a chat picks the right one.
- **`text_edits`**: the wire names of its long-text fields (notes, a body)
  that a chat changes in part with the `edit_text` tool
  (`text_edits=("notes",)`): `old` and `new` replace one passage, which
  must be found exactly once (missing, or found twice, is a refusal that
  says so and saves nothing), or `append` adds text on a new line at the
  end. It saves and logs as `update` does, so a long note isn't sent back
  whole to change a line. A table's widths comment (design-language.md
  "Written text (notes)") is hidden from every read answer and kept
  in what's stored, so an edit never drops it; `search` leaves
  out a record whose only match is inside it. Each must be a text field of `update_schema`
  and not `script_only`; the backend refuses to start otherwise.
  `register_entities(ENTITIES, long_text_min_length=5000)` (opt-in) also
  refuses to start on a long text left out: a top-level plain string
  field of `update_schema` (no enum, format or pattern) allowed 5,000
  characters or more, or with no `max_length`, that isn't `script_only`;
  and on a `text_edits` field shorter than that.
- **`history`**: the app's check of who may read a record's history,
  `async def check(session, user, record_id) -> None`, which raises an
  `HTTPException` (404 for a record that was never there, a deleted one
  readable or not as the app's rule says). Set on an entity, it adds the
  read-only `history` tool: `entity` and `id`, `limit` (default 20, at
  most 50) and `beforeId` for older changes. Its answer is one change a
  line, newest first: the time in UTC, the person ("someone" once the
  account is gone), "via <chat>" ("via an AI chat" once the chat is
  gone), and each changed key's value before and after as JSON; a
  create, delete or restore names the entity's `summary` keys only. The
  instructions then say to call it to answer who changed a record.
  Copy: `_widget_history` in the template's `mcp_entities.py`.
- **The server's instructions** a chat gets when it connects:
  `register_entities(ENTITIES, instructions="…")` (or
  `register_instructions("…")`) adds the app's own words after the
  built-in ones; `register_instructions("…", replace=True)` sends only
  the app's. The built-in ones are written from the entities: which can
  be deleted (soft only, with restore; "Nothing can be deleted" only when
  none can), which texts `edit_text` changes, and `history` when an
  entity has one.
- **An answer note**, `register_answer_note(note)`: a function given the
  caller, the tool's name, its arguments and the entities whose records
  the answer shows, which returns text appended to the answer after a
  blank line, or `None`. Plain or async. It runs after every answer (not
  a refusal); one that raises is reported and left out, and the answer
  stands.

```python
def note(caller, tool, arguments, entities):
    if any(e.group == "health" for e in entities):
        return "Health records are the person's own notes, not medical advice."
    return None

register_entities(ENTITIES, instructions="Amounts are in the account's currency.")
register_answer_note(note)
```

## Records that live in another app

An entity's functions in `backend/app/mcp_entities.py` may read from
another app's API instead of this app's tables. Two things to do:

- **Raise `ToolError`** (from `foundation_backend.mcp_tools`) when that app
  can't be reached, with words a chat can pass on
  (`raise ToolError("The music app didn't answer.")`). Never return an
  empty list. `search` then answers from the other entities and names this
  one with those words; a record that points at one of its records still
  opens, with "(couldn't be read)" beside the address. Only `ToolError`
  does this: any other exception fails the tool and is reported.
- **Give `titles`,** so that `fetch` asks once for all the ids in a
  relation instead of calling `get` for each:

```python
async def song_titles(session, user, ids):
    songs = await music.songs(ids=ids)  # one request
    return {song.id: song.title for song in songs}

McpEntity(name="songs", ..., titles=song_titles)
```

  Each id comes once. Leave out an id with no record the user may read: it
  shows as "(missing)". An entity without `titles` is read with `get`, one
  id at a time, which is right for this app's own tables.

`search` asks its entities one after another, so give each request a short
time limit.

## Behind a sign-in proxy

An app put behind an identity-aware proxy that has its own sign-in
(Cloudflare Access is the usual one; an OAuth proxy or a VPN gateway's
portal works the same way) can outlive that sign-in: the page stays open,
the proxy's session lapses, and the next request gets the proxy's answer
instead of the app's. The foundation handles it, with nothing for
the app to write:

- **The request asks for JSON as a script.** `safeFetch` sends
  `Accept: application/json` and `X-Requested-With: XMLHttpRequest`
  (unless the gateway module set its own) and doesn't follow redirects
  (`redirect: "manual"`, unless the module passes `"follow"`), so a proxy
  that can answers a script with a 401, and one that can't answers with a
  redirect the browser doesn't chase to another origin.
- **The proxy's answer becomes one `AppError`, kind `proxy_auth`.**
  `safeFetch` throws it, before your gateway module sees the response,
  for: a page (`text/html`) on a 2xx, 401 or 403; a 401 or 403 whose body
  isn't JSON; a redirect not followed (an opaque redirect); and a redirect
  followed to another origin. A step 5 gateway module needs no change.
  The app's own answers are untouched: a JSON 401 is still `auth` (the
  app's session, asked for again over the page: design-language.md "When
  the sign-in ends"), and a 404, 422, 429 or 5xx, JSON or not, is what
  `toAppError` always made it.
- **The screens say "Sign In Again".** `ErrorState` (every `DataTable`,
  `EntityView`, `WidgetCard`, `Board`, the shell's own session check) and
  `ModuleCard` show "Sign-in expired" with a **Sign In Again** button in
  place of any retry. It reloads the whole page, so the proxy's sign-in
  runs and brings the person back. A screen with its own error UI checks
  `error.kind === 'proxy_auth'` and offers the same reload.
- **Your contract tests don't change.** `openapi.yaml` and the step 3
  gateway tests describe the app's own responses, never the proxy's; the
  proxy isn't part of the contract. `proxyAuthError()` (from
  `@tristan2828/ui-foundation/gateway`) is the error itself, for a mock or
  a test of a screen's state.
