# DataTable: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Drawn from the
package's code (`data-table.tsx`, `data-table-tools.tsx`, `table-columns.ts`,
`table-groups.ts`, `row-edit-cells.tsx`, `related-table.tsx`,
`use-table-url-state.ts`), the conventions (`add-an-entity.md`,
`cell-patterns.md` §21–§28, `design-language.md`), the fixtures harness
running, the three apps' code (homebase, quick-jot, palm-datebook) and the
template, and similar libraries (MUI X Data Grid, Mantine React Table,
shadcn data-table blocks, Linear's list views).

## Summary

DataTable already does most of what a list screen needs, and homebase
proves it: 62 tables, no fork of the list itself. What costs is what every
table writes around it. Each of homebase's tables is about 200 lines
(11,800 in all), and the same blocks repeat in each: three empty states
picked by a ternary (42 files), a "Show deleted" mode wired through five
props (19–22 files), `getRowId={(x) => String(x.id)}` (59 of 62), and a
module-level memory of the list's address so the record's back arrow
returns to it (14 tables, 37 files). Moving those into the package (I1–I4)
would take tens of lines off every list and make the next app's lists
right the first time. For the person using a list, the clearest gap is
on a phone: there is no way to sort (I5).

## Ideas

### I1. Empty States Worked Out From the List's State

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. Homebase's list screens (42 tables) need it today.
- **What it would do:** for the agent building a list, one `empty` prop in
  place of three hand-picked ones. Given the list's noun, whether filters
  are on, how to clear them and the New action, DataTable writes the three
  states itself: nothing yet (with New), nothing matches (with Clear
  Filters), and nothing deleted.
- **Evidence:** in homebase, an `emptyTitle` ternary of deleted, filtered
  and none appears 118 times in 42 files. Each comes with a hand-written
  `filtered` boolean (43 files), "No X match your filters" (38 files) and
  "Try different filters." (32), and a Clear Filters button calling
  `applyView({})` (44 uses in 43 files). `house/items/items-table.tsx` is
  a typical example: 26 of its DataTable lines are the empty states.
  `useTableUrlState` already knows whether any filter is on and how to
  clear them.
- **Where:** the DataTable composite, with `useTableUrlState` giving it the
  filtered flag and the clear.
- **Contract:** additive. An optional `empty` prop; `emptyTitle`,
  `emptyDescription` and `emptyAction` stay and win when given.
- **Direction:** the words follow the playbook's wording rules (Title Case
  buttons, "Add <thing>"), so an app passes a noun, not sentences. An app
  can still override any of the three states. The "deleted" state only
  appears with I3.
- **Outcome:** #597.

### I2. Rows Keyed by Their `id` Without Being Told

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. Every app's tables: homebase passes the same
  `getRowId` on 59 of 62, and the template does too.
- **What it would do:** when a row has an `id`, DataTable keys it by
  `String(row.id)` unless `getRowId` says otherwise. The prose rule "pass
  `getRowId`" (cell-patterns §18, rows edited in place) then holds even
  when an agent forgets it.
- **Evidence:** the 59 homebase uses are all `(x) => String(x.id)`.
  quick-jot's two tables don't pass it, so their rows are keyed by index.
  That is the case the docs warn about for rows edited in place.
- **Where:** the DataTable composite (and RelatedTable, which passes it
  through).
- **Contract:** additive in type. The default changes from the row's index
  to its `id` where one exists, which no app should notice except as
  steadier rows. Say so in the CHANGELOG.
- **Direction:** fall back to the index when a row has no `id`.
- **Outcome:** #598.

### I3. "Show Deleted" as One Table Mode

- **Value:** high. **Effort:** medium. **Confidence:** high.
- **Track:** structure. Homebase's lists with soft delete need it (19–22
  tables). The template's missing Restore (DEFERRED "Next" step 14) is the
  same gap.
- **What it would do:** for the agent, the deleted rows of a list as one
  switch instead of five props kept in step. For the person, every list
  with soft delete behaves the same: the same menu item, a Restore on each
  row, and the right empty state.
