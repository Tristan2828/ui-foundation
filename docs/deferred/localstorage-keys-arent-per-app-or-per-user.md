# localStorage keys aren't per app or per user

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**localStorage keys aren't per app or per user** (the December 2026 review, read at `57760ee`, low, R). Two apps on one origin (localhost in development) share saved choices, and two people on one device see each other's. Plan step 15 left it: a key change moves every app's saved choices, so it needs a migration of the old keys.

**Revisit when:** Two apps share an origin in production, or a shared device is a real case
