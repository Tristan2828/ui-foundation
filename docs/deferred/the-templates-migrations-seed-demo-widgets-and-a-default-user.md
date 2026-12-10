# The template's migrations seed demo widgets and a default-password user into every app

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's migrations seed demo widgets and a default-password user into every app's chain** (the December 2026 review, read at `57760ee`, low, R). Every new app inherits seed migrations that insert the Widgets demo's rows and a dev account with a known password; the deploy checks refuse the seeded email in production, but the rows stay in the app's history.

**Revisit when:** Next work on `create-app.sh` or the template's migrations. Then move the seed into a dev-only script (or a migration `create-app.sh` drops), keeping the deploy check, and test a fresh app's chain on Postgres.