- **Evidence:** in homebase the mode is wired by hand every time:
  - `deletedView = filters.deleted === 'true'` (19 files);
  - `ListHeader deleted={{ shown, onShownChange: applyView(...), noun }}`
    (22);
  - `rowActions={deletedView ? (e) => [restoreAction(...)] : undefined}`
    (13);
  - `opens={deletedView ? { kind: 'rows' } : { kind: 'page', to }}`;
  - `views={deletedView ? undefined : VIEWS}`;
  - the deleted branch of the empty ternary;
  - two app helpers that are twins: `restoreAction` (health, 13 files) and
    `restoreColumn` (house, 2).
- **Where:** DataTable and `useTableUrlState`, with ListHeader's existing
  `deleted` prop fed from them.
- **Contract:** additive. An optional `deleted` on DataTable (shown, noun,
  `onRestore`) and an option on `useTableUrlState`.
- **Direction:** one switch puts in Restore, stops rows opening, and hides
  the views and the deleted empty state; an app's own row actions still
  win. It sits beside DEFERRED's "A table row's delete is the app's to
  wire", which is about deleting and is a separate idea.
- **Outcome:** #599.

### I4. The Back Arrow Returns to the List as It Was

- **Value:** high. **Effort:** medium. **Confidence:** medium. It would
  be settled by checking whether quick-jot's note page wants the same
  behaviour.
- **Track:** structure. Homebase's record pages need it (every `*-view`
  that a filtered list opens).
- **What it would do:** for the person, the record's back arrow returns to
  the list with its search, filters, sort and page, as a dialog opened
  over a list already does (`record-dialog-context.ts`). For the agent,
  no per-entity memory module.
- **Evidence:** homebase's `health/shared/list-paths.ts` pattern:
  `rememberXList(search)` in a `useEffect` in 14 table files, and
  `xListPath()` read in 37 files for `back.to` and `onDeleted`.
- **Where:** `useTableUrlState` remembers its list's last address per
  path. A small hook gives the record page that address for `back.to` and
  `onDeleted`.
- **Contract:** additive. A new hook export, with `back.to` unchanged.
- **Direction:** the memory is per tab session, not stored. If nothing is
  remembered, the plain list path is used.
- **Outcome:** #600.

### I5. Sorting on a Phone

- **Value:** medium. **Effort:** medium. **Confidence:** high.
- **Track:** structure. Every app's lists at phone width. Homebase has
  43 tables with `phoneRow`.
- **What it would do:** for the person on a phone, a way to sort. Below
  768px the header row is gone (phone rows), and the Table Settings menu
  holds Group By only, so a list is stuck in its default order.
- **Evidence:** the harness's `app/DataTable tools` List Tools and Framed
  fixtures at 375px, light and dark, Amber and Green: the Filters sheet
  holds filters and the ⋯-style Table Settings menu holds Group By.
  Neither offers Sort. Similar list apps put a "Sort by" beside "Group
  by" in the same view menu.
- **Where:** the DataTable composite (`data-table-tools.tsx`).
- **Contract:** additive, with no new props: the sortable columns are
  already known.
- **Direction:** Sort By next to Group By in the phone's Table Settings
  menu, listing the sortable columns and their direction. Needs a look.
- **Outcome:** Not now.

### I6. Columns Hold Their Width While a Search Narrows the Rows

- **Value:** medium. **Effort:** small. **Confidence:** medium. Watching a
  homebase list (framed, `width="content"`) while typing would settle it.
- **Track:** design language (how the list moves).
- **What it would do:** for the person, the table stops jumping. With the
  default content width, typing in the search re-fits every column to the
  rows left, so the columns and the frame shrink and grow with each
  keystroke.
- **Evidence:** the List Tools and Framed fixtures at 1366px. Typing "ba"
  takes the framed table from the page's width to about a third of it,
  and the Columns button stays at the far edge.
