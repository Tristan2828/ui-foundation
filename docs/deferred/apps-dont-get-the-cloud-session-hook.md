# Apps don't get the cloud session hook

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Apps don't get the cloud session hook.** This repo's `.claude/hooks/session-start.sh` (npm install, the backend venv, the Playwright browser mapping) lives at the root, outside what `sync` writes, so an app worked on in a Claude Code cloud session hits the same browser-revision gap

**Revisit when:** An app is worked on in a cloud session and its `verify` fails on missing browsers. Then decide whether `sync` writes the hook into `.claude/` (it already owns the agent files there) or `docs/create-an-app.md` says how to add it
