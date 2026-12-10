# Blockers

Open items that couldn't be resolved within a session's scope, or that
need a decision or an action only the developer can take
([`OPERATOR.md`](OPERATOR.md)). An item is removed once it's resolved: this
file is a queue, not a log.

This is the only place a question for the developer goes, never a PR
(`AGENTS.md` "Scope and stopping").

## Open

- **OverviewPage: a tile with no value** (#558, the improvement review
  `docs/reviews/2026-12-09-widget-card-overview-improvements.md` I4).
  Blocked: needs a look, picked on an options page: the part's `line` in
  the tile's value slot, or a quieter line under the title.
- **OverviewPage's long tile values: went ahead with shrink-to-fit**
  (Homebase's "OverviewPage tile values truncate at laptop width",
  roadmap 675). Reproduced in the harness (`app-overviewpage--money-values`
  beside a 16rem sidebar): "$1,240,330.12" and "3 of 6 collected" were cut
  at 1280 and 1456px in 170px tiles. Went ahead with a value that doesn't
  fit stepping its size down, to 70% of the numeric type at most (cut only
  past that); a value that fits keeps its size. A compact format
  ("$1.24M") instead would mean the app formats its own numbers short,
  or a new prop, and the full figure only in the detail.
- **MultiPick's picked chip edge** (#552, shipped in 6.28.0): the
  picked chip's edge is the foreground colour, the unpicked one's the
  soft line. Blocked: the developer picks on the phase 2 options page
  (keep it or an alternative).
- **ImageField's improvements: defaults taken** (the ImageField review,
  issues #623 to #625). Went ahead with each:
  - The view side (#625) is its first step only: `viewFor(id)` makes the
    thumbnail open the photo in ImageViewer. Blocked for the rest (a
    view's photo tile that adds one when empty and replaces in its edit):
    needs homebase's item and print views to build it against.
- **An inline value's pencil taking no room at rest** (#641, the
  improvement review `docs/reviews/2026-12-09-editable-value-improvements.md`
  I3). Blocked: needs a look, picked on an options page: the pencil
  overlaying the space after the value at rest, with nothing beside it
  moving on hover.
- **ErrorState and PartEmpty's line size** (#547, the improvement review
  `docs/reviews/2026-12-09-error-state-part-empty-improvements.md` I3 and
  I4). Blocked: needs a look, picked on an options page, for one quiet
  line shared by a section's empty (`PartEmpty size="line"`) and a
  section's failed load (`ErrorState size="line"`), before the playbook
  can name them. The design-language fault the review found with it
  (`empty={{ text?, action }}`) is fixed.
- **FactList: what the review's items went ahead with, and the one
  skipped** ([`reviews/2026-12-09-fact-list-improvements.md`](reviews/2026-12-09-fact-list-improvements.md)).
  - Blocked: needs a look: #567 (a state on an item's mark, the mark
    tinted or replaced by a StatusMark). The review asks for an options
    page in both themes and every palette first; not built.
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
- **Release guards only the developer can set** (the December 2026
  review, `REVIEW-2026-12.md`, now in git history, "Fix first" 1).
  Blocked: needs each of these, in GitHub's, npm's and PyPI's settings.
  The workflow's own guard (plan step 1) doesn't wait for them.
  - A GitHub environment `release`, limited to the `main` branch. Then
    step 1 names it on both publish jobs.
  - That environment named in npm's and PyPI's trusted publishers, so a
    run from another ref can't publish even with an edited workflow.
  - Branch protection applied to admins too. Today a direct push, or
    `gh pr merge --admin`, skips the pull request and all three checks.
  - A ruleset on `v*` tags, so a release's tag can't be moved or added.
- **A backend migration an app must copy is now a major** (the same
  review, "Fix first" 3; plan step 4). Went ahead with the review's fix
  in `AGENTS.md` "The rules": it joins the list of breaking changes, so
  the next one bumps the major, as 6.3, 6.11, 6.13 and 6.16 would have.
  Keeping such releases minor instead would rely on the synced upgrade
  recipe alone (it now has every app read each skipped `CHANGELOG.md`
  entry and copy the migrations it names).
- **The auth changes that wait for a major** (the December 2026
  review, plan step 16).
  - The `__Host-` cookie prefix: renaming `session_id` signs every user
    out once, needs `Secure` (so `COOKIE_SECURE=true` even on local
    http), and breaks an app's tests that set the cookie by name.
  - `form-action 'self'` in the app's default policy: every app's
    `backend/tests/test_security_headers.py` fails until it updates
    `e2e/content-security-policy.txt`. The OAuth pages have it now; an
    app can opt in today with `csp_extra={"form-action": ["'self'"]}`.
