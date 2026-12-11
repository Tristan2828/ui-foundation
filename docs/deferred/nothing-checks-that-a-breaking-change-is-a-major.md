# Nothing checks that a breaking change is a major

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Nothing checks that a breaking change is a major** (the December 2026 review, read at `57760ee`, "Docs and conventions", R: the one rule of its "Rules with no enforcer" still without a check). The repo's `AGENTS.md` says a removed or renamed export, a changed prop or a changed synced file needs a major bump; only review holds it. The others shipped: the comment rule (`check-comment-rule.mjs`), a spec in `testMatch`, the tool pins and `@latest` (`check-repo-rules.mjs`), and database comments, which CI's backend job checks against Postgres on every PR (`template/scripts/check-backend-live.sh` runs `check_db_comments.py`). A check here needs the published surface to compare against: the last release's `.d.ts` diffed against this build's, which takes an API-report tool (API Extractor or similar, not on `deps-allowlist.json`). A hand-rolled diff of export names against the last tag would catch a removed export but not a changed prop, and CI's checkout would need the tags fetched.

**Revisit when:** A breaking change ships in a minor or a patch, or the developer allowlists an API-report tool. Then a gate comparing the build's declarations to the last tag's, failing unless the version's major moved, with a negative control
