# Rules with no enforcer

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rules with no enforcer** (the December 2026 review, read at `57760ee`, "Docs and conventions", R). No check enforces: a breaking change means a major; the template's pins match the package; a new e2e spec is in `testMatch`; never `@latest`; database comments (checked only where Docker runs). The comment rule now has `check-comment-rule.mjs`.

**Revisit when:** One of them is broken and nothing catches it. Each gets a check with a negative control
