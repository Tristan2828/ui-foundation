# Each app reads every release

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Each app reads every release** (the December 2026 review, read at `57760ee`, "Repo health"). 300 releases in 72 days, up to 11 in a day; 5.0.0 and 6.0.0 on the same day. An app upgrading reads each skipped release's entry. The table at the top of `CHANGELOG.md` now says what each 6.x release asks, and release PRs batch green PRs (`ARCHITECTURE.md` "Releasing").

**Revisit when:** An app's upgrade misses a step, or the table grows past a screen. Then consider fewer, larger releases
