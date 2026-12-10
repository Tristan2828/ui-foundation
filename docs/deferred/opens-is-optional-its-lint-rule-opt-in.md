# `opens` is optional, its lint rule opt-in

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`opens` is optional, its lint rule opt-in** (4.65). Requiring it in `DataTableProps` (or the rule on by default) would break every app's verify on a minor upgrade, so an app turns on `requireTableOpens` once its lists all say how they open

**Revisit when:** The next major version. Then make `opens` required and the rule always on, with the upgrade steps in `docs/consuming.md`
