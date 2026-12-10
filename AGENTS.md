# Working in the ui-foundation repo

This repo ships three things under one version: the npm package
**`@tristan2828/ui-foundation`** (`packages/ui-foundation/`), which holds
everything apps share; the pip package **`ui-foundation-backend`**
(`packages/backend-foundation/`), the backend's shared layer; and **the
template** (`template/`), the app every new app starts as. Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) at
the start of every session, then [`docs/DEFERRED.md`](docs/DEFERRED.md) (the
direction and the queue) and any open item in
[`docs/BLOCKERS.md`](docs/BLOCKERS.md).

## The rules

- **`template/` is an app.** Everything in the package's app rules
  ([`packages/ui-foundation/conventions/AGENTS.md`](packages/ui-foundation/conventions/AGENTS.md),
  synced into `template/AGENTS.md`) applies there exactly as in any app:
  the Hard Rules, the required states, kebab-case, the entity playbook.
- **The package follows the same Hard Rules from the inside.** Semantic
  tokens only, shadcn before hand-rolling (`npx shadcn@4.23.0 add <name>`
  run inside `packages/ui-foundation/`), no fetch outside `src/api/transport/`,
  and only the gateway modules may call it. `auth-provider.tsx` (with its
  `session.ts`) is the only file that knows how auth works. No hand-written
  API types: the package's come from `openapi/foundation.yaml`
  (`npm run gen:api` in the package).
  Each is enforced by the package's own lint, tsc and codegen diff.
- **Everything the package exports is a contract with every app.** Prefer
  additive changes: a new optional prop, a new export. A breaking change
  (a removed or renamed export, a changed prop, a changed synced file an
  app relies on, a `ui-foundation-backend` change that needs a migration
  an app must copy) needs a major version bump in
  `packages/ui-foundation/package.json`, a `CHANGELOG.md` entry and upgrade
  steps in `docs/consuming.md`. Then stop and let the developer decide
  (`docs/OPERATOR.md` "Versions").
- **Conventions are edited in the package, never in the template.**
  `template/AGENTS.md`'s foundation block, `template/docs/foundation/` and
  the template's `.claude/`/`.codex/` agent files are written by `sync`.
  Edit `packages/ui-foundation/conventions/`, run `npm run sync`, and
  commit both. `verify` fails if they differ.
- **Comments and the shipped conventions say what is true now.** No
  release tags ("(4.105)", "since 4.98"), review or finding IDs, issue or
  PR numbers, decision dates or "before 4.x" history in a code comment or
  in `packages/ui-foundation/conventions/`: `git blame` and `CHANGELOG.md`
  hold those. Naming a doc's section or a numbered pattern ("cell pattern
  18") is fine. `CHANGELOG.md`, `docs/DEFERRED.md` and `docs/consuming.md`'s
  upgrade sections are about versions and keep them. The package's
  `verify:fast` refuses a new one (`scripts/check-comment-rule.mjs`); the
  ones there before it are listed in its baseline, which only shrinks.
- **Two tracks** ([`docs/DEFERRED.md`](docs/DEFERRED.md) "Direction"):
  design language (tokens, tones, variants, cell patterns, typography,
  density) grows freely, with axe contrast coverage in both themes.
  Structure (composites, props, exports, backend, auth, infrastructure) is
  built against a real app's need, not in advance.
- **Dependencies:** the package's allowlist is
  `packages/ui-foundation/deps-allowlist.json`, the template's (every new
  app's) is `template/deps-allowlist.json`. Never add a dependency that
  isn't listed. Write the case in `docs/BLOCKERS.md` and stop. Pinned tool
  versions are in the template's `tools`; never `@latest`.
- **Never hand-tag, hand-publish or run `release.yml`.** The recoveries
  in `docs/ARCHITECTURE.md` "Releasing" that tag or run a workflow by hand
  are the developer's: an agent that meets one stops and says so. A merge
  to `main` that bumps the version in `packages/ui-foundation/package.json`
  publishes the release to npm with no further review
  (`docs/ARCHITECTURE.md` "Releasing"), so
  the PR's checks are the last gate before every app. Open a PR for every
  change. Bump the version (and the backend package's to match) in the PR
  that finishes a feature or carries a fix an app needs now, with its
  `CHANGELOG.md` entry; a PR that's one step of a larger piece doesn't
  bump, and goes out with the one that does. When several PRs that touch
  the same shared lines (the CHANGELOG, doc indexes, the harness spec
  list) are green at once, they go out as one release PR, merged once
  (`docs/ARCHITECTURE.md` "Releasing").

## Scope and stopping

- Do the task you were given. Its tests, its docs and anything it breaks
  are part of it; a refactor or a feature nobody asked for is not. Ideas
  beyond the task go in `docs/DEFERRED.md`, not in code.
- A task is done when `npm run verify` (root) passes: the package's gate,
  then the template's against the package as built. Backend changes also
  need `npm run verify:backend`, and `template/scripts/check-backend-postgres.sh`
  if Docker is available. The table in `docs/ARCHITECTURE.md` "Verification"
  says what each gate covers.
- If verify can't pass without breaking a rule, an instruction conflicts
  with current library docs, or the change would exceed the task's scope:
  stop. In a chat with the developer, ask them; working alone, write
  `docs/BLOCKERS.md` (what, why, what you tried).
- **Never put a question or a decision for the developer in a PR
  description or a PR comment.** The developer doesn't read PRs, so
  anything left there is never seen. This holds even when a task brief says
  to write questions in the PR. Working alone, a question goes in
  `docs/BLOCKERS.md`, in the same PR, whether it stops the work or you went
  ahead with a default the developer may want to change. Say which: "Blocked:
  needs X", or "Went ahead with A; B instead would mean Y". The developer
  removes the item once it's answered.
- A new check counts only after a negative control: break the thing, watch
  it fail, restore it.

## At the end of a session

There are no per-session log files. Whatever the next session needs to
know goes where it will be read:

- **What changed and why**, including anything that deviated from the task
  and what was found along the way: the PR description or commit message.
  Not a question or a decision: those go in `docs/BLOCKERS.md` (above).
- **What's left:** `docs/DEFERRED.md` (remove rows that shipped, add new
  ones with a revisit condition; each row is one line there and its own
  file in `docs/deferred/`) and `docs/BLOCKERS.md`.
- **What apps must do to upgrade**, for a notable release: `CHANGELOG.md`.
- **Anything that changes how the repo works:** `docs/ARCHITECTURE.md`.

## Commands

```bash
npm install                 # installs every workspace and builds the package
npm run dev                 # builds the package, then the template on :5180 (mock API)
npm run harness             # the package's fixtures, every component state, on :6180
npm run verify:fast         # package + template gates, no browsers
npm run verify              # everything, including the fixtures harness and Playwright
npm run sync                # rebuild the package and re-sync conventions into template/
npm run verify:backend      # the template's reference backend (mypy, pytest, spec conformance)
bash scripts/consume-test.sh --install-only   # a fresh app from the packed tarball (commit first)
```

After changing package source, `npm run build` (or any of the above)
before running the template's own tools directly. The template imports the
package's built `dist/`, the same way every app does.
