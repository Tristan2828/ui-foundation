# FilterBar: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Covers `FilterBar`
and `FilterSelect`, with `FilterDate`, `PillFilter` and
`SecondaryFilters`. Drawn from the package's code (`filter-bar.tsx`,
`filter-date.tsx`, `pill-filter.tsx`, `secondary-filters.tsx`,
`use-table-url-state.ts`), the conventions (`add-an-entity.md` list step,
`cell-patterns.md` §21 and §25), the fixtures harness running, the three
apps' code and the template, and similar libraries (shadcn's faceted
filter blocks, MUI X's quick filter, Linear's filter menu).

## Summary

FilterBar is used on every homebase list (53), and its phone sheet works
well. The cost is in what each list writes to feed it. A filter is
described three times: once as its control, once as its chip (by hand,
in `primaryActive` or `active`), and once more in `onClear` and
`onClearAll`. The chips are about ten lines per list in 43 files, plus
a homebase helper, `multiChip`, called 76 times. The search box is wired
the same way in all 53. If the controls made their own chips and clear
(I1) and the URL hook gave a ready search binding (I2), a list's toolbar
would be its controls and nothing else.

## Ideas

### I1. Filters Make Their Own Chips and Clear

- **Value:** high. **Effort:** medium. **Confidence:** high on the need,
  medium on the approach. A prototype on one homebase list would settle
  the approach.
- **Track:** structure. Homebase's lists need it (43 files).
- **What it would do:** for the agent, a `FilterSelect`, `FilterDate` or
  multi-choice filter inside FilterBar tells the bar its label, the words
  for its value and how to clear itself. The bar then draws the chips
  (on a phone too) and its Clear and Clear All without `primaryActive`,
  `active`, `onClear` or `onClearAll`. For the person, a chip always says
  what its control says: there is no hand-written label to drift.
- **Evidence:** homebase's `house/items/items-table.tsx` is typical. It
  writes three chips by hand (`` `Status: ${labelOf(status, OPTIONS)}` ``,
  each with its `onRemove`), then `onClear` and an `onClearAll` that lists
  every filter again. Across homebase:
  - `primaryActive` and `onClearAll` appear in 43 files;
  - `active` and `onClear` appear in 29;
  - every one of the 108 `MultiChoice` filters is paired with a
    `multiChip(...)` call (76 calls in 18 files), a helper the app wrote
    for exactly this;
  - the package's own prose asks for `primaryActive` and `onClearAll`
    "for the phone" (cell-patterns §25), a rule an agent can miss.
- **Where:** the FilterBar family (a context the bar provides and its
  filter controls use).
- **Contract:** additive. The four props stay and win when given.
- **Direction:** the multi-choice filter joins the family as a sibling of
  `FilterSelect`, so the 108 hand-paired uses become one control each.
  `SecondaryFilters` gets its chips the same way.
- **Outcome:** #619.

### I2. A Search Box Bound to the URL in One Line

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. Homebase's lists need it (53).
- **What it would do:** for the agent, `useTableUrlState` returns a
  ready `search` binding for FilterBar, and the debounced term for the
  query. In place of `search={{ value: filters.search, onChange: (v) =>
  setFilter('search', v), placeholder, label }}` plus a
  `useDebouncedValue(filters.search, 300)`, the list writes the
  placeholder and label once.
- **Evidence:** the same `search` object is written in all 53 homebase
  FilterBars, and the same debounce in 20 files. quick-jot draws its own
  search box with a caption, which the bar's rules leave out.
- **Where:** `useTableUrlState` (and FilterBar's `search` type, which
  stays as it is).
- **Contract:** additive.
- **Direction:** one standard debounce. This is one standalone piece of
  the DataTable review's Q1 (a list screen in one hook).
- **Outcome:** #620.

### I3. Filter Values Read From the URL Already Checked

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's
  worth checking whether a second app would use it.
- **Track:** structure. Homebase's lists need it (14 files).
- **What it would do:** for the agent, `useTableUrlState` takes each
  filter's allowed values and returns them typed. A hand-edited or old
  link then can't send a value the list doesn't know.
- **Evidence:** homebase redefines the same `allowed` helper (URL strings
  filtered to a typed union) in 14 table files, and a `useChoices` hook
  around it in 10.
- **Where:** `useTableUrlState`.
- **Contract:** additive (an optional option list per filter).
- **Direction:** unknown values are dropped silently, as unknown page
  sizes already are.
- **Outcome:** #621.

### I4. A Filter Select as Wide as Its Longest Option

- **Value:** low. **Effort:** small. **Confidence:** medium. Watching a
  select change value in the harness would settle whether it jumps.
- **Track:** design language.
- **What it would do:** a `FilterSelect` keeps one width whichever option
  is picked, without an app setting one, so the bar doesn't shift and the
  selects of one bar line up.
- **Evidence:** 11 of homebase's 66 `FilterSelect`s set a fixed width by
  class (`w-40`, `w-44`, `w-48`, `w-52`, `w-full`), each a different guess
  for its options.
- **Where:** `FilterSelect`.
- **Contract:** additive (an app's `className` still wins).
- **Direction:** size the trigger from the widest option label, with a
  cap. Needs a look.
- **Outcome:** Not now.

### I5. Counts Beside Filter Options

- **Value:** low. **Effort:** large. **Confidence:** low. Nobody has asked
  for it.
- **Track:** structure. No app yet. It would come on when an app's
  person picks filters to find out how many of each there are.
- **What it would do:** for the person, "Watch (2)" in the options, as
  faceted filters in similar libraries show.
- **Evidence:** shadcn's faceted filter blocks and similar libraries show
  per-option counts. No app computes these, and the backend doesn't
  return them.
- **Where:** FilterSelect, and the backend package's list endpoints.
- **Contract:** additive.
- **Direction:** the counts come from the server for the current
  filters, never from one page of rows.
- **Outcome:** Not now.

### Already Queued, Left Out

- **A key to jump to the search box:** the DataTable review's I10, marked
  Not now.
- **Sort in the phone's sheet:** the DataTable review's I5, marked Not
  now.
- **A few fixed options as chips:** #550 (the MultiPick review).

## Questions for the Developer

None.

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/DataTable tools` List Tools and Framed (FilterBar, FilterSelect,
    the Filters sheet), and `app/PillFilter` With Leads;
  - at 1366px and 375px, light and dark, on the Silver, Amber and Green
    palettes;
  - with the mouse and the keyboard: typing in search, Tab through the
    selects, and the phone's sheet with its Clear Filters and Done.
- **Apps:**
  - homebase: 53 FilterBars, 66 FilterSelects, 7 PillFilters, 6
    FilterDates and 108 MultiChoice filters, every prop counted.
    `SecondaryFilters` is never used directly, and `filtersLabel` is
    never passed.
  - quick-jot: a hand-drawn search box.
  - palm-datebook has no list.
- **Template:** `widgets-table.tsx` uses `SecondaryFilters` directly with
  hand-labelled controls. That is in `DEFERRED.md`, "The template's
  Widgets list still draws its own toolbar".
- **Similar libraries and apps** (ideas only):
  - shadcn faceted filters: chips and counts.
  - MUI X: a quick filter across columns.
  - Linear: a filter menu opened with one key.
- **Faults found:** none.
