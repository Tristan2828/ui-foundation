# The specs sleep: 153 `waitForTimeout`s in the package, 23 in the template

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The specs sleep: 153 `waitForTimeout`s in the package, 23 in the template** (the December 2026 review, read at `57760ee`, "The safety net", R). 70 are in one file. Sleeps make specs slow and flaky (the flake rows here), and pass when the thing waited for never happens.

**Revisit when:** A spec flakes on a sleep, or a file is next worked on: replace its sleeps with waits on what's on screen. A lint rule refusing new ones once the count is low
