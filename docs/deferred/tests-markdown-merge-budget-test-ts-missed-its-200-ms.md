# `tests/markdown-merge-budget.test.ts` missed its 200 ms budget in full local runs

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`tests/markdown-merge-budget.test.ts` missed its 200 ms budget in full local runs.** Twice, at 203 ms and 294 ms, in a full local run on a loaded Windows machine; it passed alone and on CI every time

**Revisit when:** It fails on CI. Then measure the merge on CI's runner before touching the budget: a slower merge is a regression, a slower runner is not
