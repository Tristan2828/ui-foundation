# The `'auth'` and `'environment'` query keys aren't namespaced

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The `'auth'` and `'environment'` query keys aren't namespaced** (the December 2026 review, read at `57760ee`, low, R). An app's own query whose first key is `'auth'` or `'environment'` collides with the package's, and survives logout's clear.

**Revisit when:** An app names a query `auth` or `environment`, or the next change to the package's query keys. Prefix them (`['foundation', 'auth']`); a major only if an app reads them
