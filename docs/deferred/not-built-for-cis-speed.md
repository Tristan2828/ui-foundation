# Not built for CI's speed

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Not built for CI's speed** (2026-11-20): an ESLint cache (codegen, `tsc` and ESLint together take about 33 s), and picking the harness's specs from the import graph (the shared CSS and tokens reach every fixture)

**Revisit when:** `verify:fast` takes over 3 minutes, or the harness gets a split by area that a change can stay inside
