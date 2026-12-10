# Blockers

Open items that couldn't be resolved within a session's scope, or that
need a decision or an action only the developer can take
([`OPERATOR.md`](OPERATOR.md)). An item is removed once it's resolved: this
file is a queue, not a log.

This is the only place a question for the developer goes, never a PR
(`AGENTS.md` "Scope and stopping").

## Open

- **Markdown improvements (the 2026-12-09 Markdown review, #579 to
  #584): two skipped, three defaults taken.**
  - Blocked: needs the review's Q1. `headingFrom="text"` as the default
    (#579) changes the element of headings in text that starts below
    `#`, so it wasn't built. The additive alternative would be a
    `headingFrom` default an app sets once (a provider), which still
    leaves every app to opt in.
  - Blocked: needs a decision on #581, ticking task boxes in every
    section with an `edit.markdown` editor. On by default is what the
    issue asks, and changes what existing notes sections do (a box that
    was a picture saves on a click); the review leaves "is ticking on by
    default what a notes section wants?" to the developer, and EntityView
    is in another lane tonight. The additive alternative would be an
    opt-in (an `edit.markdown` option, or a section flag) that hands the
    editor's save to the section's `<Markdown>` as `onTasksChange`.
  - Went ahead with links into the app (#580) as an opt-in prop,
    `appLinks` (default `false`): a path or an address on the page's own
    origin opens in this tab through the router. Making it the default
    instead would change what every app's relative links do.
  - Went ahead with a range (#583) being an en dash between two
    non-spaces, or a hyphen between two digits, kept from wrapping by a
    `white-space: nowrap` span round the dash and its neighbours (no word
    joiner, so a copied range is what was written). A hyphen between
    letters (`well-known`) and an em dash still wrap. Homebase's own
    `keepRanges` takes any dash between non-spaces; matching it instead
    would keep long hyphenated words from wrapping in a narrow cell.
  - Went ahead with single tildes (#584) read as words everywhere: the
    renderer, the editor, and the helpers that find tasks, folds and
    headings (`src/lib/markdown-gfm.ts`), and the editor's typed rule
    strikes only on `~~`. A note that relied on `~words~` striking
    through now shows its tildes. Keeping single tildes would keep
    `2~3 to 5~6` struck through.

- **Editing in place and tables: defaults step 13 went ahead with**
  (the December 2026 review, "The package: tables, views and editing in
  place"). Went ahead with each of these; none changes an export.
  - A refetch that fails after the record or rows have loaded keeps them
    on screen with the error above them. A `notfound` still replaces the
    record with "Not found" (it's gone, nothing typed could save). Keeping
    the record on a 404 too would mean an open draft stays visible over a
    record that no longer exists.
  - In a panel-only table, only the row's first link, if it's to a page
    of this app, picks the row; every other link is followed. Marking the
    title link explicitly instead would mean a new column option.
  - Shift+click on a sort now sorts by that column alone (multi-sort is
    off: the API's `sort` is one field). An app with an API that takes
    several would need a new prop to turn it back on.
  - Not done: two URL-state tables on one route still share `page` and
    `sort`. Fixing it needs a new `useTableUrlState` option (a prefix for
    its params), built when an app has two such tables on one page.
  - Not done: the review's two P findings (a table in a record dialog
    dropping the dialog; the search box's caret). Neither was reproduced.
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
- **A backend migration an app must copy is now a major** (the same
  review, "Fix first" 3; plan step 4). Went ahead with the review's fix
  in `AGENTS.md` "The rules": it joins the list of breaking changes, so
  the next one bumps the major, as 6.3, 6.11, 6.13 and 6.16 would have.
  Keeping such releases minor instead would rely on the synced upgrade
  recipe alone (it now has every app read each skipped `CHANGELOG.md`
  entry and copy the migrations it names).

- **`/testing`'s `test` fails on page errors by default** (plan step 11,
  [`REVIEW-2026-12.md`](REVIEW-2026-12.md) "The safety net"). Went ahead
  with `pageErrors: 'fail'` as the default, like `mswBypass`: an app's
  test whose page throws or logs a `console.error` turns red on the
  upgrade, and the app fixes the error or allows it by its text
  (`test.use({ pageErrors: { allow: [/…/] } })`). Defaulting to `'allow'`
  instead would keep the release quietly additive, but no existing app
  would get the check until it opts in.

- **Saves waiting when another save of the record hits a conflict**
  (plan step 3, `useRecordUpdate` with `withVersion`). Went ahead with:
  each is sent on the version it was made on, so it's refused too and its
  field asks Keep Mine or Show Saved; a Keep Mine pressed after the
  conflict shows is sent on the newer version. Sending the waiting saves
  on the newer version instead would mean fewer conflicts shown, but a
  change made before the conflict could overwrite the other writer's
  value of that field with no one choosing to.
- **A push service's 400, 401 and 403 delete the subscription** (plan
  step 7, `push.GONE_STATUSES`). Went ahead with: they count as gone, as
  404 and 410 do, since the same request gets the same answer every time
  (a subscription made with another VAPID key, most often), and the
  device leaves the account's Devices list until reminders are allowed
  on it again. Keeping them instead would mean a failed send per device on
  every reminder for good; telling a bad subscription from a fault of the
  backend's own (a VAPID token every service refuses) would need a
  failure count per subscription, a new column and migration.

- **The schedule walk is our own; `rrule` and python-dateutil stay
  installed** (the same review, "Fix first" 7, plan step 8). Went ahead
  with a day walk written out in `lib/recurrence.ts` and
  `foundation_backend.recurrence`: neither library can stop a walk that
  finds nothing (both run to the year 9999), and starting near `after`
  needs the same control. Both libraries are now only the tests'
  reference (each suite compares 300 random rules), yet stay runtime
  dependencies (npm `rrule` in the package, `python-dateutil` in the
  backend package), so no dependency changed in a patch. Moving them to
  dev dependencies would drop them from every app's install; an app
  that imports either itself would then need its own.
- **A typed rule keeps the field's start; a cleared field too** (the
  same review, plan step 8). Went ahead with `RecurrenceField` keeping
  the last start it read or was given while the value is none, also
  after the box is emptied, so a rule retyped from scratch keeps the
  old start. A reset from outside (the value set to none by the form)
  clears it. Starting from today after an emptied box instead would
  mean a schedule started last year moves to today when retyped.
- **A pasted `javascript:0;…` link is saved as `https://javascript:0;…`**
  (the same review, "Fix first" 8, plan step 9). Went ahead with paste
  storing what `linkHref` returns, as asked: the address can't run code,
  but it reads oddly. Changing `linkHref` instead, so a scheme followed by
  a digit is refused (a link that loses its link, as `javascript:alert(1)`
  does), would also refuse `localhost:3000` typed without `http://` in
  the link box and link cells.

- **`scrub` cuts from `DETAIL:`, `HINT:` or `CONTEXT:` wherever a word
  starts** (the same review, "Fix first" 5, plan step 6). Went ahead with
  the safer side: a browser error whose message happens to hold `HINT:`
  loses the rest of its message too. Cutting only at a line's start
  instead would keep those messages whole, but a driver that puts the
  detail on the same line would leak its row values again.

- **OAuth and the auth lows: what went ahead, and what waits for a
  major** (the same review, plan step 16). Went ahead with:
  - A refresh token is `<chain>.<random>`, and `oauth_grants.previous_refresh_hash`
    now holds the chain's hash, so any earlier token of a connection ends
    it. No migration, but the column's database comment (migration 0011)
    still describes the old meaning until a later migration rewrites it.
    A new column instead would be a migration apps copy, so a major.
  - `/oauth/authorize` never redirects a malformed request: it shows a
    page. RFC 6749 says to redirect most of those errors to the chat;
    keeping that would keep the open redirect, since registration is
    open (RFC 9700 4.11.2 allows the page).
  - Cross-site writes carrying the sign-in cookie are refused by
    `SecurityHeadersMiddleware`, read from `Sec-Fetch-Site`, not `Origin`:
    no host to compare, so a proxy that rewrites `Host` can't break it.
    A browser without the header (none current) gets SameSite=Lax alone.
    An app whose pages are on another origin than its API needs
    `cross_site_writes=True`.
  - `set_password.py`'s cap is `PASSWORD_MAX_LENGTH`, the API's.

  Blocked until a major, each breaking for apps:
  - The `__Host-` cookie prefix: renaming `session_id` signs every user
    out once, needs `Secure` (so `COOKIE_SECURE=true` even on local
    http), and breaks an app's tests that set the cookie by name.
  - `form-action 'self'` in the app's default policy: every app's
    `backend/tests/test_security_headers.py` fails until it updates
    `e2e/content-security-policy.txt`. The OAuth pages have it now; an
    app can opt in today with `csp_extra={"form-action": ["'self'"]}`.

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

- **Signing out drops this device's push subscription; an expiry
  doesn't** (the same review, plan step 12). Went ahead with each:
  - Only a deliberate Log Out unsubscribes the browser and removes the
    device from the account. When a session expires and someone else
    signs in on the device, the first person's subscription stays and
    their reminders still arrive there. Dropping it on every session
    change instead would mean a person's own phone silently stops getting
    reminders after an ordinary expiry, until they turn them on again.
  - A 2xx whose body is empty or not JSON is now a network error. An
    app endpoint that answers 200 or 201 with no body must answer 204
    instead (named in the release's `CHANGELOG.md` entry).
  - The session's rules are in `src/auth/session.ts`, beside
    `auth-provider.tsx`, so they're unit tested in node; the lint rule
    that keeps other code away from `auth-provider` covers it too. One
    file instead would mean exporting a function from a component file
    (fast refresh's lint rule) and no unit test.

- **Step 15's lows left for later** (the December 2026 review, "The
  package: shell, dates, pickers, charts"). Went ahead with plan step 15
  fixing the non-finite y, the multi-line chart's target label and
  SpinWheel's mid-spin result, and leaving these, each more than a small
  fix: the emoji field's ~1,900 tab stops (a roving tab stop through the
  grid), the TS and Python recurrence engines' `COUNT` digits and `times`
  cap (a decision on one rule for both, in both packages),
  `performance.now()` during device sleep (needs a phone to test), and
  localStorage keys per app and per user (a key change every app's saved
  choices move across). Also left: "Every month" done on 31 January is
  next due 31 March, which is RFC-faithful; changing it is a decision on
  what the rule means. Fixing any of these instead would mean a row in
  `DEFERRED.md` or its own step.
