# Noticing a newer build before anything fails

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Noticing a newer build before anything fails** (#206's optional part). 4.29 reloads once when a lazy chunk is gone (`vite:preloadError`); a tab on an old build still runs it until then, and an eagerly loaded mix of old and new code (two one-off `Minified React error #130` crashes in one app) isn't caught

**Revisit when:** Such crashes recur after deploys, or an app wants a stale tab moved on before it fails. Then compare `release` with a field on `/environment` (or a response header) and make the next route change a full navigation
