# Cloud sessions' `npm install` rewrites `package-lock.json`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Cloud sessions' `npm install` rewrites `package-lock.json`.** In a Claude Code cloud session, `npm install` (the start hook, or a gate) adds 26 `"peer": true` lines to the committed lockfile on npm 10.9.4 (seen 2026-10-25 on `main` at 4.30.0), so the tree is dirty after every install and the session's stop hook flags it. Discarding it (`git checkout package-lock.json`) is safe; it was never a real change. Cause not investigated; inferred to be a difference between the npm that wrote the lock and the one in the cloud image

**Revisit when:** Someone commits that churn by mistake, or it makes a gate or the stop hook fail. Then find which npm writes the lock, and either regenerate it with that version or have the session hook `git checkout package-lock.json` after installing
