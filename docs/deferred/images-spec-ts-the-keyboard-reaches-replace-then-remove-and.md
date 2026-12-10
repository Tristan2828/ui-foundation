# `images.spec.ts` "the keyboard reaches Replace then Remove, and Enter opens the picker" flakes locally

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`images.spec.ts` "the keyboard reaches Replace then Remove, and Enter opens the picker" flakes locally**, on Windows and on Linux, alone and in full runs: `page.waitForEvent('filechooser')` times out after Shift+Tab then Enter. It passes on CI

**Revisit when:** It fails on CI, or a session needs a clean local package gate. Then check whether Enter on the focused Replace button reaches the hidden input's `click()` under headless Chromium, and whether the event needs to be awaited before the key press
