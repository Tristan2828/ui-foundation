# Two URL-state tables on one route share `page` and `sort`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Two URL-state tables on one route share `page` and `sort`** (the December 2026 review, read at `57760ee`, low, R). `useTableUrlState` reads and writes unprefixed params, so paging one table pages the other. Fixing it needs a new option (a prefix for its params); plan step 13 left it as structure built on need.

**Revisit when:** An app has two URL-state tables on one page
