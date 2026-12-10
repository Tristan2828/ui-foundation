# `OfflineNotice` can't tell a dropped connection from a server that's down

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`OfflineNotice` can't tell a dropped connection from a server that's down** (4.90). Both reject `fetch`, so both say "You're offline", as the standard asks; any answer (a 500 too) clears it. `ErrorState`'s `network` kind says "Connection problem" either way, and a person offline presses Try Again by hand when the signal is back ([`reviews/2026-12-09-error-state-part-empty-improvements.md`](../reviews/2026-12-09-error-state-part-empty-improvements.md) I9)

**Revisit when:** Someone is told they're offline when it's the server, or an app used on a phone wants its lists back on their own after losing signal. Then a request that got no answer while `navigator.onLine` is true says "Can't reach the server" instead; and `ErrorState` says "You're offline" while offline and retries on the `online` event, its button kept
