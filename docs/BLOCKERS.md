# Blockers

Open items that couldn't be resolved within a session's scope, or that
need a decision or an action only the developer can take
([`OPERATOR.md`](OPERATOR.md)). An item is removed once it's resolved: this
file is a queue, not a log.

This is the only place a question for the developer goes, never a PR
(`AGENTS.md` "Scope and stopping").

## Open

- **Keys that may write need a migration in every app: went ahead with a
  minor (6.79.0), as 6.76.0 did.** `AuditEntry` gains `read_key`, so an app
  that upgrades without `0023_read_key_scopes` fails every write that
  logs until it runs it. `AGENTS.md` counts a migration an app must copy
  as breaking; the release notes and `docs/consuming.md` say to copy it
  first. A major (7.0.0) instead would only change the number.

- **Read keys limited to paths need a migration in every app with
  `read_keys`: went ahead with a minor (6.76.0), as 6.16.0 did for
  `job_runs`.** The package's `ReadKey` gains `only_paths`, so an app that
  turned read keys on and upgrades without `0022_read_key_paths` fails
  every key request until it runs it. `AGENTS.md` counts a migration an
  app must copy as breaking; only apps that opted into read keys have the
  table, and the release notes and `docs/consuming.md` give the steps. A
  major (7.0.0) instead would mean every app's upgrade waits on it,
  including those without the table.

- **The template has no Dockerfile: went ahead with the lock and the
  install lines, not a new file.** Issue 816 says the template's
  Dockerfile installs with `pip install ./backend`, but each app wrote its
  own; the template never had one. `template/docs/deploy.md` "Installing
  the backend" has the lines that install from the lock, and
  `docs/consuming.md` the change to an existing app's Dockerfile. Shipping
  a `template/Dockerfile` instead would mean every new app starts with the
  whole image (frontend build, migrations on start) and this repo keeps it
  building.
- **Dev tools aren't in the backend's lock: went ahead with only what the
  image installs.** pytest, mypy and their own dependencies still come
  from `pip install -e ".[dev]"`, pinned where `pyproject.toml` names
  them. Locking them too instead would mean a second hashed file to
  regenerate with each change.
- **React Router 7 and MSW 2 beside 8 and 3: went ahead with checking the
  older pair by hand.** The package takes either major of both, and this
  repo's own tests now run on the newer pair only, so a later change could
  break an app still on 7 or 2 with every check green. Both suites passed
  on 7.18.4 and 2.15.0 when the ranges were widened. A CI part that
  installs the older pair and runs `verify:fast` instead would mean a few
  more minutes on every PR, until support for 7 and 2 ends with the next
  major.
- **Node 22.22 for a new app: went ahead with it as a line in
  `create-an-app.md`.** React Router 8 asks for Node 22.22.0 or later.
  An older 22 installs with a warning and has passed everything here
  (22.20.0 on this PC), but React Router doesn't support it. Updating Node
  on the PC clears the warning; `create-app.sh` refusing an older Node
  instead would mean nobody misses it.
- **A refused pick's line (`SaveOnPick`): went ahead with these where the
  plan left a choice.** (1) Beside a settings row's words the control stays
  at the row's end and the line, 12rem wide, sits under it, its text from
  the left; at phone width both drop under the words. Text lined up on the
  right instead would follow the control's edge, and read worse over
  several lines. (2) A table column with no set width that is narrower than
  12rem grows while the line shows, so the columns after it move. Keeping
  the column's width instead would wrap the reason a word to a line under
  a switch. (3) `useAction` now keeps its error on screen while Try Again
  runs, for the boxed `ActionError` too. Clearing it at once, as before,
  instead would mean no spinner, and a keyboard's focus lost with the
  button.
