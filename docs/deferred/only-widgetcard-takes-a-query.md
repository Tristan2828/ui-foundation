# Only WidgetCard takes a query

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Only WidgetCard takes a query** (the WidgetCard and OverviewPage review, [`reviews/2026-12-09-widget-card-overview-improvements.md`](../reviews/2026-12-09-widget-card-overview-improvements.md) Q1). #554 gives `WidgetCard` and `OverviewPart` a `query` that works out loading, error, Retry and empty; DataTable, EntityView, Board and the charts keep taking the flags separately, and homebase's task board merges five queries into Board's one set by hand

**Revisit when:** #554 has shipped and been used on a hub, and an app wires the same flags from a query on another composite. Then the same `QueryState` on each composite with the four states (Board's per column, #532), as one change