- **Where:** the DataTable composite's layout.
- **Contract:** additive.
- **Direction:** keep the widths the loaded rows set until the column set
  changes or the list is reloaded, or give the frame a floor. Needs a look.
- **Outcome:** #601.

### I7. Group Headings That Stick Below the Table's Own Bar

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure. Homebase's feed lists need it (news and videos,
  3 screens).
- **What it would do:** for the agent, `stickyGroupHeadings` that clears
  the table's own sticky top bar without measuring it.
- **Evidence:** homebase's `news/news-pinned.ts` finds
  `[data-slot="data-table-top-bar"]` with `closest()`, measures it with a
  ResizeObserver into a CSS variable, and passes that as `stickyTop`. It
  is an app reaching into the package's internals, so it breaks if the
  slot is renamed.
- **Where:** the DataTable composite.
- **Contract:** additive (`stickyTop` stays for an app's own bar above).
- **Direction:** the table makes its own bar sticky and offsets the
  headings by its height, when asked.
- **Outcome:** #603 (with I8).

### I8. A Quieter Group-Heading Look

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** design language.
- **What it would do:** a small-caps "eyebrow" variant for group headings,
  for feeds where the heading is a date or a source rather than a
  category.
- **Evidence:** `news-pinned.ts` restyles
  `[data-slot=table-group-heading]`'s children by class string: uppercase,
  0.6875rem, tracking. It is the same internals reach as I7.
- **Where:** the design language (`theme.css` type roles) and DataTable's
  group heading.
- **Contract:** additive (an optional look for headings).
- **Direction:** a named heading variant, checked by axe in both themes.
  Needs a look.
- **Outcome:** #603 (with I7).

### I9. A Lint Rule for Columns Rebuilt on Every Render

- **Value:** medium. **Effort:** small. **Confidence:** medium. Running
  the rule over homebase would show whether it finds anything real.
- **Track:** structure (a gate).
- **What it would do:** for the agent, a lint error in place of the prose
  rule "keep column definitions stable" (`add-an-entity.md` 642). A
  `columns` built inline in render resets sorting state and cell editors.
  `GROUPINGS` "at module level" (cell-patterns §23) is the same kind of
  rule.
- **Evidence:** homebase builds columns with `buildXColumns()` in 51
  files, mostly inside `useMemo`. The rule lives only in prose.
- **Where:** the package's ESLint plugin, beside `requireTableOpens`.
- **Contract:** additive (a new rule, off until an app turns it on, as
  `requireTableOpens` is).
- **Direction:** flag `columns={[...]}` or `columns={build(...)}` written
  directly in JSX. Accept a module constant or a `useMemo` result.
- **Outcome:** #602.

### I10. Moving Through Rows From the Keyboard

- **Value:** medium. **Effort:** medium. **Confidence:** low. Nobody has
  asked for it; a keyboard-heavy app would settle it.
- **Track:** structure. No app yet. It would come on when an app's person
  works a long list from the keyboard.
- **What it would do:** for the person, arrow keys move between rows,
  Enter opens the row as `opens` says, and `/` jumps to the list's
  search. Similar apps also open their filter menu with one key.
- **Evidence:** in the harness, Tab goes from the search box through each
  header button to each row's ⋯, with no row stop and no way to move
  between rows. The keys layer (6.21.0) is there to build on.
- **Where:** the DataTable composite.
- **Contract:** additive.
- **Direction:** one focus stop for the rows, with the active row kept as
  the list re-sorts.
- **Outcome:** Not now.

### I11. The Highlighted-Row Look for a Hand-Built Table

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language.
- **What it would do:** a highlighted row looks the same in a hand-built
  `Table` as in a DataTable.
- **Evidence:** homebase's `media/reading-lists/reading-list-comics.tsx`
  says it copies "the same classes DataTable's `highlightRow` sets".
- **Where:** the `table` primitive (a `highlighted` prop on `TableRow`)
  or a token.
- **Contract:** additive.
- **Direction:** one definition, which DataTable uses too.
- **Outcome:** #604.

### Already Queued, Left Out

These came up again here and are already in the queue:

- **A `query` prop** in place of `isLoading`, `error`, `onRetry`, `data`
  and `total`. Every one of homebase's 62 tables wires these from one
  query. It is the `DEFERRED.md` row "Only WidgetCard takes a query" (the
  WidgetCard review, PR #560), which names DataTable. These 62 uses are
  more evidence for it.
- **The framed look as the default.** Homebase passes `look="framed"` on
  58 of 62 tables, and `pinFirstColumn` on 50. This is `DEFERRED.md`'s
  "The framed list is opt-in".
- **The template's own toolbar:** `DEFERRED.md`, "The template's Widgets
  list still draws its own toolbar".

## Questions for the Developer

### Q1. A List Screen in One Hook

Every homebase list file repeats the same skeleton:

- `useTableUrlState` (55 files);
- a debounced search (20);
- a `QuerySpec` built in `useMemo` with the sort mapped by hand (47–57);
- the FilterBar's `search` object (53);
- `primaryActive` and `active` chips kept in step with the filters by hand
  (43);
- `onClear` and `onClearAll` (43);
- `pageSizes` and `onPageSizeChange` (52).

One hook could return the query spec and the DataTable, ListHeader and
FilterBar props together, so that a list file holds its columns, filters
and words and little else. That spans three composites and the URL hook,
so it is beyond this review.

**Recommendation:** an `/improve-fable` look at the list screen as an
area, after I1–I3, which are the parts of it that stand alone.
**Fable · high.** **Outcome:** `DEFERRED.md`, "A list screen is about 200
lines of the same wiring".

### Q2. A Record's Own Sub-Tables

About ten homebase record pages draw hand-built `Table`s for a record's
own rows, such as histories, holdings and price lists, usually with rows
edited in place and an add row. RelatedTable, the package's table inside
a record, is used in only 2 files. It's unclear whether this is
RelatedTable's job, ListEditor's (see the ListEditor review, #574) or
a part of its own.

**Recommendation:** decide after #570 (`useListRows`) ships, with a
look across RelatedTable and ListEditor. **Fable · high.** **Outcome:**
`DEFERRED.md`, "A record's own rows are drawn in hand-built tables".

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/DataTable tools` List Tools and Framed, at 1366px and 375px;
  - light and dark, on the Silver, Amber and Green palettes;
  - with the mouse and the keyboard (search, Tab order, Filters sheet,
    Table Settings menu).
  - The fixture list was read for every DataTable state (grouping,
    layouts, tools, sticky groups, totals).
- **Template:** `widgets-table.tsx` was read rather than run.
- **Apps:**
  - homebase: 62 DataTables in 59 files, every prop counted; the shared
    helpers in `health/shared/` and `house/shared/`; the hand-built tables
    in record pages; and `news-pinned.ts`.
  - quick-jot: its two tables, near-copies of each other.
  - palm-datebook has no table.
  - Counts and patterns only.
- **Libraries** (ideas only):
  - MUI X Data Grid: its quick filter, and its column panel that can't
    hide some columns.
  - Mantine React Table: density toggle, pinning, row selection.
  - shadcn data-table blocks: faceted filters with counts.
  - Linear: display options that put sort and group side by side; one
    key to open filters.
  - Row selection and bulk actions are left out: no app's screen does
    a bulk action today.
- **Faults found on the way:**
  - `DEFERRED.md`'s row "A list-like table can't say which column takes
    the width" lists the column meta as `align`, `clip`, `maxWidth`,
    `wrap` and `label`. It leaves out `meta.fill` (`data-table.tsx:154`,
    the `TitleColumnFill` fixture), which gives the spare width to one
    column. The narrow column the row asks for is still missing.
  - homebase's `media/shared/media-filters.tsx` defines `ChoiceFilter` and
    `SavedViews` that nothing renders. This is the app's own dead code,
    not the package's.