- **A picked `Toggle` without the outline look: went ahead with leaving
  it as it is.** The picked solid fill is for `variant="outline"`. The
  default look (the editor's toolbar) marks its pick with the muted fill
  alone, 1.1 to 1.3:1 against the page, the same faintness. The solid
  fill there instead would mean several bright buttons in a row in the
  toolbar while bold, a list and a heading are on; a tint with a
  `--primary` ring, as the phone's format tiles have, is quieter. Nobody
  has picked one by eye.
- **`ChoiceButtons`' pick relies on its colour: went ahead with leaving
  it.** Its edge is 1.7 to 1.9:1 against the edge beside it in
  Periwinkle, Amber and Green, and 1.0 in Palm LCD, where the wash (1.25)
  and the darker, heavier word are what tell it apart. The solid fill
  there too would make every pick on a form as strong as its Save button.
- **The `next` and `again` status kinds' colours: went ahead with the
  picked gold and purple on dark, and shades of them elsewhere.** (1) In
  the plain dark theme the picked gold is the very shade `paused` has
  (`--amber-400`), so there only the icon and the word tell the two
  apart; in the graphite palettes `paused` is a duller amber. A gold a
  step yellower in plain dark instead would part them, and move off the
  picked shade. (2) The light theme's gold `oklch(0.5 0.1 84.429)` and
  purple `oklch(0.48 0.2 305)`, and Palm LCD's `#5c4a00` and `#52248a`,
  are chosen to read on their own surfaces; nobody has picked those by
  eye.
- **A quick add time with no am or pm: went ahead with a fixed rule.**
  `parseQuickAdd` reads 1:00 to 6:59 as PM (`at 2:30` is 14:30), 7:00 to
  12:59 as written, and a leading zero or an hour past 12 (`07:30`,
  `15:00`) as a 24-hour clock; `at 7` (no colon) is read now too.
  `QuickAddInput`'s Due chip already showed the time as read ("2:30 PM").
  Reading it as the next such time from now instead would mean `at 2:30`
  typed at 1pm is 14:30 but typed at 3pm is 02:30 tomorrow: right for
  "soon", wrong for a booking on a typed day, and a line that reads
  differently by the hour it was typed.
- **The stepper and MarkedScale on a phone: went ahead with these where
  the task left a choice.** (1) Where a stepper's named steps don't fit
  its column, each step turns to its numbered mark alone, every one in
  the row, with "Step 5 of 9" under it (the panel's heading names the
  step shown). Wrapping the named steps onto a second row instead would
  break the line joining them; showing the current step with only its
  neighbours instead would hide the far steps the issue was about. Nine
  steps fit a phone's card; ten or more still scroll in the row's own
  box. `StepTrack` (the read-only row) is unchanged and still scrolls on
  a phone: it has no panel to name the step, so marks alone would lose
  the names; doing the same there would want the current step's name
  under the row. (2) A scale label that would collide moves down a line
  instead of dropping its name or its value, at every width. On a laptop
  this changes only scales whose labels collided (the harness's crowded
  marks): they now show names on a second line, where before they were
  values alone. Keeping the old drop-to-values on a laptop instead would
  mean two rules for one scale.

- **React Router's peer floor (npm updates): went ahead with leaving the
  package's peer at `react-router ^7.18.4`.** 7.18.4 is inside two high
  advisories fixed in 7.18.5 (GHSA-2rq8-3rm6-2w8f, route discovery;
  GHSA-qhgm-jj2j-75wj, data deserialization), both in framework-mode
  server code that an app built on the package doesn't run. The template
  is on 8, so every new app starts patched (the peer's 8 side starts at
  8.5.1, the first 8 with both fixes), and an existing app on 7 gets
  7.18.8 from any `npm update`. Raising the 7 side to
  `^7.18.5` instead would mean a narrowed peer range, which AGENTS.md
  treats as breaking: a major of ours, for apps that are almost certainly
  on 7.18.5 or later already.
- **Jobs' `at=` and `keep=` (#788): went ahead with these where the issue
  left a choice.** (1) `GET /api/jobs` keeps its shape: an `at=` job's
  `everySeconds` is the span from its next time to the one after (a week
  for a weekly job, an hour more in the week the clocks fall back). A new
  `at` field in the `Job` schema instead would mean every app copying it
  into its own `openapi.yaml`, since the spec-conformance check matches
  property names exactly. (2) A missed time runs once, soon after start,
  however late (a Sunday post missed by a two-day outage goes out on
  Tuesday). A grace like reminders' 15 minutes, past which a missed time is
  dropped, instead would mean an outage loses the week's post. (3) An
  `at=` job with no run kept waits for its next time; it doesn't run at
  startup the way a never-run `every=` job does (`run_at_start=True` asks
  for that). (4) `at=` takes any `recurrence.Recurrence` (not
  `fromCompletion`), with `on_days(days, time, zone)` for the weekday
  case.
- **Each app's own local database (#786): went ahead with these where the
  issue left a choice.** (1) The template had no status or down scripts
  (those are Game List's own, and Game List already asks Docker), so the
  template gains `npm run db:status` and `npm run db:down`
  (`scripts/database-port.mjs`), about the database only, and
  `backend/scripts/dev.sh` runs its `check` before starting Postgres;
  full `status`/`down` scripts for every server instead would mean
  building Game List's port-holder scripts into the template. (2) The
  port stays 5432 for every app: two apps' databases still can't run at
  once without one setting `POSTGRES_PORT`, but neither is mistaken for
  the other's; a port per app instead would mean another number for each
  app to keep in step across four files. (3) The password is the app's
  name too, as the user is, since it's only on 127.0.0.1. (4) An app's
  compose project is its name in every checkout, so an app's worktrees
  share one dev database (the folder's name used to decide); per-checkout
  databases instead would mean a migration in one branch reaching the
  others' less often, at the cost of a database per worktree.

- **The guide page (#775): went ahead with these where the issue left a
  choice.** (1) A group's label is a small label over its sections (a
  `role="group"` named by it), not a heading, so every section is an h2
  as the issue asks; the label as an h2 with sections as h3 instead would
  mean a deeper outline and sections that no longer match the screens'
  own h2 level. (2) On This Page goes beside the text from 48rem of the
  page's own width (a container query, as `SettingsPage` does), so a
  1024px laptop with the sidebar open gets it folded; the window's width
  instead would mean a squeezed text column there. (3) `GuidePicture`
  takes optional `phoneWidth`/`phoneHeight` beyond the issue's shape, so
  a tall phone screenshot keeps its own space; without them a phone
  picture would jump when it loads. A picture is capped at 70% of the
  window's height. (4) The section's way to its screen and the pointer's
  Open the Guide are links styled as outline buttons, not `Button`s
  rendering a link (which gives them `role="button"`). (5) The pictures
  are a recipe in design-language.md, not a `/testing` helper: the shots,
  paths and mocks are each app's, and a helper instead would mean an API
  for one call to `page.screenshot`. (6) The coverage helper returns
  `{ uncovered, staleLeftOut }` and matches paths exactly (a path covers
  its own entry, not the pages under it); a prefix match instead would
  let one section silently cover a module's every page. (7) `GuidePage`'s
  `seenKey` marks the guide seen when it opens, so opening it from the
  sidebar also stops the pointer.

- **The entity helpers' three gaps (6.46.0): went ahead with these where
  the plan left a choice.** (1) A state screen's request narrowed by its
  query parameters (`api.query`, `MswOverride.query`), not a `times` count
  on the override: a count depends on how many requests the shell makes
  first, which changes with the app; `times` instead would mean a number
  each screen must keep in step with its shell. (2) `entityQueries`'
  `alsoInvalidates: QueryKey[]`, not an `onWrite(client)` callback: a list
  of keys covers both cases the trial had (a hub, a related list), and a
  callback can be added later beside it; `onWrite` instead would mean any
  cache handling, which is what the hand-written hooks are for. (3) The
  tiebreak follows the sort's direction only for a `DateTime` column
  (where the id order is the save order), and `then=` terms keep the
  direction they are given (a bare term ascends) rather than following the
  sort. A tiebreak that follows every sort instead would reorder ties in
  every descending list. Nulls-last and the trial's other asks are a
  `DEFERRED.md` row, not built.

- **A table pasted into a table cell: went ahead with prosemirror-tables'
  cell-wise paste (the cells fill from the caret, the table grows to
  fit); placing the pasted table after the current one instead would
  mean a second table under the first, the same as pasting on the line
  below it.** Cell-wise is what pasting copied cells already did, what a
  spreadsheet does, and the only paste that can put words into an
  existing table; a table under the table is one Enter away. The pasted
  header row's words land as ordinary cells when the caret is under the
  header row, and a pasted cell takes its column's alignment and width
  where the table already had that column (`rich-text-table.ts`
  `pasteCells`). Keeping the pasted cells' own alignment and width
  instead would mean one column with cells of different widths, which
  the widths comment (read from the header row) can't store.

- **Quick Jot's editor items (6.44.0): went ahead with these where the
  plans left a detail open.** Each is in the "6.44.0" entry of
  `CHANGELOG.md` and its story in the harness.
  - `fill` (a note's text taking its pane's height): the save's status
    line (a refusal, Keep Mine / Show Saved) sits under the filled field,
    at the pane's bottom, not straight under the last line of text
    (app/EditInPlaceScope "Filled Note"). Keeping it under the text would
    mean the editor drawing the empty space itself instead of growing.
  - A code block's copy button on a block with no language floats over
    the code's top right corner, so it can cover the end of a long first
    line while it shows (as GitHub's does); a refused clipboard is a
    toast. The read code block's button is one more Tab stop per block.
  - Table menus: the row grip's menu had no table items, so it gained
    Delete Table along with Copy Table and Duplicate Table (all three
    menus now end in the same three). Copy Table says "Table copied" in a
    toast.
  - A picture's sizes: Small, Medium and Large are 240, 480 and 720 px
    (`IMAGE_SIZES` in `src/lib/markdown-image-widths.ts`, a constant, not a
    token); a size wider than the picture's own pixels is disabled rather
    than clamped; the dragged edge is a mouse's only (a touch screen uses
    the bar's sizes).
  - The key hold's option is `holdKeysForNextEditor({ fromText: true })`.

- **DataTable's unlabelled sideways scroll box: went ahead with a
  named group, not a region; numbering the names per page instead would
  mean "Table, scrolls sideways: Ticker, … (2)", a name that depends on
  render order and on every other table on the page.** Without
  `aria-label` the box is `role="group"` with the name from its columns
  (`tableScrollBox` in `prose-table-scroll.ts`): still a tab stop and
  named, so axe's `scrollable-region-focusable` is met, but no landmark,
  so `landmark-unique` doesn't apply. A screen reader's landmark list no
  longer lists it; with `aria-label` it's a region as before. Written
  text's tables and code blocks (`<Markdown>`, the editor) keep a region
  named from their columns or first line: two alike there would still
  fail landmark-unique. Went ahead without changing them (outside this
  fix); the same `group` there would mean they leave the landmark list
  too.
- **The wide panel in an area too narrow for both: went ahead with an
  even split.** `detailWidth="wide"` is now at most half the table's area
  after the gap (Homebase Roadmap 736), so its 18rem minimum holds
  wherever the area is 37rem or wider. Narrower than that (a wide screen
  but a small card), the panel gives up its 18rem and the two share the
  area evenly. Keeping the 18rem there instead would squeeze the table
  below the panel's width (to nothing in a ~20rem card); opening the
  panel as the bottom sheet there instead would need DataTable to
  measure its own width (today the sheet follows the screen's width
  only). The `default` width (18 to 26rem) is unchanged and still
  ignores the area; it could follow the same rule.
- **A phone's add row: went ahead with its fields on one line across
  the row.** With `meta.phoneUnder`, the add row's fields used to sit
  each under its column. At 375px the balances table has 295px, and a
  whole "Dec 12, 2026" box (157px with its cell), the amount (118px) and
  the actions column (48px) need 324px, so no column layout fits
  without the table scrolling sideways. Now, in a folding table on a
  phone, the fields are one wrapping line across the row (in column
  order, a right-aligned column's field at the line's end), and the add
  button stays on its own line. Keeping fields under their columns
  instead would mean the table scrolls sideways on a phone whenever the
  add row has a date. Also: only the add row draws DateField's sizer
  (its box never narrower than its day); a DateField in a form or a
  row's edit in place still shrinks with its container. Drawing it
  everywhere would fix a squeezed date anywhere, but a DateField in a
  narrow flex row would then stop shrinking and could push the page
  sideways.

- **`entityQueries`' types: went ahead with reading them from the
  gateway, not the plan's type parameters.** The call takes no type
  parameters (`entityQueries({ key, gateway, name, withVersion })`): the
  record comes from `gateway.get`, the create and update bodies from
  `create` and `update`, and a mutation hook exists only when its
  function is given, which `tsc` checks (`tests/entity-queries.test-d.ts`).
  The plan's `entityQueries<Widget, WidgetCreate, WidgetUpdate>(...)`
  would mean every hook always exists and one whose function is missing
  throws when it's called: TypeScript can't infer the gateway's shape
  while the other type parameters are given by hand. Also, the plan said
  `msw-leave-after-save.spec.ts` depends on the detail-cache seeding; it
  covers the field save's list refetch instead, and passes with the
  seeding removed, as does the whole widget suite with the detail key
  misspelt (every hook moves with it). The package's unit test is what
  pins the keys and the seeding.
- **A group's sums and a second totals row: went ahead with the
  heading's own line and the totals' look** (`groupTotals`, a list of
  `totals`; the "Unreleased" entry in `CHANGELOG.md`; see
  app/RelatedTable "Grouped Lines" in the harness at 1280px and 375px).
  A group's sums sit on its heading's line, under their columns, in the
  label's medium weight and full colour, bottom-aligned with the label,
  with a dot in the group's category colour before the label (10px,
  round). A second totals row looks exactly like the first: medium
  weight, one row divider between them, the 2px border only above the
  first. On a phone a heading keeps its name and every sum, a folded
  column's sum a muted second line. Instead, the sums could be muted and
  caption-sized like `groupSummary` (quieter, but then they'd read as
  less than the rows' own figures), or the last totals row could be bold
  as a bottom line, which would mean a per-row `emphasis` on
  `DataTableTotals`.
- **EmojiField's grid: went ahead with a roving tab stop over buttons,
  not `role="grid"`.** The emoji stay `<button aria-pressed>` inside the
  group `tabpanel`s, with one of them in the tab order and the arrow keys
  moving it. A screen reader hears each emoji as a button, named and
  "pressed" for the pick, as before. Full grid semantics (`role="grid"`,
  rows and `gridcell`s across the group sections and their headings)
  would mean restructuring the sections and changing what a screen reader
  announces, for the same keys.
- **The plain themes on whole screens: went ahead with the template's
  a11y run** (`defineA11ySuite`'s new `plainThemes`, passed by
  `template/e2e/a11y.spec.ts`). Every screen there is now also checked in
  plain light and dark, the palette kept off the page by the testing
  entry point: 16 more tests, about 15 s. Every new app starts with the
  line and may drop it. Instead, the plain run could live only in the
  foundation's own CI (a template spec `consume-test` leaves out), which
  would keep it out of new apps but mean a second a11y spec to keep in
  step with this one.
- **Recurrences: where the two engines differed, went ahead with the
  stricter reading on both** (the "Unreleased" entry in `CHANGELOG.md`).
  Each choice follows the contract's `Recurrence` schema (an ASCII rule
  pattern, `format: date`, a boolean `fromCompletion`), so a value either
  side takes is one the contract describes. The one an app may feel: a
  zone in another case (`america/chicago`), which a server on Windows or
  macOS took and stored, is now refused, so such a stored row stops being
  sent until fixed. Accepting any case instead would mean both sides
  mapping a name to the database's spelling before storing it.

- **A record's own rows on a phone: went ahead with the table
  scrolling sideways** (6.31.0, the record sub-tables pick, option 1).
  `RelatedTable` with `limit={null}` and `add` stays a table on a phone,
  its cells editable, as homebase's hand-built tables are today. A phone
  shape (each row a card with editable values) would mean an options
  round of its own: `DEFERRED.md`, "A record's own rows scroll sideways on
  a phone".

- **The template on the 6.26 to 6.28 APIs: what a person sees changed**
  (the template's Widgets). Went ahead with each:
  - The Widgets list's header is a `ListHeader` in DataTable's
    `pageHeader`: the title shows the count, New Widget is its small
    button, and **Show Deleted** is in its ⋯ menu, with a "Showing deleted
    widgets." notice and Back to the List while it's on. The saved views'
    **Deleted** pill is gone, and the views hide while the deleted widgets
    show. Keeping a Deleted pill instead would mean a hand-built switch
    beside the package's, which the playbook no longer teaches.
  - Restore's toast is the package's "Restored <name>", with no Open
    link to the widget it brought back. Keeping the link would mean
    `deleted.rowActions` with the template's own Restore and toast.
  - The empty states are DataTable's `empty`: nothing matching the
    filters now offers **Clear Filters**, and "No widgets yet" has no
    "Create one to get started." line under it. The deleted list's
    "A deleted widget waits here until it's restored." line is gone too.
  - Available From is `DateField`: a box to type the day in ("3/14",
    "Mar 14") with the calendar on its button and Today, Tomorrow, This
    Weekend and Next Week over it, in place of a button that opened a
    calendar. `typing={false}` instead would keep the button alone, with
    the quick picks.
  - The toolbar's Status filter keeps its plain words (from
    `WIDGET_STATUS.options`); each kind's icon there too would mean a
    filter control of the template's own.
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
- **A record's photo tile: the viewer's button says Replace Photo**
  (#625, `PhotoTile`). Went ahead with "Replace Photo" in the tile's own
  viewer, ImageField's word for the same act; homebase's item viewer
  says "Change Photo". "Change Photo" instead would mean ImageField's
  Replace button changes to match, so a person meets one word for it.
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
- **The auth changes that wait for a major** (the December 2026
  review, plan step 16).
  - The `__Host-` cookie prefix: renaming `session_id` signs every user
    out once, needs `Secure` (so `COOKIE_SECURE=true` even on local
    http), and breaks an app's tests that set the cookie by name.
  - `form-action 'self'` in the app's default policy: every app's
    `backend/tests/test_security_headers.py` fails until it updates
    `e2e/content-security-policy.txt`. The OAuth pages have it now; an
    app can opt in today with `csp_extra={"form-action": ["'self'"]}`.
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
- **AppShell edge to edge on a phone** (the AppShell review, #631).
  Blocked: needs a real-iPhone check: an iPhone with a notch, portrait and
  landscape, in Safari and as a home-screen app. Chromium's emulated
  insets are all that has checked it. Look at:
  - Landscape: the sidebar's icons (open and as the rail) and the header's
    right-hand buttons clear the notch either way round, and the page
    colour, SessionView's dark stage and ImageViewer reach the screen's
    edges.
  - Portrait, as a home-screen app: the header sits under the clock, not
    behind it and with no empty band above it; the bottom bar's labels sit
    just over the home bar.
  - A note being edited: the format row sits right on the keyboard, with
    no gap, and clears the home bar once the keyboard is hidden.

  Went ahead with each of these; the first two are looks:
  - The desktop sidebar grows by the notch (a 16rem sidebar is 16rem plus
    59px in landscape), so its icons keep their width. Keeping it 16rem
    instead would squeeze the labels.
  - A sheet from the bottom stands clear of the side insets, the dimmed
    page showing beside it. Full width instead would mean every sheet's
    content padding for the notch itself.
  - The header isn't pinned, so where a phone reports a top inset the page
    scrolls behind the clock. The app asks for no see-through status bar,
    so iOS should keep the page below it. Pinning the header instead would
    cost every page 56px while scrolling.
- **Reading a value off a chart by pointer, touch or keys** (the
  2026-12-09 charts review, #576). Blocked: needs a look. The issue says
  so itself: the rule drawn at the point, and where the readout sits on
  the plot's plate (over the line, at the plot's top, beside the
  legend), on LineChart, MultiLineChart and StackedAreaChart. The
  behaviour (one Tab stop, Left/Right/Home/End, touch that follows the
  finger, a polite announcement, Escape back to the mark) is additive
  once the look is picked; an options page of two or three readout
  places in both themes would settle it.
- **Board's saving mark on a card** (the Board review, #533). Went ahead
  with `onMove` returning the save's promise (over an `isSaving`
  predicate): the board then knows when a save settles and announces a
  refusal. While it saves the card is `aria-busy` and `renderCard` gets
  `{ saving }`, but the board draws no mark of its own. Blocked: needs the
  developer's look at the mark on a card (the review's "Needs a look"):
  where it sits and what it is (the foundation's `Saving`, a dimmed card).
  Until then an app draws its own from `saving`.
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
- **FilterBar improvements: what the group left** (the FilterBar
  review, [`reviews/2026-12-09-filter-bar-improvements.md`](reviews/2026-12-09-filter-bar-improvements.md)).
  - #619 (filters make their own chips, Clear and Clear All) is built,
    in the package, the template and the harness, not prototyped on a
    homebase list first. Decisions to check:
    - Went ahead with keeping the Filters panel's controls mounted,
      hidden, while it's closed (Base UI's `keepMounted`), so they report
      their chips. Rendering each control a second time only to report
      would mean two copies of each control's state (FilterDate's half
      picked range).
    - Went ahead with batching inside `useTableUrlState`: while the bar's
      Clear runs, its setters queue and write one URL update. The bar
      taking the list's `setFilters` instead would mean an app prop to
      pass and a filter-name map, which is the wiring the issue removes.
    - Went ahead with "either chip prop given, the bar draws exactly the
      chips passed" (per bar, not per prop); `onClear`/`onClearAll` win
      one by one. Per prop would mean a list passing only `active`
      suddenly gains its primary filters' chips.
    - Went ahead with mount order for the chips: a filter mounted later
      (shown on a condition) puts its chip last. Sorting by place on the
      page would mean each control handing the bar its element.
    - Went ahead with `filterBar.primaryActive`/`active` being `undefined`
      without the `chips` option (were `[]`), so a spread doesn't switch
      the filters' own chips off. An app reading `.length` on them would
      need `?? []`.
    - Went ahead with new words in the template: "Any Status" (was "All
      Statuses"), the yes/no filter labelled "Stock" ("Stock: Out of
      Stock"), "Any Extra Category", and the filters named by their label
      ("Status", "Tags") in place of "Filter by …".
