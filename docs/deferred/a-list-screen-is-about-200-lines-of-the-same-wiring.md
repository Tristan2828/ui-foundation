# A list screen is about 200 lines of the same wiring

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A list screen is about 200 lines of the same wiring** (the DataTable review, [`reviews/2026-12-09-data-table-improvements.md`](../reviews/2026-12-09-data-table-improvements.md) Q1). Each homebase list file rebuilds the same skeleton: `useTableUrlState`, a debounced search, a `QuerySpec` with the sort mapped by hand, the FilterBar's `search` object, `primaryActive`/`active` chips kept in step with the filters, `onClear`/`onClearAll`, and the page-size wiring. That spans DataTable, ListHeader, FilterBar and the URL hook

**Revisit when:** #597 (empty states), #599 (Show deleted) and #600 (the way back to the list) have shipped. Then an `/improve-fable` look at the list screen as an area, for one hook that returns the query spec and the three composites' props
