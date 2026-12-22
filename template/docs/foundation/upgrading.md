# Upgrading the Foundation

The foundation is two packages released together at one version:
`@tristan2828/ui-foundation` (npm) and `ui-foundation-backend` (pip,
pinned in `backend/pyproject.toml`). Move both, to the same version, in
one change. An app with no `backend/` skips the backend steps.

1. **Read every release you're skipping first.** In
   https://github.com/Tristan2828/ui-foundation/blob/main/CHANGELOG.md,
   read each version's entry after the app's, up to and including the new
   one, and list what each asks of an app: a migration to copy, a file,
   prop or route to change, an upgrade section in the foundation repo's
   `docs/consuming.md`. The table at the changelog's top, "What an app
   must do, by version", lists those in one place; the entries have the
   details. A minor release can need a migration too, so read
   them all; the GitHub release notes don't carry these steps.
2. **Bump both pins:**
   ```bash
   npm install @tristan2828/ui-foundation@<version>
   ```
   and in `backend/pyproject.toml`, the `ui-foundation-backend` line to
   `==<version>` (keeping any extras, such as `[push]`). Then relock what
   the image installs and install it, in `backend/`, with the venv's
   Python:
   ```bash
   python -m foundation_backend.scripts.lock_deps
   python -m pip install --require-hashes -r requirements-lock.txt
   python -m pip install -e ".[dev]"
   ```
   Any other change to `backend/pyproject.toml`'s dependencies takes the
   same three commands. An app with no `backend/requirements-lock.txt`
   runs only the last, until it adopts the lock (the foundation repo's
   `docs/consuming.md`, "Locking the backend's dependencies").
3. **`npx ui-foundation sync`.** It rewrites the foundation block in
   `AGENTS.md`, `docs/foundation/` (this doc included) and the agent
   files; commit what it writes.
4. **Copy each migration the entries name** from the installed package's
   `foundation_backend/migrations/` (its `README.md` says what each
   creates) onto the end of `backend/migrations/versions/`: renumber it,
   and set its `down_revision` to the app's current head. Then
   `alembic upgrade head` on the development database.
5. **Take every other step the entries list**, oldest release first.
6. **`npm run verify` and `npm run verify:backend`**, and
   `scripts/check-backend-postgres.sh` where Docker runs. `verify` checks
   only the frontend: a green one with the backend unchecked can still
   fail on deploy.
