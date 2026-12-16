# Milkdown 7.24 (held at 7.23.x since 6.8.0)

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Milkdown 7.24 (held at 7.23.x since 6.8.0).** `@milkdown/kit` 7.24.0 (2026-12-06) came out mid-release, and a fresh install took it under `^7.23.0`. With it, the template's `widget-form.spec.ts` "refused: an edit the description editor cannot save…" failed in the package's install test: an edit to a `1)` list right before a `10.` one was no longer refused (7.24's commonmark preset serialises through `mdast-util-to-markdown-cjk-friendly`). With 7.23.1 it passes. The package declares `~7.23.0` until the upgrade is made on purpose. 7.25.0 is out too and was not tried with the 2026-12-15 npm updates: moving off 7.23 is still this investigation, not a bump

**Revisit when:** Upgrading Milkdown. Then move the lockfile to 7.24, run the harness's editor specs (round trip, merge refusal, paste) and the template's, and find whether 7.24 now saves that list as written (a refusal no longer needed: change the spec's case) or saves it changed (keep the refusal and find why it's gone)
