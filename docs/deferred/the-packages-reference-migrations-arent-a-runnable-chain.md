# The package's reference migrations aren't a runnable chain

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The package's reference migrations aren't a runnable chain** (the December 2026 review, read at `57760ee`, low, R). `foundation_backend/migrations/` holds the migrations an app copies, but they don't form one chain that `alembic upgrade head` can run on their own, so nothing checks them except through the template's copies.

**Revisit when:** A release that adds a migration an app must copy. Then a test that renumbers the package's migrations onto an empty chain and runs `alembic upgrade head` and `alembic check` against Postgres in CI.
