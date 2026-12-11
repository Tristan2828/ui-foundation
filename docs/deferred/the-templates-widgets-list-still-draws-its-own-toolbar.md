# The template's Widgets list still draws its own toolbar

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's Widgets list still draws its own toolbar** (4.86): a views row of buttons, captioned filters, a hand-made Actions column and no `phoneRow`

**Revisit when:** A Fresh UI Build copies the old toolbar into a new app, or the template is next touched for lists. Then move it onto `views`, `FilterBar`, `rowActions` and `phoneRow`, with its specs (template/e2e/widgets-table.spec.ts reads the old toolbar). Its filters then take `chips`, and it spreads useTableUrlState's `table` and `filterBar` as the playbook's list step shows (it already uses `query`)
