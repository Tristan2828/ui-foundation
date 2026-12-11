# A list screen is about 200 lines of the same wiring

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A list screen is about 200 lines of the same wiring** (the DataTable review, [`reviews/2026-12-09-data-table-improvements.md`](../reviews/2026-12-09-data-table-improvements.md) Q1). Each homebase list file rebuilds the same skeleton: `useTableUrlState`, a debounced search, a `QuerySpec` with the sort mapped by hand, the FilterBar's `search` object, `primaryActive`/`active` chips kept in step with the filters, `onClear`/`onClearAll`, and the page-size wiring. That spans DataTable, ListHeader, FilterBar and the URL hook

**Revisit when:** reviewed: [`reviews/2026-12-11-list-screen-wiring.md`](../reviews/2026-12-11-list-screen-wiring.md) has the measurements (about 45 lines a file repeat, not 200, and homebase is still on 4.130.2, so the parts already shipped aren't in use there) and a six-step build plan. Its two questions are decided (grow `useTableUrlState`; `filtered` false at a list's plain address), so it's ready to build, step 1 first
