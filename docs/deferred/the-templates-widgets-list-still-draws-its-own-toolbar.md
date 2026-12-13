# The template's Widgets list still draws its own views row

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's Widgets list still draws its own views row** (4.86): a views row of buttons and no `phoneRow`. Its filters are on `FilterBar` and make their own chips.

**Revisit when:** A Fresh UI Build copies the old views row into a new app, or the template is next touched for lists. Then move it onto DataTable's `views` and `phoneRow`, with its specs (template/e2e/widgets-table.spec.ts reads the views row), and spread useTableUrlState's `table` as the playbook's list step shows (it already uses `query` and `search`)
