# An ordered board's server writes its own ordering

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**An ordered board's server writes its own ordering** (the Board review I5 and Q1). `ordered` hands the app `beforeId`/`afterId`; homebase's Roadmap router turns `before_id` into a position (renumbering the list, refusing an order on Done), and `foundation_backend` has no helper for it

**Revisit when:** The Roadmap is on Board and a second ordered list or board appears. Then lift the Roadmap's code into a `foundation_backend` helper (store an order from a neighbour, check it is in the same list, refuse one on an unordered column) and a matching MCP move
