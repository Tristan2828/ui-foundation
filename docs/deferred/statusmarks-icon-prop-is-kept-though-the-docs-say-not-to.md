# StatusMark's `icon` prop is kept though the docs say not to use it

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**StatusMark's `icon` prop is kept though the docs say not to use it.** design-language's "Status marks" says "A screen can pass `icon` for one place; don't"; no app passes it (from [`reviews/2026-12-09-status-mark-improvements.md`](../reviews/2026-12-09-status-mark-improvements.md) I7)

**Revisit when:** The next major version. Then remove `icon` from `StatusMarkProps`, with its unit test and an upgrade line in `docs/consuming.md`
