# Full local runs flake under load, and the template's two-writers specs on the phone project

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Full local runs flake under load, and the template's two-writers specs on the phone project.** With other sessions' browsers running, the package gate fails different tests each run, nearly all 30s timeouts (a page or story not up), every one passing alone. `widget-edit-in-place.spec.ts` "Keep Mine" and "Show Saved" on `mobile-chrome` fail now and then in a full `npm run verify -w template`, and in a Claude Code cloud session "Show Saved" never settles ("element is not stable"). CI passes

**Revisit when:** A full run fails like this with nothing else running, or one of the two fails on CI. Then fewer workers (`PW_WORKERS`, `ARCHITECTURE.md` "Verification"), or a harness per worktree on its own port; for the two-writers specs, run them with `--repeat-each` on `main`, and look at what the phone layout changes in the conflict prompt's timing
