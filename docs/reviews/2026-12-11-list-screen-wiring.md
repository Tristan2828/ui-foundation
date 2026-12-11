# A List Screen's Wiring: Review and Build Plan

**Status:** a review and a plan, not a build (Opus · high), package
6.30.0. Carries out `DEFERRED.md`'s row "A list screen is about 200 lines
of the same wiring" (the DataTable review,
[`2026-12-09-data-table-improvements.md`](2026-12-09-data-table-improvements.md)
Q1), now that its three parts (empty states #597, Show Deleted #599, the
way back to the list #600) have shipped. Sources:

- the package's `use-table-url-state.ts`, `table-url-changes.ts`,
  `use-list-return-path.ts`, `data-table.tsx` (`empty`, `deleted`, the
  pagination, sort, views and grouping props), `filter-bar.tsx` and
  `list-header.tsx`;
- the template's `widgets-table.tsx`, the one list already on the 6.x
  props;
- homebase's 55 list files that call `useTableUrlState` (14,040 lines),
  read-only, with their module helpers (`health/shared/list-tools.ts`,
  `health/shared/list-paths.ts`, `media/shared/list-tools.ts`,
  `house/shared/restore-column.tsx`). Counts and patterns only.

## Summary

Two findings change the picture the DataTable review drew.

1. **Homebase is on package 4.130.2.** None of the list parts built for
   it since (`search`, `choices`, `deletedFilter`, `filtered`,
   `clearFilters`, `deleted`, DataTable's `empty` and `deleted`,
   `useListReturnPath`, rows keyed by `id`) is in use there. Upgrading and
   moving onto them would take about **830 lines** off its 55 list files
   with no new package code, and retire four module helpers (231 lines).
2. **The repeated wiring is about 45 lines a file, not 200.** Of the
   14,040 lines, about 2,500 are wiring every list repeats. The rest is
   each screen's own: columns, filter controls, groupings, phone rows,
   words, and the reference lists its filters pick from. A hook can take
   the wiring, not the screen.

Of the 2,500, the already-shipped parts cover a third. The rest is four
blocks no package part takes yet:

- the `QuerySpec` in a `useMemo`, with the sort mapped by hand and a
  dependency array (873 lines, 54 files);
- 13 to 18 DataTable props passed straight from the hook (852 lines,
  55 files);
- the FilterBar's chips, built by hand from each filter's value and label
  (450 lines, 41 files), and `onClear`/`onClearAll` (70 lines);
- the destructuring of the hook's return (189 lines).

The plan below grows `useTableUrlState` by three options and three
returns, all optional, so a list file passes its filters' meaning once and
spreads the results into DataTable and FilterBar. Estimated with the
upgrade: **about 2,500 lines off homebase's lists (18%), 45 a file**,
plus every stable-array trick and dependency array in them. The
developer took both questions' recommendations (Q1, Q2), so the plan is
ready to build.

## What Repeats and What Varies

Measured line by line over the 55 files (a script counting each block's
lines; estimates within about 20%).

| Block | Files | Lines | Same everywhere? |
|---|---|---|---|
| `useTableUrlState(...)` and its destructuring | 55 | 189 | The call, yes. 6 files destructure 16–18 names over 18 lines. |
| `useDebouncedValue(search, 300)` | 52 | 53 | Yes. `search` option (shipped). |
| `QuerySpec` in `useMemo`: page, pageSize, sort mapping, deps | 54 | 873 | The frame, yes (about 9 lines). The `filters` body varies. |
| Sort fallback `urlSorting.length > 0 ? urlSorting : DEFAULT_SORTING` | 27 | ~54 | Yes; `enableSortingRemoval={false}` with it in 24. |
| Value checks: `pick()`, `useChoices()`, `useAllowed()`, joined keys | 33 | 108 | Yes for a fixed list (`choices`, shipped). Ids from another query vary. |
| DataTable's pagination, sort, views, grouping props | 55 | 852 | Yes: each is the hook's value or setter, unchanged. |
| DataTable's `data`, `total`, `isLoading`, `error`, `onRetry` | 55 | ~275 | Yes, from one query (left out: see below). |
| FilterBar `search={{ ... }}` | 51 | 57 | Yes. `search` option (shipped). |
| Chips: `primaryActive`, `active`, `ActiveFilter[]` blocks | 41 | 450 | The shape, yes: "Label: value" or "Label: a, b", remove sets '' or []. Labels vary. |
| `onClear` / `onClearAll` | 41 | 70 | Yes: the secondary filters off, then every chip's filter off. |
| Empty states: `emptyTitle`/`emptyDescription`/`emptyAction` ternary | 55 | 723 | Titles and Clear Filters, yes (`empty`, shipped). The "nothing yet" sentence varies: all 55 have one. |
| `filtered` by hand | 41 | 54 | Yes, but 10 leave the default view out (see Q1). |
| Show Deleted: `deletedView`, Restore action, `opens`/`views` ternaries | 20 | 218 | Yes (`deletedFilter`, DataTable `deleted`, shipped). |
| `rememberXList` in a `useEffect` | 13 | 26 | Yes (`useListReturnPath`, shipped). |
| `getRowId={(x) => String(x.id)}` | 55 | 55 | Yes (the default now). |

What varies, and stays in each file:

- **Columns, groupings and the phone row.** The bulk of every file. Most
  homebase lists already build columns in a `*-columns.tsx` beside them.
- **The filter controls.** `FilterSelect`, `MultiChoice` (with or without
  a search of its own), `FilterDate` ranges. Their kind, width and
  placement (primary or behind Filters) are the screen's design.
- **How the URL's filters become the API's.** `Number()` for ids, `'true'`
  to a boolean, a sentinel such as an "any" status the default view can't
  write as '', a room turned into a list of task ids. A function stays;
  its dependency array goes.
- **Reference lists** the filters and chips read: rooms, categories and
  other records, each from its own query.
- **The words:** title, noun, search placeholder, the "nothing yet"
  sentence, New's label.
- **Storage keys and page sizes:** each module's `listState()` helper
  (27 files) already does this well, and stays as the app's.
- **Exceptions** a hook must not get in the way of: a list whose sort
  follows its view (tasks), three lists that aren't paged from the server
  (allocation, tax years, the news feed), and lists with no FilterBar.

## The Hook

Grow `useTableUrlState`, the hook every list already calls, rather than
add a second one around it (Q2, decided). Everything is optional,
so no list changes until it opts in.

### New Options

```ts
useTableUrlState(FILTERS, MULTI_FILTERS, VIEWS, {
  ...listViewState('items', 'owned'),           // the app's helper, unchanged
  search: { filter: 'search', placeholder: 'Search names, brands and models', label: 'Search items' },
  choices: { status: [...ITEM_STATUSES, STATUS_ANY], category: ITEM_CATEGORIES },
  deletedFilter: 'deleted',

  // NEW: the sort while none is picked.
  defaultSort: [{ id: 'name', desc: false }],

  // NEW: the API's filters from the URL's. Runs every render; the spec
  // keeps its identity while its value is the same, so no dependency array.
  query: ({ filters, multiFilters, searchTerm, deletedShown }) => ({
    search: searchTerm || undefined,
    status: filters.status && filters.status !== STATUS_ANY ? [filters.status] : undefined,
    category: filters.category ? [filters.category] : undefined,
    areaId: /^\d+$/.test(filters.area) ? Number(filters.area) : undefined,
    deleted: deletedShown || undefined,
  }),

  // NEW: each filter's chip. Primary unless `secondary`.
  chips: {
    status: { label: 'Status', of: STATUS_OPTIONS, clearTo: STATUS_ANY },
    category: { label: 'Category', of: CATEGORY_OPTIONS },
    area: { label: 'Room', of: (id) => roomNames.get(Number(id)) ?? 'Room', secondary: true },
  },
})
```

- **`defaultSort?: SortingState`.** `sorting` is it while the URL names
  none (a view's own `sort` still wins at that view). Unsorting goes back
  to it, and `table.enableSortingRemoval` is `false`.
- **`query?: (state) => Record<string, unknown>`.** `state` is
  `{ filters, multiFilters, searchTerm, deletedShown, activeView }`, as the
  hook returns them. Its result is `QuerySpec.filters`.
- **`chips?: Partial<Record<F | M, FilterChip>>`**, with
  `FilterChip = { label: string; of?: readonly { value: string; label: string }[] | ((value: string) => string); secondary?: boolean; clearTo?: string }`.
  A single filter that's on is "Label: Value"; a multi filter is
  "Label: A, B" (the helpers `multiChip` and `choiceChip` in two homebase
  modules). Its ✕ sets the filter to `clearTo` ('' unless set) or `[]`.
  `of` left out shows the raw value. A filter with no entry gets no chip,
  so search and the deleted switch never have one.

### New Returns

- **`query: QuerySpec`**: `{ page, pageSize, sort, filters }`, the sort
  mapped from `sorting` (`{ field: id, dir }`), `filters` from the `query`
  option (none without it). The same object while its JSON is the same,
  so a gateway query keyed on it doesn't refetch and no list needs a
  joined key or `useAllowed` to keep an array stable.
- **`table`**: DataTable's `page`, `pageSize`, `pageSizes`,
  `onPageChange`, `onPageSizeChange`, `sorting`, `onSortingChange`,
  `enableSortingRemoval` (with `defaultSort`), `views` (when given),
  `activeView`, `onViewChange`, `grouping`, `onGroupingChange`. Spread:
  `<DataTable {...list.table} ... />`.
- **`filterBar`**: FilterBar's `search`, `primaryActive`, `active`,
  `onClear` (every secondary chip's filter off, in one update) and
  `onClearAll` (every chip's filter off). Spread:
  `<FilterBar {...list.filterBar} primary={...} secondary={...} />`.

Existing returns stay as they are; `empty` gets one addition:

- **`empty: { filtered, onClearFilters }`**, the pair DataTable's `empty`
  takes, so a list writes `empty={{ ...list.empty, noun: 'items', newAction }}`.
  `filtered` and `clearFilters` stay too.

And DataTable's `empty` gets one optional field (the evidence is that all
55 homebase lists have a sentence under "No X yet", and `empty` has no
place for it):

- **`DataTableEmpty.description?: string`**: the line under "No <noun>
  yet", in that state only. `emptyDescription` still wins in every state.

ListHeader needs nothing new: its count comes from the table, and its
`deleted` already takes the hook's `deleted` with a noun.

### A List After

The items list (`house/items/items-table.tsx`, 219 lines) with the options
above:

```tsx
const list = useTableUrlState(FILTERS, [], VIEWS, { /* the options above */ })
const items = useItemsQuery(list.query)
const restore = useRestoreItemMutation()

<DataTable
  {...list.table}
  pageHeader={<ListHeader title="Items" secondaryAction={FIXTURES} newAction={{ label: 'New Item', to: NEW }}
    deleted={list.deleted && { ...list.deleted, noun: 'items' }} />}
  look="framed"
  opens={{ kind: 'page', to: (item) => `/house/items/${item.id}` }}
  columns={columns}
  deleted={list.deleted && { ...list.deleted, onRestore: (item) => restore.mutateAsync(item.id) }}
  data={items.data?.items ?? []} total={items.data?.total ?? 0}
  isLoading={items.isLoading} error={items.error} onRetry={() => items.refetch()}
  empty={{ ...list.empty, noun: 'items', description: 'Add the furniture, appliances and electronics in the house, or what you want next.', newAction: <NewItemButton /> }}
  toolbar={<FilterBar {...list.filterBar} primary={<StatusAndCategory />} secondary={<RoomSelect />} />}
  columnsMenu={columnsMenu('items')} groupings={groupings} pinFirstColumn phoneRow={PHONE_ROW}
/>
```

The hand-built filter state (status, category, area, deletedView,
debouncedSearch, sortField, sortDesc), the 15-line query, the 9-line
chips, the 22-line empty ternary and 15 pass-through props are gone. The
file keeps its views, columns, groupings, controls, phone row and words:
about 160 lines instead of 219.

## What It Would Shrink

By module, estimated from the measured blocks. "Upgrade" is moving onto
the parts already shipped; "Hook" is the plan below on top of it.

| Module | Files | Lines now | Upgrade | Hook | After | A file, after |
|---|---|---|---|---|---|---|
| media | 17 | 4,875 | −180 | −531 | 4,164 | 245 |
| health | 16 | 4,252 | −341 | −469 | 3,442 | 215 |
| finance | 5 | 1,229 | −54 | −144 | 1,031 | 206 |
| house | 5 | 1,070 | −106 | −156 | 808 | 162 |
| news | 4 | 964 | −47 | −117 | 800 | 200 |
| tasks | 4 | 890 | −41 | −132 | 717 | 179 |
| bookmarks, reminders, routines, timer | 4 | 760 | −64 | −127 | 569 | 142 |
| **All** | **55** | **14,040** | **−833** | **−1,676** | **11,531** | **210** |

Besides the list files: `health/shared/list-paths.ts` (61 lines, 13
`rememberXList` callers), `house/shared/restore-column.tsx` (38), the
chip, pick and restore parts of the two `list-tools.ts` (about 60 of 132),
and ten copies of a local `useChoices` go. Their storage-key helpers stay.

The biggest single files shrink least in proportion (tasks, 459 lines,
about −73; the largest Health list, 444, about −74): what makes them
big is columns and filter controls, which are each screen's.

## Build Plan

**Built:** steps 1 to 5 (#730, then the PR after it), under the
CHANGELOG's Unreleased entry. Step 6 is Homebase's.

Each step is its own PR, additive, with no version bump until the last.
Every step ends with `npm run verify` passing; each new e2e spec is added
to `testMatch` in `packages/ui-foundation/playwright.harness.config.ts`
(a spec not listed there is skipped). Each new check gets a negative
control: break the thing, watch the test fail, restore it.

Logic goes in pure functions in `src/hooks/table-url-changes.ts`, tested
in `tests/table-url-changes.test.ts` (the package has no `renderHook`);
the hook's behaviour is tested through a harness fixture and a Playwright
spec, as `e2e/table-url-search.spec.ts` tests `search` and `choices`.

1. **`defaultSort` and `table`.** Add the option and the return.
   `sorting` falls back to `defaultSort` after the URL and the default
   view's `sort`; `setSorting([])` with a `defaultSort` writes no `sort`.
   Type `table.views` by the hook's `V` record, so a view's `label` and
   `inMenu` reach DataTable.
   - Unit: a pure `sortingOf(urlSort, atDefault, viewSort, defaultSort)`
     for each case (URL wins, view wins at default, `defaultSort` last,
     `none`).
   - Fixture: `app/DataTable tools` gains **OneHookList**, a plants list
     wired only through the hook's returns (copy `BoundSearchList`).
   - e2e `table-url-wiring.spec.ts`: the list opens sorted by
     `defaultSort`; a header click sorts and writes `?sort=`; a page-size
     pick writes `?size=` and returns to page 1; a view pill presses.
2. **`query` and `QuerySpec` identity.** Add the option and the `query`
   return. A pure `querySpecOf(page, pageSize, sorting, filters)` and a
   small stable-identity hook keyed on the spec's JSON.
   - Unit: the sort maps to `{ field, dir }`; no sort gives no `sort`;
     the same filters with new arrays give an equal key; `undefined`
     values drop out.
   - e2e: the fixture shows the spec it hands its query (as BoundSearch
     shows `searchTerm`); typing and picking change it once per change,
     and a re-render with the same URL doesn't (count the renders of a
     child keyed on the object).
3. **`chips` and `filterBar`.** Add the option, a pure
   `chipsOf(defs, filters, multiFilters)` returning
   `{ primary, secondary }` with each chip's id, label and the change its
   ✕ makes, and the `filterBar` return (`search`, the two chip lists,
   `onClear`, `onClearAll`, each one `changeFilters` call).
   - Unit: single and multi labels, `of` as options and as a function, a
     value `of` doesn't know (shown raw), `clearTo`, a filter with no
     entry, and `onClear` touching secondary filters only.
   - e2e: at 1366px the chip line shows "Status: Active" and
     "Room: Hall", ✕ on one removes only it, Clear All removes both in one
     URL update; at 375px (the `phone` project) the chips sit under the
     Filters button.
4. **`empty` return and `DataTableEmpty.description`.** Return
   `empty: { filtered, onClearFilters }`. Add `description` to
   `DataTableEmpty`, shown under "No <noun> yet" only.
   - e2e `list-states.spec.ts` (where `empty` is tested today), with a
     fixture beside its others in `data-table-tools.fixtures.tsx`: the
     line shows in the nothing-yet state, not the filtered or deleted
     ones, and `emptyDescription` still wins. axe in both themes covers
     it (no new token).
   - e2e `table-url-wiring.spec.ts`: OneHookList, emptied by a search,
     offers Clear Filters through `list.empty`.
   - Q1 (decided): `filtered` also reads false at
     the plain address of a list with a `defaultView`; unit-test it in the
     same PR, and say so in the CHANGELOG (behaviour, not type).
5. **The playbook and the template.** `conventions/add-an-entity.md`'s
   list step teaches the new options and the three spreads in place of
   the hand wiring; `npm run sync`. Move `template/src/routes/widgets/widgets-table.tsx`
   onto `query`, `table` and `empty` (its own toolbar stays: that is the
   DEFERRED row "The template's Widgets list still draws its own
   toolbar"), with its e2e specs unchanged and passing. Bump the minor
   version (and the backend package's to match), with a CHANGELOG entry
   listing the options and returns and a before/after.
6. **Homebase (its own repo, its own sessions).** First the upgrade from
   4.130.2 to the release, with each list moved onto `search`, `choices`,
   `deletedFilter`, `empty`, `deleted` and `useListReturnPath`; then onto
   `defaultSort`, `query`, `chips` and the spreads. One module at a time,
   house first (five lists, every pattern but multi filters), media last.
   This repo's part is the CHANGELOG and `docs/consuming.md` upgrade
   notes in step 5.

Steps 1–4 are independent enough to run in parallel worktrees, but all
four touch `use-table-url-state.ts` and the fixture file, so run them one
after another or fold them into one PR.

## Left Out

- **DataTable taking the query** (`data`, `total`, `isLoading`, `error`,
  `onRetry`: five props, about 275 lines in homebase). That is the
  DEFERRED row "Only WidgetCard takes a query". Its revisit condition
  ("an app wires the same flags from a query on another composite") is
  met by these 55 lists; it is worth queueing next to this plan, not in it.
- **Generating the filter controls** from the `chips` entries. The
  controls vary too much (select, multi with its own search, date range,
  widths, which are primary) and are the screen's design.
- **The storage keys.** Homebase's `listState()` helpers are four lines
  each and app-specific (the key's prefix); a package default would save
  little.
- **A `useListScreen` that also calls the gateway query.** The package
  can't know an app's query hooks; passing one in would couple the hook to
  TanStack Query's shape. `list.query` in, the result out, is enough.

## Questions for the Developer

### Q1. `filtered` at a List's Plain Address

With a `defaultView` whose filters fill the bar, the hook's `filtered` is
true at the list's plain address, so an empty list there says "No items
match your filters" with Clear Filters, and Clear Filters writes
`?view=none`. Ten of homebase's hand-written `filtered` leave the default
view out (`activeView !== 'owned' && ...`), so the list says "No items
yet". The template has no default view, so nothing in this repo shows the
difference.

**Recommendation:** `filtered` is false while the list is at its plain
address (the default view, untouched), matching homebase.
**Decided:** the developer took the recommendation. Built in step 4.

### Q2. One Hook, or a Second One

The plan grows `useTableUrlState` (three options, three returns), which
already returns pieces for FilterBar (`search`) and DataTable (`deleted`,
`filtered`). The other shape is a new `useListScreen` that wraps it and
returns only the bundles, leaving `useTableUrlState` as it is.

**Recommendation:** grow `useTableUrlState`. Every list already calls it,
an agent learns one hook, and it already holds the filter names and
choices the chips need.
**Decided:** the developer took the recommendation.

## How This Was Done

- **Homebase:** every file under `src/modules` that calls
  `useTableUrlState` (64), less the nine that only define views or
  helpers, so 55 list files. A script counted each block's lines (the
  destructuring, the `QuerySpec` memo, pass-through props, the search
  object, chip blocks, clears, the empty ternary, the deleted wiring,
  remembering the list, the debounce, `getRowId`, value checks, the
  `filtered` boolean). "Upgrade" and "Hook" savings are estimates from
  those counts: the empty ternary down to a 6-line `empty`, the query memo
  down by its 9-line frame, chips halved (one line a filter stays), the
  pass-through props down to one spread. Seven files were read whole
  (house items, tasks, a Health list with multi filters, the two
  `list-tools.ts`, `list-paths.ts`). Its installed package version was
  read from `node_modules`.
- **Package:** the hook, its pure helpers and the three composites' props
  were read; `e2e/table-url-search.spec.ts` and the BoundSearch fixture
  show how hook behaviour is tested today.
- **Template:** `widgets-table.tsx` read, not run.
- No harness run: the plan changes no look, and every step's fixture is
  new.
