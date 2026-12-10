# CI skips only docs-only changes

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**CI skips only docs-only changes** (2026-11-20). Rules that skip the harness for a change to shipped Markdown (`packages/ui-foundation/conventions/`, `template/docs/`, `template/AGENTS.md`: only `doc-index --check` and `sync --check` read them), or `verify-backend` for a frontend-only change, weren't built. In the 100 PRs before, 3 would have gained, and every folder rule has edges it would miss: the backend's tests read `packages/ui-foundation/tests/fixtures/recurrence-*.json`, the backend job reads `template/openapi.yaml` and `template/deps-allowlist.json`, the template's build reads `template/backend/migrations/versions`, and `install-test` reads the backend package's version and migrations

**Revisit when:** Changes to shipped docs alone become common (several a week), or a code PR's checks take over 15 minutes again. Then add the layer to `docs-only.sh` with a case per edge above in `docs-only.test.sh`
