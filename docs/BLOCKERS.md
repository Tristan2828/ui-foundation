# Blockers

Open items that couldn't be resolved within a session's scope, or that
need a decision or an action only the developer can take
([`OPERATOR.md`](OPERATOR.md)). An item is removed once it's resolved: this
file is a queue, not a log.

This is the only place a question for the developer goes, never a PR
(`AGENTS.md` "Scope and stopping").

## Open

- **Release guards only the developer can set** (the December 2026
  review, [`REVIEW-2026-12.md`](REVIEW-2026-12.md) "Fix first" 1).
  Blocked: needs each of these, in GitHub's, npm's and PyPI's settings.
  The workflow's own guard (plan step 1) doesn't wait for them.
  - A GitHub environment `release`, limited to the `main` branch. Then
    step 1 names it on both publish jobs.
  - That environment named in npm's and PyPI's trusted publishers, so a
    run from another ref can't publish even with an edited workflow.
  - Branch protection applied to admins too. Today a direct push, or
    `gh pr merge --admin`, skips the pull request and all three checks.
  - A ruleset on `v*` tags, so a release's tag can't be moved or added.
- **Does the template ship with sign-up on?** (the same review, "Fix
  first" 4.) Plan step 5 goes ahead either way: a limit on register and
  a deploy-checklist step. Leaving `register_router` out of the template
  instead would mean a new app has no sign-up until it adds the router,
  the path in its contract and `LoginRoute`'s `registerPath`.
- **A reviewer for `.github/` only?** (the same review, "Fix first" 9.)
  A PR that edits `verify.yml` or `docs-only.sh` is judged by its own
  copy. Plan step 2 goes ahead without one. A `CODEOWNERS` entry with a
  required review instead would mean `main` no longer merges with no
  reviewer for those paths.

- **Dependencies' own decisions** (the same review, plan step 10). Went
  ahead with each:
  - The Python lock is the repo's only, at
    `packages/backend-foundation/requirements-lock.txt`: CI installs with
    it and `verify:backend` checks the venv against it. An app gets no
    lock. Shipping one in the template instead would mean every app keeps
    it current on each upgrade (a step in `docs/consuming.md`'s recipe).
  - `shadcn` is now a devDependency of the package, its CSS a checked
    copy in `styles/shadcn.css`. An app that ran `npx shadcn` through the
    package's copy still has its own (the template's devDependencies), and
    `npx shadcn@4.23.0` fetches one anyway. Keeping it a dependency would
    keep `cross-spawn` and the CLI's tree in every app's production install.
  - `check-deps` refuses an alias, a git, URL or path spec and a dist-tag
    in apps too (the CLI is shared). An app with such a spec fails
    `verify:fast` after upgrading, by design. An app-only opt-out instead
    would mean a flag in the allowlist.
  - Dependabot covers npm, pip, Actions and `template/docker-compose.yml`.
    `verify.yml`'s `postgres:18` service isn't read by Dependabot and still
    moves by hand with the compose file.

- **`MarkedScale`'s own looks** (6.22.0; the spec named the props, the
  parts and the tokens, not these). Went ahead with each:
  - A mark's label is two lines, its value over its name; dropping to
    the value removes the name's line. One line ("16°C Heating on")
    instead would collide sooner and drop names on more scales.
  - "Under 480px" is the scale's own width (a container query), so a
    narrow card on a laptop drops names too. The window's width instead
    would keep names in a narrow card, where they collide and drop anyway.
  - A value that would still overlap the one before it (marks very
    close, or many on a phone) is left out, its tick kept and still read
    from the hidden list. Overlapping values instead would stay on screen
    but unreadable.
  - Two optional props past the spec's: `band.label` names the band in
    the hidden list (default "Band"), and `emptyText` is what no value
    reads as (default "No value"). With no value it is an image named
    "label: emptyText", since a meter must have a value.
  - The value is shown over the pin in caption type, semibold.
  - The track is `muted`, as the spec says: in the light theme it is
    faint on a card. `border` instead would read more clearly.

- **Quick Jot's own decisions** (from its plan; the app is its own repo,
  so they're recorded here). Went ahead with each:
  - Name and folder `quick-jot` in `C:\Repos`. Renaming means the
    folder, `package.json`, `pwa()`, the tab storage key, the image and
    the database.
  - A tab's given name is the note's, not the device's: it shows on
    every device and in All Notes, and search finds it. Names per device
    instead would mean no field and no search by name.
  - No sign-up page, and public sign-up removed from its backend.
  - AI chats (MCP) off in its stack. Turning them on is
    `MCP_ENABLED "true"` and `MCP_PUBLIC_URL` in
    `deploy/unraid/compose.yml`.
  - Closing an empty note (no words, no name) deletes it, soft, with no
    toast.
  - Blank lines typed for spacing are not kept (`DEFERRED.md`); tabs
    stay app code until a second app wants a strip of open records.
  - Its phone checks run at 393 px; Pixel 7's own 412 px would be a
    slightly less strict check.

- **Print Notes on a real phone** ([#364](https://github.com/Tristan2828/ui-foundation/pull/364), 4.124.1).
  Blocked: needs someone to try Print Notes on Android Chrome and iOS
  Safari. The fix, which ignores an `afterprint` that fires early when
  `print()` returns in under a second, was worked out from the reported
  behaviour and the code. No real device has run it. If it still prints the
  whole page there, the next step is the `focus`/`visibilitychange` signals
  the fix left out. Since 6.4.0 the same code is `PrintNotes`, which Quick
  Jot's Print uses too, so a try of either covers both.

- **Ctrl/Cmd+S saves now in every autosaving value** (4.152, found by
  Quick Jot). Went ahead with it for every app: in an
  autosaving or always-editable value, Ctrl/Cmd+S saves at once, stays
  open, and the browser's Save Page dialog never opens. Leaving the key
  to the browser instead would mean a value that saves itself shows the
  dialog to anyone who presses it by habit.
- **Leading spaces are trimmed on save in every app** (4.152, found by
  Quick Jot). Went ahead with it: spaces at a paragraph's or heading's
  start (and a line's after a hard break) are not saved, as trailing
  ones already weren't; an indent typed shows until the note is next
  opened. Keeping them would mean writing `&#x20;` (what was saved
  before) or a form that reads back as a code block.
- **`autoFocus="end"` on a note ending in a folded section** (4.152). Went
  ahead with the caret at the end of that section's heading, the section
  left folded (typing goes into the heading). Opening the section and
  putting the caret after its last words instead would mean every open
  of such a note unfolds it, on every device that shares the fold.
- **Focusing an editor again is a `focusKey` prop** (4.152, asked for by
  the Quick Jot app). Went ahead with a prop the app bumps as a tab comes
  to the front, not a ref handle: it needs no forwarded ref through
  RichTextEditor's lazy load. A handle (`ref.current.focus()`) instead
  would mean a `ref` prop on RichTextEditor and the editor's view reached
  through it.
