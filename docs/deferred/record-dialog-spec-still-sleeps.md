# `record-dialog.spec.ts` still sleeps, outside the lint rule

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`record-dialog.spec.ts` still sleeps, outside the lint rule.** Lint refuses `waitForTimeout` in the package's `e2e/` (`eslint.config.js`), but this one spec is left out of the rule: its two waits past the record dialog's opening animation (the rail tests) are still `waitForTimeout(200)`. It was being edited for the URL-state table's dialog when the rest of the specs' sleeps were replaced, so it was left alone. The fix is `waitForTransitions(page)` (`src/testing/transitions.ts`) in place of each, then dropping the file from the rule's `ignores`.

**Revisit when:** `record-dialog.spec.ts` is next worked on, or the URL-state table's dialog work has landed.
