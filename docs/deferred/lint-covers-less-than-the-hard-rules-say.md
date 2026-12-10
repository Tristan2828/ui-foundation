# Lint covers less than the Hard Rules say

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Lint covers less than the Hard Rules say** (the December 2026 review, read at `57760ee`, "The safety net", R). Palette classes are caught only as a literal `className`, not in `cn()` or a variable; `window.fetch` passes the no-fetch rule; an `eslint-disable` comment isn't refused. `eslint/index.js:45-62` at that commit.

**Revisit when:** An app is found breaking a Hard Rule that lint passed, or the next change to the package's ESLint config. Each gap with its negative control
