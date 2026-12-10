# `install-test` isn't run again on `main` before a release

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`install-test` isn't run again on `main` before a release** (2026-11-20). `release.yml` waits for `verify` and `verify-backend` on the merged tree; the created app's verify ran on each PR's own head, and `release-smoke` runs it on the live release after publishing

**Revisit when:** Two PRs, each green, merge into a release whose `release-smoke` fails. Then make `package.yml` callable too, and have `build` and `build-py` need it