- **`MarkedScale`'s track on a light card** (6.22.0).
  - The track is `muted`, as the spec says: in the light theme it is
    faint on a card. `border` instead would read more clearly. Blocked: the developer's
    pick (phase 3, D17).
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
- **Signing out drops this device's push subscription; an expiry
  doesn't** (the same review, plan step 12). Went ahead with each:
  - Only a deliberate Log Out unsubscribes the browser and removes the
    device from the account. When a session expires and someone else
    signs in on the device, the first person's subscription stays and
    their reminders still arrive there. Dropping it on every session
    change instead would mean a person's own phone silently stops getting
    reminders after an ordinary expiry, until they turn them on again. Blocked: the developer's pick
    (phase 3, D4).
- **AppShell edge to edge on a phone** (the AppShell review, #631).
  Blocked: needs the template's `index.html` (`viewport-fit=cover`), which
  this lane was told to leave alone while review step 14 works in
  `template/`, and a real iPhone, in landscape and as a home-screen app,
  before and after. The shell's header and sidebar-sheet insets wait with
  it: without `viewport-fit=cover` every inset is zero, so nothing could
  check them.
- **Board's saving mark on a card** (the Board review, #533). Went ahead
  with `onMove` returning the save's promise (over an `isSaving`
  predicate): the board then knows when a save settles and announces a
  refusal. While it saves the card is `aria-busy` and `renderCard` gets
  `{ saving }`, but the board draws no mark of its own. Blocked: needs the
  developer's look at the mark on a card (the review's "Needs a look"):
  where it sits and what it is (the foundation's `Saving`, a dimmed card).
  Until then an app draws its own from `saving`.
- **Quick picks on days ahead, and the raw date lint** (the DateField
  review, #660 and #661). Went ahead with each:
  - The plan template asks whether each date is ahead or past, and the
    playbook gives a day ahead `quickPicks`. The review's question, whether
    Homebase left them off its due, review and start days on purpose, is
    unanswered: if so, the rule is a default an app can still drop. Blocked: the developer's
    answer (phase 3, F4).
- **"Every month" done on 31 January is next due 31 March** (the
  December 2026 review, "The package: shell, dates, pickers, charts").
  Plan step 15 left it as it is: RFC 5545 skips a month with no 31st,
  and both engines agree. Changing it (to the month's last day, say) is a
  decision on what the rule means, in both packages. Step 15's other
  lows are `DEFERRED.md` rows.
- **ListHeader improvements: what the group left** (the ListHeader
  review, [`reviews/2026-12-09-list-header-improvements.md`](reviews/2026-12-09-list-header-improvements.md)).
  - Blocked: #613 (the title, ⋯ and New on one row on a phone) needs a
    look: New shrinking to its icon or the title wrapping first, picked
    on an options page.
- **DataTable improvements: what the first group left** (the DataTable
  review, [`reviews/2026-12-09-data-table-improvements.md`](reviews/2026-12-09-data-table-improvements.md)).
  - Blocked: #601 (I6, columns hold their width while a search narrows
    the rows) needs a look. Its direction is either of two behaviours
    (keep the widths the loaded rows set, or give the frame a floor), to
    be picked on an options page and confirmed on a framed homebase list.
  - Blocked: #603's I8 (a quieter small-caps look for group headings)
    needs a look: it's a named variant to pick by eye in both themes. Its
    I7 half, `stickyToolbar`, is built.
- **Reading a value off a chart by pointer, touch or keys** (the
  2026-12-09 charts review, #576). Blocked: needs a look. The issue says
  so itself: the rule drawn at the point, and where the readout sits on
  the plot's plate (over the line, at the plot's top, beside the
  legend), on LineChart, MultiLineChart and StackedAreaChart. The
  behaviour (one Tab stop, Left/Right/Home/End, touch that follows the
  finger, a polite announcement, Escape back to the mark) is additive
  once the look is picked; an options page of two or three readout
  places in both themes would settle it.
- **FilterBar improvements: what the group left** (the FilterBar
  review, [`reviews/2026-12-09-filter-bar-improvements.md`](reviews/2026-12-09-filter-bar-improvements.md)).
  - Blocked: #619 (filters make their own chips, Clear and Clear All)
    needs its approach settled on a homebase list first, as the issue
    says. Two questions a prototype answers that the package can't: on a
    phone every filter sits in the Filters sheet, which isn't mounted
    while closed, so controls that register their chips there have none
    to show until it's opened (rendering each control a second time,
    hidden, only to register is one way round); and a Clear built from
    each control's own clear is one URL update per filter, which a
    memory router drops all but the last of (`useTableUrlState`'s
    one-update rule), so the bar would need the list's `setFilters`.
