# Blockers

Open items that couldn't be resolved within a session's scope, or that
need a decision or an action only the developer can take
([`OPERATOR.md`](OPERATOR.md)). An item is removed once it's resolved: this
file is a queue, not a log.

This is the only place a question for the developer goes, never a PR
(`AGENTS.md` "Scope and stopping").

## Open

- **A month day a month doesn't have: defaults taken** (the developer's
  decision that monthly on the 31st falls on a short month's last day,
  in `lib/recurrence.ts` and `foundation_backend.recurrence`). Went ahead
  with each:
  - Every positive month day, not only a monthly rule's start day:
    BYMONTHDAY too, since the recurrence field's "Monthly on the 31st"
    and "Yearly on Feb 29" write `BYMONTHDAY=31` and
    `BYMONTH=2;BYMONTHDAY=29`. It holds for any FREQ (a daily rule with
    BYMONTHDAY=31 falls on the 30th in a 30-day month), and two days that
    land on one (`BYMONTHDAY=30,31` in February) fall once. Only the
    start day instead would mean the field's own rules still skip
    February, and a rule written two ways (`FREQ=MONTHLY` from the 31st,
    `FREQ=MONTHLY;BYMONTHDAY=31`) falls on different days.
  - A day counted from the end past a month's start (`BYMONTHDAY=-31`
    in February) still skips the month. Its first day instead would mean
    "31st to last day" falls on 1 February, which nobody writes; no
    screen writes those days.
  - A yearly rule on Feb 30 (`BYMONTH=2;BYMONTHDAY=30`) is now accepted
    and falls on February's last day, where it was refused as never
    falling; Feb -30 is refused instead. Refusing day numbers past their
    month instead would mean a check of its own on both sides.
  - The 5th weekday (`5FR`) a month doesn't have still skips the month:
    the decision was about month days. Its month's last such weekday
    instead would mean a second change to both engines.
  - `formatRecurrence` and the phrase still say "the 31st" ("Every month
    on the 31st"), read as most calendars mean it. "on the 31st (or the
    last day)" instead would mean longer words on every such rule, and a
    phrase that reads them back.
  - The library comparisons (npm `rrule`, python-dateutil) add, to the
    library's days, the rule's own days with `BYMONTHDAY=-1` in the
    months shorter than its longest positive month day: exactly the days
    the change adds. Rules with such a day stay in the comparison.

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
- **WidgetCard's `query`: defaults went ahead with** (#554). With a
  query and no `isEmpty`, a card is empty when its data is a page with no
  `items` or an empty list. Any other shape needs `isEmpty(data)`.
  `isLoading` and `isEmpty` became optional (they still win when given).
  A card given neither a query nor `isLoading` is loaded. Keeping them
  required instead would mean `query` couldn't stand alone.
- **MultiPick's improvements: defaults taken** (the MultiPick review,
  issues #550 to #553). Went ahead with each:
  - The chips alone are `filter={false}`, chosen by the app; no count
    turns the box off by itself. A count instead would mean a set that
    grows past it changes how the picker looks under the user.
  - A picked chip's edge is the foreground colour and an unpicked one's
    the soft line (`--border`, not `--input`, which is the text colour on
    Palm LCD): 6.79:1 or more apart in both themes and each palette
    (`fixtures-visual.spec.ts` "a picked chip stands out"). The review
    asked for the look to be picked on an options page; a solid fill
    instead would need the category glyphs re-checked on it, and a
    primary fill a 3:1 check of its own per palette.
  - `usePickerCreate` cancels an open form when a second Create comes
    (the first resolves `null`), and resolves `null` when the screen
    goes. Refusing the second Create instead would mean a picker whose
    Create does nothing while another picker's form is open. The
    package's own MultiPick fixture uses it; MultiReference's and
    ReferenceCombobox's fixtures still write their bridge.
  - The missing-save warning reads Vite's `import.meta.env.DEV`; under a
    bundler without it, it stays silent.
- **ImageField's improvements: defaults taken** (the ImageField review,
  issues #623 to #625). Went ahead with each:
  - A number id comes from the app's upload (`ImageUpload<number>`); the
    field hands back whatever type the upload gave, and takes the
    record's value as it is. The field can't tell a number from an empty
    value's type on its own. The template's gateway `uploadImage` still
    resolves a string id (the template has no ImageField); an
    `ImageUpload<number>` beside it is the playbook's recipe for now.
  - The view side (#625) is its first step only: `viewFor(id)` makes the
    thumbnail open the photo in ImageViewer. Blocked for the rest (a
    view's photo tile that adds one when empty and replaces in its edit):
    needs homebase's item and print views to build it against.
  - While a field uploads, EntityForm's and FormDialog's submit is
    disabled and reads "Waiting for Photo…" (the field's `noun`), and a
    submit by `requestSubmit` is ignored. The rich-text editor's uploads
    don't report to it yet (`DEFERRED.md`'s "an upload outlives no
    editor"). Leaving Save enabled and saving once the upload lands
    instead would mean a Save that answers seconds later.
- **An inline value's pencil taking no room at rest** (#641, the
  improvement review `docs/reviews/2026-12-09-editable-value-improvements.md`
  I3). Blocked: needs a look, picked on an options page: the pencil
  overlaying the space after the value at rest, with nothing beside it
  moving on hover.
- **formEdits, the new cells and an empty EditableValue: defaults went
  ahead with** (#639, #640, #642). Went ahead with each; all additive.
  - The new export is `formEdits` (not homebase's `recordEdits`), with
    `edit`, `preset`, `field` and `save`; app controls (a markdown note,
    a few picks) stay the app's through `edit`. A typed helper per kind
    (`text`, `choice`, `date`) instead would mean the package choosing
    each field's control.
  - A preset passed to `preset` keeps its own value and `isEqual`; only
    its rule and save become the form's.
  - An EditableValue whose children (or `shown`) are null, undefined,
    false or '' now reads as `EmptyText` (new `emptyLabel` for words).
    Before, it drew nothing. An app that wanted a blank there has nothing
    to click, so no opt-out was added.
- **The template's demo notes (#585): went ahead before #579 and #581
  are decided.** The widget's description now passes the props the
  playbook teaches today: `headingFrom="text"` (not yet the default),
  a `foldKey` shared by the reader and the inline editor, and
  `onTasksChange` on the reader. If #579 makes `headingFrom="text"` the
  default, the demo drops it; if #581 makes ticking on wherever the
  notes are edited, the demo drops `onTasksChange`.
- **ListEditor's improvements: defaults taken, and one part left** (the
  ListEditor review, issues #570 to #573). Went ahead with each:
  - Blocked: needs the template lane free. #571 asks for the template's
    Widget form to use `itemNoun`; `template/` source was another
    session's while this was built, so the form still passes `itemName`
    and `addLabel` (which keep working).
  - `useListRows` always returns `onDuplicate`; a list without Duplicate
    drops it when spreading (`const { onDuplicate, ...rows } = …`).
    Returning it only with a `copy` option instead would mean Duplicate
    shows only where an app asked for it, at the cost of a less obvious
    option.
  - `RowOrder` keeps the focus on Up or Down at either end (disabled but
    focusable), in ListEditor and WidgetLayoutSheet. EditableList, which
    saves a move before the rows re-order, still puts the focus on Down
    after a move to the top (the template's checklist spec holds it to
    that). Keeping it on Up there too would mean changing that spec and
    telling apps whose tests expect Down.
  - ListEditor says a move in one live region beside its list, not one
    per row (a row's own would read as part of its text). An app drawing
    its own rows gets `RowOrder`'s region unless it passes
    `announce={false}`. Board's Order items aren't on `RowOrder` yet.

- **ErrorState and PartEmpty's line size** (#547, the improvement review
  `docs/reviews/2026-12-09-error-state-part-empty-improvements.md` I3 and
  I4). Blocked: needs a look, picked on an options page, for one quiet
  line shared by a section's empty (`PartEmpty size="line"`) and a
  section's failed load (`ErrorState size="line"`), before the playbook
  can name them. The design-language fault the review found with it
  (`empty={{ text?, action }}`) is fixed.
- **ErrorState's kinds and wording: defaults went ahead with** (#545,
  #549). Went ahead with each; none changes an export.
  - `conflict` ("Changed elsewhere") keeps Try Again, with `network`,
    `server` and `rate_limited`: on a load, a retry fetches the latest.
    Leaving it out instead would mean a conflict offers only `back`.
  - A dash with no room for a title (a WidgetCard's or OverviewPage's
    tile, a ModuleCard chip) still reads "Couldn't load" to a screen
    reader; every place with room shows the kind's title. Saying the
    kind's title on the dash too would mean longer screen-reader text in
    a tile.
- **FactList: what the review's items went ahead with, and the one
  skipped** ([`reviews/2026-12-09-fact-list-improvements.md`](reviews/2026-12-09-fact-list-improvements.md)).
  - Blocked: needs a look: #567 (a state on an item's mark, the mark
    tinted or replaced by a StatusMark). The review asks for an options
    page in both themes and every palette first; not built.
  - The bare-link-list lint (#568): went ahead with it off by default,
    turned on with `uiFoundation({ warnBareLinkLists: true })`, like
    `requireTableOpens`. Run over homebase it finds 5 lists, all real
    bare link lists (`area-related.tsx` twice, `linked-guides.tsx`,
    `plan-route.tsx`, `area-spots.tsx`), no menus or nav; the template,
    quick-jot and palm-datebook have none. On by default instead would
    fail homebase's lint (`--max-warnings 0`) on upgrade until those
    five move to FactList, and the template's `eslint.config.js` (step
    14's) would turn it on for new apps.
  - An empty FactList without `emptyText` still draws its empty `<ul>`,
    as before; drawing nothing instead would change what a current app
    shows.
- **StatusMark: defaults the review's "needs a look" items went ahead
  with** ([`reviews/2026-12-09-status-mark-improvements.md`](reviews/2026-12-09-status-mark-improvements.md)).
  None changes an existing export.
  - Ended's colour (#542): went ahead with a quiet plum (oklch hue 340:
    `--plum-700` in light, `--plum-400` in dark, `#cf8cb8` in Graphite;
    Palm LCD's own ended ink is unchanged). It sits CIEDE2000 20 to 30
    from attention's red (the rose was 14 in Graphite), and stays apart
    from planned's blue with deuteranopia and protanopia
    (`tests/status-tones.test.ts`). Every app's ended statuses change
    colour on upgrade. A different hue instead would mean changing those
    three values and the test's floors; the harness's `app/StatusMark`
    "All kinds" shows it beside the others.
  - The icon-only mark (#544): went ahead with `iconOnly` on StatusMark
    (the icon, its word a tooltip on hover and keyboard focus, read by a
    screen reader; the mark takes a tab stop) and a `StatusLegend`. A
    dot instead of the icon would mean a second look per kind that only
    colour tells apart.
  - One status table (#540, the review's Q1): went ahead with the
    review's recommendation, an additive `defineStatuses` whose
    `options`, `fact` and `mark` are what OptionSelect, ChoiceButtons,
    `inPlace.select` and the facts rail already take; no component's
    props changed. The template's Widget status still uses its own two
    maps (step 14 owns the template's source); moving it to
    `defineStatuses`, and its `widget-format.ts` comment that calls ended
    "a muted grey", is a follow-up.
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

- **Notice's `live` and the exported FormConflictNotice: defaults went
  ahead with** (#592, #593). Went ahead with each; both are additive.
  - FormConflictNotice takes `show` beside the plain props the review
    named (`pending`, `onShowSaved`, `onKeepMine`): it's rendered every
    time so its status region is already there when the refusal appears.
    Mounting it only on a conflict instead would mean the first refusal
    isn't reliably announced.
  - `live` draws the empty region when `children` is null, undefined,
    false or ''. A separate `show` prop on Notice instead would mean two
    ways to say there's nothing.
- **KeyStats' `edit` and the strip while loading: defaults went ahead
  with** (#537, #538). Went ahead with each; all additive.
  - `KeyStat.value` became optional: with `edit`, the edit's own
    `shown` is drawn. Keeping it required instead would mean writing the
    figure twice for every edited stat.
  - The skeleton's strip is told how many figures by a number on the
    view (`stripFigures`), and draws bars for the labels too. Passing
    the labels instead (`stripLabels`) would show the real words while
    loading, at the cost of a second list beside the strip's.
  - The jump was measured as the strip's box: the skeleton's strip is
    the loaded strip's height (within 1px, e2e). The header above it is
    still the skeleton's own, so the page can still move by the
    difference between the skeleton's header and the real one.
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
  - Not done, now `DEFERRED.md` rows: two URL-state tables on one route
    sharing `page` and `sort`, and the review's two P findings (a table
    in a record dialog dropping the dialog; the search box's caret),
    neither reproduced.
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
  `REVIEW-2026-12.md`, now in git history, "The safety net"). Went ahead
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
    `npx shadcn@4.24.1` fetches one anyway. Keeping it a dependency would
    keep `cross-spawn` and the CLI's tree in every app's production install.
  - `check-deps` refuses an alias, a git, URL or path spec and a dist-tag
    in apps too (the CLI is shared). An app with such a spec fails
    `verify:fast` after upgrading, by design. An app-only opt-out instead
    would mean a flag in the allowlist.
  - Dependabot covers npm, pip, Actions and `template/docker-compose.yml`.
    `verify.yml`'s `postgres` service isn't read by Dependabot and still
    moves by hand with the compose file.

- **December's non-major Dependabot updates: what was held back.** Went
  ahead with each:
  - `@milkdown/kit` stays on `~7.23.0`. 7.24.0 keeps a parsed list's
    marker and the source of unchanged blocks when it serializes, so the
    edit RichTextEditor's merge refuses (the `refused` fixture's mixed
    `1)`/`10.` list) now saves, and `rich-text-editor.spec.ts` "a refused
    edit" and the template's `widget-form.spec.ts` "refused" fail. Taking
    7.24 means revisiting that merge and its fixtures, as a piece of work
    of its own; it may let the editor refuse less.
  - Postgres moved to 19 in `template/docker-compose.yml` and CI only.
    `template/docs/home-lab-postgres.md` still says `postgres:18`: a
    running database's major upgrade is a dump and restore, so moving
    that doc's image would mean adding the upgrade steps beside it.
  - `ui-foundation-backend[push]` takes `cryptography>=50.0.2,<51.1`
    (Dependabot's widening), so an app pinned to 50 still resolves.
    Requiring 51 instead would mean an app step to bump its own pin.

- **The template's own decisions** (the same review, "The template";
  plan step 14). Went ahead with each of these; each changes what a
  request gets back, so an app that copies them changes too.
  - Status sorts draft, active, archived (the enum's order) on every
    database and in the mocks. Postgres already did; SQLite and the mocks
    were alphabetical. Alphabetical everywhere instead would mean a
    `cast(status, String)` sort and the checklistState sort left as the
    odd one out.
  - An id of 0 or below, or past 2147483647, is a 422 (it was a 404, or a
    500 on Postgres); a price past 8 digits before the point, or a NUL in
    any stored string or in a search, is a 422 (it was saved on SQLite and
    a 500 on Postgres). Additive for every correct client.
  - `GET /widget-categories?ids=...` returns every id found and ignores
    `limit`, which now applies to a search only; the gateway sends the
    count as `limit` too and splits past 100 ids.
  - Restore is a third saved view on the widgets list, **Deleted**, each
    row with a Restore action (a toast "Restored X" with Open). A Deleted
    page of its own, or a "Show Deleted" switch, instead would mean a new
    route or a toolbar control every entity copies.
  - The edit form's calendar opens on today's month, not the chosen
    day's. Not in the review; left as it is.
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

- **AppShell edge to edge on a phone** (the AppShell review, #631).
  Blocked: needs the template's `index.html` (`viewport-fit=cover`), which
  this lane was told to leave alone while review step 14 works in
  `template/`, and a real iPhone, in landscape and as a home-screen app,
  before and after. The shell's header and sidebar-sheet insets wait with
  it: without `viewport-fit=cover` every inset is zero, so nothing could
  check them.
- **The phone's bar picked by the person** (the AppShell review, #633).
  Went ahead with each:
  - It's opt-in (`AppShell`'s `bottomBarPicker`), and `BottomBarSetting`
    draws nothing without it, as `PaletteSetting` does without
    `palettePicker`. Reading a saved pick always instead would leave a
    device stuck with a bar it can't change if the app drops the setting.
  - One storage key for every app, `ui-foundation:bottom-bar`, as the
    palette's and the rows' are: each app has its own origin. A key per
    app instead would mean a prop naming it.
  - Search is offered only where the app's `bottomBar` has it; a section
    not on `bottomBar` takes its first entry's icon (a section has no
    icon of its own). An `icon` on `NavSection` instead would be a new
    field on the nav.
  - Homebase's short bar labels (its `barLabels`) aren't in it: a page
    off `bottomBar` is drawn with its nav label. A short label per nav
    entry instead would mean a new field on `NavItem`.
- **Board's saving mark on a card** (the Board review, #533). Went ahead
  with `onMove` returning the save's promise (over an `isSaving`
  predicate): the board then knows when a save settles and announces a
  refusal. While it saves the card is `aria-busy` and `renderCard` gets
  `{ saving }`, but the board draws no mark of its own. Blocked: needs the
  developer's look at the mark on a card (the review's "Needs a look"):
  where it sits and what it is (the foundation's `Saving`, a dimmed card).
  Until then an app draws its own from `saving`.
- **Board's columns of their own query** (#532). Went ahead with a
  loading column taking a drop (as the review says) and a failed one not:
  the cards it would hold are unknown. Its footer hides with its count.
- **Quick picks on days ahead, and the raw date lint** (the DateField
  review, #660 and #661). Went ahead with each:
  - The plan template asks whether each date is ahead or past, and the
    playbook gives a day ahead `quickPicks`. The review's question, whether
    Homebase left them off its due, review and start days on purpose, is
    unanswered: if so, the rule is a default an app can still drop.
  - The template's "Available From" isn't moved onto `DateField` here:
    `template/` belongs to review step 14 (DEFERRED "Next" step 14), which
    should give it `quickPicks` as a day ahead.
  - `warnRawDateInputs` is opt-in, as `warnBareLinkLists` is, and the
    template's `eslint.config.js` doesn't turn it on (template source,
    step 14's). Turning it on there would warn every new app from its
    first page.
  - It flags `<input>` and `<Input>` only, with a literal `type`; a `type`
    from a variable, or another component passing it on, isn't caught.

- **SessionView's `align` and `chrome="auto"`** (the SessionView review,
  #606 and #608). Went ahead with each:
  - `align` is on both `SessionView` and `SessionStage`, since a stage
    fills the view and centring the view alone doesn't centre a stage's
    run. Only on `SessionView` instead would leave the stage centred by
    `className`, as now.
  - The header of a `chrome="auto"` view steps aside after 3 seconds, a
    fixed pause, and focus starts on the view itself unless
    `initialFocus` is given. A `chromePause` prop, or focus on the first
    control as in a plain view, instead would mean the header held up on
    open until focus moves.
  - Not settled yet: the review's check, moving Homebase's comic reader
    onto it and seeing what the reader still draws itself, is Homebase's.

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
  - Went ahead with the count shown for every ListHeader in a
    DataTable's `pageHeader` that passes none (#612), in both looks, and
    `0` for an empty list. Showing it only in the framed look, or none for
    an empty list, instead would mean a check of `look` or of `total`
    in the header.
- **DataTable improvements: what the first group left** (the DataTable
  review, [`reviews/2026-12-09-data-table-improvements.md`](reviews/2026-12-09-data-table-improvements.md)).
  - Blocked: #601 (I6, columns hold their width while a search narrows
    the rows) needs a look. Its direction is either of two behaviours
    (keep the widths the loaded rows set, or give the frame a floor), to
    be picked on an options page and confirmed on a framed homebase list.
  - Blocked: #603's I8 (a quieter small-caps look for group headings)
    needs a look: it's a named variant to pick by eye in both themes. Its
    I7 half, `stickyToolbar`, is built.
  - Went ahead with `requireStableColumns` off in the template (its
    `eslint.config.js` is the template's own source, which another
    session is changing). Turning it on there instead would mean adding
    `requireStableColumns: true` beside `requireTableOpens` in
    `template/eslint.config.js`; the template's one table passes it.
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
  - Went ahead with `useTableUrlState`'s `search` returning a ready
    binding and `searchTerm` (300 ms, `SEARCH_DEBOUNCE_MS`) (#620), and
    `choices` dropping a value a filter doesn't know (#621), typed when
    the arrays are `as const`. A URL holding only unknown values now
    counts as naming no filter, so a list with a `defaultView` opens on
    that view. Keeping the unknown value instead would mean the list
    asks its API for it.
- **Timeline's error state replaces its entries** (the 2026-12-09
  Timeline review, #615). Went ahead with `error` drawing ErrorState in
  the timeline's place and winning over `isLoading`, as `Board` does.
  Keeping entries already loaded on screen with the error above them
  instead (as `DataTable` does on a failed refetch) would mean the app
  passes the error only when nothing has loaded, or a second prop.
- **DeleteAction improvements: defaults the group went ahead with** (the
  DeleteAction review, [`reviews/2026-12-09-delete-action-improvements.md`](reviews/2026-12-09-delete-action-improvements.md);
  #627, #628, #629).
  - A soft delete with `deletedView={false}` and no Undo (no `restore`
    or `onRestore`) says "This can’t be undone.", as a hard one does.
    A sentence of its own for that case instead would mean a fourth
    fixed phrase.
  - `remove` is called with the record's `id` alone, so a delete that
    asks a `reason` still passes `onDelete`. Sending the reason to
    `remove` instead would mean a second mutation shape (`{ id, reason }`).
  - A row's Delete is a `rowActions` entry with `delete` in place of
    `onSelect` (an additive union on `DataTableRowAction`), not a new
    `rowDelete` prop on DataTable. Its confirm is drawn beside the row's
    menu, so it closes the menu as any item does.
  - The template's `delete-widget-action.tsx` still passes
    `onDelete`/`onRestore` (the template's own source was off limits to
    this change). Moving it onto `id`, `remove` and `restore` is a
    three-line change when it's next touched.
- **A list's own states: defaults the group went ahead with** (the
  DataTable review, [`reviews/2026-12-09-data-table-improvements.md`](reviews/2026-12-09-data-table-improvements.md)
  I1, I3, I4; #597, #599, #600).
  - While `deleted` shows, each row's action is Restore alone, replacing
    the list's own `rowActions` (Water, Delete make no sense on a deleted
    row); `deleted.rowActions` gives the deleted rows actions of the
    app's own. Keeping the list's `rowActions` beside Restore instead
    would mean every app filtering them by hand, as homebase does today.
  - "Clear Filters" (`clearFilters`) takes off every filter but the
    deleted switch, the search too, and on a list with a `defaultView`
    leaves it unfiltered (`?view=none`), not on its default view.
    Clearing to the default view instead would mean a list whose default
    view matches nothing stays empty after Clear Filters.
  - `useListReturnPath` is a hook, as the issue asked; what it returns
    is read at render, so `onDeleted` uses the value from the page's
    render. The memory lives in the running app (not `sessionStorage`), so
    a reload of the record page returns to the plain list.
  - The template is untouched: its Widgets list's Deleted view and
    Restore (plan step 14) stay as built. Moving it onto `deletedFilter`,
    `deleted`, `empty` and `useListReturnPath` is the template's next
    list change.

- **FormField, `form={form}` and NameDialog: defaults taken** (the
  2026-12-09 EntityForm and FormDialog review, #646 to #648). Went ahead
  with each:
  - `onSubmit` stays the app's (`form.handleSubmit(save)`); `form` gives
    the chrome `dirty`, `errors` and `isSubmitting` only. Taking the save
    itself (`onSave(values)`) instead would mean a second way to submit.
  - `form`'s `isSubmitting` is react-hook-form's, true while the
    `handleSubmit` promise runs. A save that doesn't await its mutation
    should still pass `isSubmitting={mutation.isPending}`, which wins.
  - FormField finds the form from `control`, then the EntityForm or
    FormDialog given `form`, then a FormProvider; the render function
    gets `id`, `invalid` and `aria`. A FormField that also passes the
    control on (`{...field}` and nothing else) instead would hide which
    props reach the control.
  - FormDialog has no "N to fix" or move to the first problem, so it
    reads only `dirty` and `isSubmitting` from `form`.
  - NameDialog closes itself once `onSave` resolves, and shows a 422's
    `fieldErrors.name` (or `field`) under the field. Leaving the close
    to the app instead would mean every use writes the same line.
  - The template's widget form uses `form={form}` and FormField for
    Name, Price and Assignee Email; its other fields keep Field and
    Controller by hand (a date with its own popover, a list), as the
    playbook allows.
