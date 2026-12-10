# A timer on a locked phone can undercount

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A timer on a locked phone can undercount** (the December 2026 review, read at `57760ee`, low, P). `performance.now()` may not advance while a device sleeps, so a timed screen's elapsed time can fall behind the wall clock. Plan step 15 left it: it needs a real phone to test.

**Revisit when:** A timed screen is seen behind the clock after a phone was locked. Test on a phone first; then compare against `Date.now()`
