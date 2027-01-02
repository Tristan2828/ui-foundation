# Changelog

Notable releases and what an app must do to take them. Since 4.34 a
release is cut only when a PR bumps the version (#231), so each one has
an entry here covering every PR since the last. Before that every merge
published a patch, with its `release-smoke` result in the notes; those
are listed on the
[releases page](https://github.com/Tristan2828/ui-foundation/releases).

## What an app must do, by version (6.x)

Every row also means: bump both packages to that version and run
`npx ui-foundation sync`. A summary only: an app taking a release still
reads its entry below, which has the details and the optional steps.
"Migration" is one to copy from `foundation_backend/migrations/` into the
app's chain, renumbered, and run before the new version serves.

| Version | Migration | What else an app must do |
|---|---|---|
| 6.82.1 | None | Run `npx ui-foundation sync` and commit what it writes ("Card sizes" in `tv.md`); nothing else: only cards with two title lines or more change, and a focused one's title stops at 4 lines in a `Shelf` and 3 in a `CardGrid`, so it no longer covers what is below; with the density's own type size in a shelf, set `--tv-focus-title-lines: 3` too |
| 6.82.0 (not published: take 6.82.1) | None | Run `npx ui-foundation sync` and commit what it writes ("Card sizes" and passages of `tv.md`); nothing else: a card that sets none of the new custom properties looks as it did; optional, for a couch app: two title lines, smaller words and small badges on small cards, `MediaBadge` in place of a pill of the app's own, `BASE_CONTROLS` for a legend or a guide; optional, for any app: `pg_isready -h 127.0.0.1` in its own Postgres health check |
| 6.81.1 | None | Run `npx ui-foundation sync` and commit what it writes (passages of `tv.md`); nothing else: a couch toast still up no longer takes down a desk screen that opens, a short note's Keep Mine is never left at the screen's bottom, and a couch menu keeps focus while the page behind waits for an item; an app that calls `toast.dismiss()` as its desk screens open can stop |
| 6.81.0 | None | Run `npx ui-foundation sync` and commit what it writes ("A remote" in `tv.md`); nothing else, unless it is a couch app with `PLAYER_CONTROLS` in its table: Enter now plays and pauses, and so do the keyboard's media keys, so an action of its own on Enter in a player goes; optional, for a couch app on a TV with only its own remote: `remote`, `holdSelect` and `onBackAtRail` on `TvShell` |
| 6.80.0 | None | Run `npx ui-foundation sync` and commit what it writes ("Records under another record" in `add-an-entity.md`); nothing else: an entity that sets neither field answers as before; optional: `nested_paths` (and `address_nested`) on an `McpEntity` whose records the app shows under a parent, so a chat reaches one by the link the app gives it |
| 6.79.0 | **Yes**, every app (`0023_read_key_scopes`; without a `read_keys` table, take out its lines) | Copy and run the migration before the new version serves, or every write that logs fails; nothing else: keys made before still only read; optional: `register_scopes` and `create_read_key … --scope <name>`, for another app's server that writes to named routes (`docs/consuming.md` "Keys that may write, for named routes only") |
| 6.78.0 | None | Run `npx ui-foundation sync` and commit what it writes (`tv.md`, "Records that live in another app" in `add-an-entity.md`); a couch app drops a negative margin that took back the shell's room at the foot of a page; optional: `current` on a `MediaRow`, `sidebarRoute` in the a11y suite, the type `ItemProps` from `/tv`, `titles` on an `McpEntity` whose records live in another app |
| 6.77.1 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `tv.md`); nothing else: on a couch app's search page used with the keys or the mouse, Back lands on the result the page was left on, not on the text box; an app that put focus back on that result itself can stop |
| 6.77.0 | None | Run `npx ui-foundation sync` and commit what it writes ("Section accents" in `design-language.md`, "A section's own colour" in `tv.md`); nothing else: an app that names no accent looks as it did; an app on `core.css` that names one imports `palettes/accent-red.css`; optional: `usePageAccent('red')` or `accent="red"` for a section with a colour of its own |
| 6.76.0 | **Yes**, every app with `read_keys` (`0022_read_key_paths`) | Nothing else; for another app's server, a key made with `create_read_key … --only <path>` in place of one that reads everything (`docs/consuming.md` "Read keys limited to paths") |
| 6.75.0 | None | Run `npx ui-foundation sync` and commit what it writes ("A context that stops for good" in `timed-screens.md`); nothing else: a start or resume click restarts or replaces an audio context iOS left dead, so a timer's sound comes back without reloading; optional: `onAudioMended` for a sound log |
| 6.74.0 | None | Run `npx ui-foundation sync` and commit what it writes (lines of `cell-patterns.md` and `add-an-entity.md`); nothing else: on a phone, a `meta.fill` column with columns folded under it no longer keeps 12rem, so a button beside it stays on screen; optional: `onKeyOpen` on a DataTable whose rows open on an editor |
| 6.73.0 | None | Run `npx ui-foundation sync` and commit what it writes (passages of `tv.md`); nothing else; optional, for a couch app: `toastUndo` on the player's `FocusGroup`, so a toast's Undo can be pressed there |
| 6.72.0 | None | Run `npx ui-foundation sync` and commit what it writes ("Walls between modules" in `add-an-entity.md`); nothing else; optional: `moduleWalls` in `eslint.config.js`, for an app of modules that never import each other, in place of a lint rule of its own |
| 6.71.3 | None | Run `npx ui-foundation sync` and commit what it writes (a passage each of `cell-patterns.md` and `add-an-entity.md`); nothing else: a record renamed elsewhere no longer stops a save of its text, and the change a long text sends as the page goes covers whole lines (a test that pinned that change's `insert` looks again) |
| 6.71.2 | None | Nothing: a pooled database connection is tested before it is used, so a Postgres restart no longer fails the next request |
| 6.71.1 | None | Run `npx ui-foundation sync` and commit what it writes (two lines of `add-an-entity.md`); nothing else: a phone's toasts sit above an open sheet, a locked read gives the row as it is, a chat's `edit_text` never overwrites a save made meanwhile, and an id too large for its column is a 404; optional: drop an app's own check of an id's size before `get_or_404` |
| 6.71.0 | None | Run `npx ui-foundation sync` and commit what it writes (the AGENTS.md block, `controls.md`, the new `tv.md`); nothing else, unless it is a couch app: that one is built from `/tv` (`docs/foundation/tv.md`) |
| 6.70.1 | None | Run `npx ui-foundation sync` and commit what it writes (a line each of `cell-patterns.md` and `add-an-entity.md`); nothing else: a long text changed elsewhere while another tab is in front keeps its caret and scroll, and a phone's toasts sit above an open dialog's buttons |
| 6.70.0 | None | Run `npx ui-foundation sync` and commit what it writes ("The line that matched" in `cell-patterns.md`, "A list of summaries" in `add-an-entity.md`); nothing else; optional: `titleLine` and `MarkedWords` for a list whose search looks through long text, and a list of summaries (`entityGateway`'s fifth type, `summaryRows`) for one that sends every row's long text |
| 6.69.0 | None | Run `npx ui-foundation sync` and commit what it writes (a passage each of `design-language.md` and `add-an-entity.md`); nothing else: a star pressed in a row that opens a record no longer opens it too; optional: `lanes` on a `MultiLineChart`, for what happened on the same dates; `audit_dependency`, for an app whose writes are saved by a session of its own |
| 6.68.0 | None | Run `npx ui-foundation sync` and commit what it writes ("When the sign-in ends" in `design-language.md`, lines of `cell-patterns.md` and `add-an-entity.md`); a test that expects `/login` after a 401 mid-page expects the box instead; a key listener of the app's own on the window ignores keys while `useAuth()`'s `signInEnded` is true |
| 6.67.1 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `cell-patterns.md`); nothing else: a field open for editing shows a text it sent itself when that text is put back later (a version restored, an Undo) |
| 6.67.0 | None | Run `npx ui-foundation sync` and commit what it writes (a passage of `design-language.md`, a line of `controls.md`); nothing else; optional: `fill` on a bare `AppShell`, for a page that reaches the window's bottom |
| 6.66.2 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `cell-patterns.md`); nothing else: on a touch screen, a long note's pinned status line sits above the editor's row of tools, and a phone's toasts above both |
| 6.66.1 | None | Run `npx ui-foundation sync` and commit what it writes (a passage of `cell-patterns.md`); a long text's `saveChange` sends through `sendNow`, not `mutateAsync`; nothing else |
| 6.66.0 | None | Run `npx ui-foundation sync` and commit what it writes ("Leaving the page" in `cell-patterns.md`); nothing else; optional: `saveChange` on a long text, with `apply_text_change` in its router, so a long note closed mid-sentence keeps its last words |
| 6.65.0 | None | Run `npx ui-foundation sync` and commit what it writes (`timed-screens.md`); optional: `fit` and `SessionStageTime` on a timed screen that runs off a short, wide screen |
| 6.64.1 | None | Nothing: a tap on a button under a note, with the page scrolled to its end while the note has the focus, lands on a touch screen again |
| 6.64.0 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `design-language.md`); the way-out link or button of a not-found state now reads "Back to …" (a test that looks for "Back To …" looks for the new casing) |
| 6.63.0 | None | Nothing; optional: React Router 8 (Node 22.22 or later) and MSW 3 (`onUnhandledRequest` becomes `onUnhandledFrame`, a new worker file), each on its own (the entry below) |
| 6.62.0 | None | Run `npx ui-foundation sync` and commit what it writes (the AGENTS.md block, `timed-screens.md`, `upgrading.md`); optional: `viewport-fit=cover` in `index.html` to fill a phone's screen, `backend/requirements-lock.txt` to lock what the image installs (`docs/consuming.md`) |
| 6.61.1 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `cell-patterns.md`); nothing else: on a touch screen, a long note's last line scrolls clear of the editor's keyboard row again |
| 6.61.0 | None | Run `npx ui-foundation sync` and commit what it writes (a passage of `cell-patterns.md`); nothing else; optional: `groupBy.fold` on a list edited in place |
| 6.60.0 | None | Nothing; optional: `afterRecordSaves(queryClient, detailKey)` in place of reading a record's saves by their mutation key |
| 6.59.0 | None | Run `npx ui-foundation sync` and commit what it writes (a line of `cell-patterns.md`); a filled field's status line now shows right under its text (a test that looked for it at the field's bottom looks again); optional: drop a width condition on the editor's `fill` |
| 6.58.0 | None | Run `npx ui-foundation sync` and commit what it writes (cell pattern 29, the feedback table in `add-an-entity.md`, a line of `design-language.md`); a `kind: 'switch'` fact whose save both rejects and toasts says it twice, so drop the toast (`toastOnError: false`); an app that pins SQLModel moves to 0.0.51; nothing for the editor (Milkdown 7.26 and its two list fixes) or the voice model's download; optional: `SaveOnPick` and `ActionError look="line"` for a refused pick |
| 6.57.0 | None | Run `npx ui-foundation sync` and commit what it writes ("A picked button" in `design-language.md`, a line of `cell-patterns.md`); drop any class of the app's own that colours a picked outline `Toggle` or `ToggleGroupItem` (`aria-pressed:bg-…`, `aria-pressed:text-…`), or check it sets both the fill and the words; a coloured icon inside one needs a colour for the picked button |
| 6.56.0 | None | Run `npx ui-foundation sync` and commit what it writes ("Status marks" in `design-language.md`, a line of `cell-patterns.md`); an app with an exhaustive `Record<StatusKind, …>` of its own adds `next` and `again` (`tsc` names it), and a bare `StatusLegend` lists eight kinds (pass `kinds` for the ones the screen shows); optional: move a status to `next` or `again` |
| 6.55.0 | None | Run `npx ui-foundation sync` and commit what it writes (the filters passage in `cell-patterns.md`); nothing else: ↓ in FilterBar's search, in DataTable's toolbar, moves to the first row (a test that pressed ↓ in a search box expecting the caret to stay may need to look again); optional: `search.autoFocus`, and DataTable's `ref` with `useFocusOnArrival` for a search box of the app's own |
| 6.54.0 | None | Run `npx ui-foundation sync` and commit what it writes (the images passage in `cell-patterns.md`); nothing else: a copy out of the editor carries its pictures, and a paste puts a carried picture in its place |
| 6.53.0 | None | Nothing; an outline's jump into a RichTextEditor that can be typed in puts the caret at the end of the heading's line, not on a touch screen (a test that expected its fold button focused reads the text's focus); a workaround for the test sign-in helper's 1-day session can go |
| 6.52.0 | None | Run `npx ui-foundation sync` and commit what it writes (the design language's quick-add, stepper and scale rules); apps still on `react-router` 7.18.4 update to 7.18.5 or later |
| 6.51.0 | None | Run `npx ui-foundation sync` and commit what it writes (the upgrade steps move to `docs/foundation/upgrading.md`); optional: `NotFoundRoute` and `defineNotFoundSuite` for an unknown address, `register_job`'s `at=` and `keep=`, a database named for the app (`docs/consuming.md`) |
| 6.50.0 | None | Nothing; an outline's rows are finger-sized on a touch screen; optional: `NotesOutlineSheet` and `useOutlineHeadings` for a note's outline where there's no room beside it |
| 6.49.1 | None | Nothing |
| 6.49.0 | None | Nothing; a removed `ListEditor` row no longer strikes its marks; optional: `ListEditorBadges` for an item's own badges |
| 6.48.0 | None | Nothing; RowOrder's ⋯ menu grows to its longest item (at least as wide as before); optional: `ListEditor`'s draft props (`removed`, `onRestore`, `rowMenu`, `menu`, `marks`, `below`, `header`), `ListEditorMarks`, `RowOrder`'s `menuItemsBefore` and `menuOnly` |
| 6.47.0 | None | Nothing; optional: `GuidePage`, `guideCoverage`/`guideSectionPaths`, `GuidePointer`/`useGuideFirstVisit` for an app's guide page; an app with one palette imports `styles/core.css` and its palette's files instead of `styles.css` (`docs/consuming.md`) |
| 6.46.0 | None | Nothing; a `crud.page` list sorted by a timestamp, descending, breaks its ties newest id first; optional: `page(then=...)`, `entityQueries`' `alsoInvalidates`, a state screen's `api.query` |
| 6.45.0 | None | Nothing; an unlabelled sideways table's scroll box is a `group`, not a `region`; a phone add row in a `phoneUnder` table is one wrapping line |
| 6.44.0 | None | Nothing; a read code block has one more Tab stop and Task List's shortcut shows 7; optional: `fill` for a note that is the page, `holdKeysForNextEditor({ fromText: true })` for New Note from inside a note, `pwa({ shareTarget })` to be offered in Android's share sheet |
| 6.43.0 | None | Nothing; optional: `DateChoices`' `groups` (icon rows), `calendar` and `actions`; `countFrom` on a bottom bar group |
| 6.42.0 | None | Nothing; optional: delete a list's hand-written chips, `multiChip` helper and Clear All, letting FilterBar draw them (`docs/consuming.md`) |
| 6.41.0 | None | Nothing; optional: `entityQueries` for an entity's query hooks (`docs/consuming.md`) |
| 6.40.0 | None | Nothing; optional: `entityGateway` (and `listQueryParams`) from `/gateway` for an entity's gateway module |
| 6.39.0 | None | Nothing; optional: `scoped`, `live_or_deleted`, `page` and `sort_pattern` from `foundation_backend.crud` for an entity's list |
| 6.38.0 | None | Nothing; optional: `defineStateSuite` for a screen's state tests, `foundation_backend.crud` for an entity's router |
| 6.37.0 | None | Nothing; a table that scrolls sideways has one more Tab stop; optional: `groupTotals`, `RowGroup.category`, several `totals` rows, `detailWidth="wide"` |
| 6.36.0 | None | Nothing; optional: `useGridFocus` for a pad across a grid of cards, `McpEntity.aliases` when an entity's pages move |
| 6.35.0 | None | Nothing; optional: a column's `meta.phoneUnder` folds it under another on a phone (a record's own rows fit instead of scrolling sideways) |
| 6.34.0 | None | Check stored recurrences for a zone in another case or a time ending in a newline (now refused); optional: `plainThemes` in the a11y suite |
| 6.33.0 | None | Lint: a palette class outside `className` or `window.fetch` now fails; mock mode: an unhandled `/api` request fails naming itself; optional: `check-lint-disables` |
| 6.32.0 | None | Nothing; a list with a `defaultView` says "No <noun> yet" at its plain address; optional: `useTableUrlState`'s `query`/`filterBar`/`empty`, `query={…}` on the composites |
| 6.31.0 | None | Nothing; optional: a record's own rows on `RelatedTable`, a list's `defaultSort` and `{...list.table}`, the dev Postgres on `127.0.0.1` |
| 6.30.0 | None | Notes headings follow the text: drop `headingFrom="text"`, pass `headingFrom="hash"` to keep the old rule; a Board drawing its own saving mark drops it; tests meet a Tab stop per chart |
| 6.29.1 | None | Nothing |
| 6.29.0 | None | A schedule on the 29th to 31st falls on a short month's last day instead of skipping it (a test that expected the skip changes) |
| 6.28.0 | None | An empty `EditableValue` shows the dash (a test expecting nothing there reads it); the rest is optional |
| 6.27.0 | None | An app importing `ui/alert` gets a lint warning (fails `--max-warnings 0`) until it moves to Notice, ActionError or ErrorState; a single `~` no longer strikes through (write `~~`); optional: Postgres 19 for the dev database |
| 6.26.0 | None | Tests that read `ModuleCard`'s "Retry"/"Couldn't load" or press Try Again on a not-found read Try Again and the kind's title; a `ListHeader` in `pageHeader` now shows the total (`count={null}` to hide it); rows key by `id` without `getRowId` |
| 6.25.0 | None | Nothing; an `onCuesRecovered` callback now also runs once just after Go, so one that assumed only interruptions (a log line, a message) allows for it |
| 6.24.1 | None | Nothing; an app from the template may take its fixes by hand (the entry below) |
| 6.24.0 | None | Fix (or allow by its text) any page error or `console.error` its tests now fail on; an own endpoint that answers 200/201 with an empty or non-JSON body answers 204; pages posting to the API from another origin pass `cross_site_writes=True` |
| 6.23.1 | None | `npm update dompurify`; move any `npm:` alias, git, URL, `file:` or dist-tag spec in `package.json` to a registry range (`check-deps` refuses them) |
| 6.23.0 | None | Jobs answer 403 to a run by hand until the app calls `allow_jobs(...)`; `APP_ENV` must be `production`, `development` or unset; decide whether sign-up stays open (`docs/deploy.md` step 6) |
| 6.22.1 | None | Nothing |
| 6.22.0 | None | Nothing |
| 6.21.0 | None | An app with its own `src/components/ui/kbd.tsx` deletes it and imports the package's `Kbd` |
| 6.20.0 | Only to turn read keys on (`0021_read_keys`) | Nothing; read keys are opt-in (`docs/consuming.md` "Read keys") |
| 6.19.0 | None | A phone-width e2e test that clicks a list row's button goes through its ⋯ menu; a page using `max-md:-mx-3` switches to `usePagePadding('compact')` |
| 6.18.1 | None | Nothing |
| 6.18.0 | None | Nothing |
| 6.17.0 | None | Nothing |
| 6.16.0 | **Yes**, every app with `job_runs` (`0020_job_run_starter`) | The app's `openapi.yaml` gains `JobRun.userId` and `JobRun.params`; tests comparing a whole `lastRun` gain both |
| 6.15.1 | None | Nothing |
| 6.15.0 | None | Nothing |
| 6.14.0 | None | Nothing |
| 6.13.2 | None | Nothing |
| 6.13.1 | None | Nothing |
| 6.13.0 | **Yes**, every app with `job_runs` (`0019_job_run_log`) | The app's `openapi.yaml` gains the jobs changes (`docs/consuming.md` "Jobs run by hand") |
| 6.12.2 | None | Nothing |
| 6.12.1 | None | Nothing |
| 6.12.0 | None | Nothing |
| 6.11.1 | None | Nothing |
| 6.11.0 | **Yes**, every app with `mcp_audit_log` (`0018_audit_log`, the table renamed `audit_log`) | Tests, scripts and docs that name `mcp_audit_log` name `audit_log` |
| 6.10.0 | None | Nothing |
| 6.9.0 | None | Nothing |
| 6.8.0 | None | Nothing |
| 6.7.0 | None | Nothing |
| 6.6.1 | None | Nothing |
| 6.6.0 | None | Nothing |
| 6.5.0 | None | Nothing |
| 6.4.0 | None | Nothing |
| 6.3.0 | **Yes**, every app (`0017_user_disabled_at`) | Add `SecurityHeadersMiddleware` in `main.py` and allow what the app loads from other origins; an app on zod 4 copies `src/lib/zod-jitless.ts` |
| 6.2.0 | None | Nothing; Change Password is opt-in (`docs/consuming.md`) |
| 6.1.2 | None | A test that finds `FilterDate` by its old default words ("Any due date") uses the new ones |
| 6.1.1 | None | Nothing |
| 6.1.0 | None | Nothing |
| 6.0.0 | None | **Major:** an app that names `graphite-sky` changes it (`docs/consuming.md` "Moving a 5.x app to 6.0") |

## 6.82.1 — A focused card's title stays clear of what is below

npm package and `ui-foundation-backend` 6.82.1 (the backend doesn't
change). No migration. 6.82.0 was never published: an app goes from 6.81.1
to this version and takes both entries. Only a couch app that set two title lines or more
on its cards changes.

- **A focused `MediaCard`'s title stops at four lines in a `Shelf` and three
  in a `CardGrid`**, then an ellipsis. It ran to six, over the next shelf's
  heading or the top of the card below. It never has fewer lines than at
  rest, so from 3 `title-lines` in a grid or 4 in a shelf, focus opens no
  more of it.
- **The background behind the words** reaches past them to the sides only.
- **The limits are custom properties:** `--tv-focus-title-lines` and
  `--tv-grid-focus-title-lines`, for `<html>` or any part of a page. Four
  lines are clear of the next heading with the small type in "Card sizes"
  (`docs/foundation/tv.md`), not with the density's own size, which needs 3.

How an app adopts it: bump both packages to 6.82.1, run
`npx ui-foundation sync` and commit what it writes. A test that expected
more lines on a focused card expects four, or three in a grid.

## 6.82.0 — TV kit: smaller cards, and the kit's own controls

npm package and `ui-foundation-backend` 6.82.0 (the backend doesn't
change). No migration. Only couch apps change, and the template's Postgres.

- **A `MediaCard`'s words and badges can be smaller**, from custom
  properties set on `<html>` or on any part of a page, for each shape
  (`landscape`, `portrait`): `--tv-<shape>-title-lines`, `-title-size`,
  `-title-leading`, `-meta-size`, `-meta-leading` and `-badge` (`small`).
  With none set, a card looks as it did.
- **From two title lines, the focused card shows its whole title**, up to
  six lines, drawn over what is below. Nothing moves, in a `Shelf` or a
  `CardGrid`; the page scrolls for it only where the foot of the screen
  would cut it off. A browser without CSS style queries keeps one line and
  the full-size badge.
- **`MediaBadge`** is the badge text in a card's corner gets, for one passed
  as an element: `tone="primary"` for the main colour. It changes size with
  the rest; a pill of the app's own doesn't.
- **`BASE_CONTROLS`** (and its type `BaseAction`) are the kit's own actions,
  the rows `FocusProvider` binds, for a legend or a guide of every button.
- **The directions have names on a remote:** `RemoteButton` gains `Up`,
  `Down`, `Left` and `Right`. With `remote`, a direction that has words
  (`does`) is now in the hint bar, as it was with a pad or the keys.
- **`ItemProps` has `disabled`**, so `MediaCard`, `MediaRow`, `TvRow` and
  `TvButton` take it: focus passes the item by, and a click does nothing.
- **The template's Postgres is healthy only once the real server is up.** Its
  health check asks over TCP (`pg_isready -h 127.0.0.1`). On a first start
  the image runs a temporary server on the socket alone, which the old check
  took for the real one.

How an app adopts it: bump both packages to 6.82.0, run
`npx ui-foundation sync` and commit what it writes. For smaller cards, set
the custom properties as "Card sizes" in `docs/foundation/tv.md` has them,
and give `MediaBadge` to a corner that had a pill of its own. An app that
wrote out the kit's directions, `select` and `back` for a list of buttons
uses `BASE_CONTROLS` instead. A `Record` over every `RemoteButton` gains the
four directions (`tsc` names it). An app's own `docker-compose.yml` adds
`-h 127.0.0.1` to its `pg_isready`.

## 6.81.1 — A couch toast stays off the desk, and Keep Mine under its text

npm package and `ui-foundation-backend` 6.81.1 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`TvToaster` takes its toasts with it.** A `tvNotify` toast still up when
  a desk screen opened was drawn again by the desk's `Toaster`, threw "A
  couch part needs a <FocusProvider>" and took the page down. Now
  `TvToaster` dismisses the toasts `tvNotify` showed as it unmounts, and only
  those: a toast of the desk's stays. Another `TvToaster` mounting in its
  place (the next couch screen, or StrictMode's second mount) keeps them up.
  An app that calls `toast.dismiss()` as its desk screens open can drop it.
- **A filled note's status line no longer sticks to the screen's bottom.**
  On a touch screen, in a note whose text fills its field (`fill`), a
  refusal or a conflict that came just as the editor was drawn could leave
  its line, Keep Mine and Show Saved included, pinned above the row of tools
  instead of under the text, until the field was drawn again. The buttons
  worked and nothing typed was lost. The line's room is now its own height
  and gap, not how far down the page it happened to be.
- **A couch menu keeps focus while the page behind waits for an item.** With
  a `request()` not met yet (a list still loading), closing a menu or dialog
  left nothing focused, and so did an `ActionMenu` going back from a
  sub-page after one was made. Closing now gives focus back, the menu's page
  is entered, and the request is still met once its item is drawn. An item
  that leaves the page while a request waits is still not replaced meanwhile.

## 6.81.0 — TV kit: a TV's own remote

npm package and `ui-foundation-backend` 6.81.0 (the backend doesn't
change). No migration. Only couch apps change.

A couch app can run on an Android TV with only the TV's remote: arrows, OK,
Back, Play/Pause, Rewind and Fast-Forward, which reach the page as keys.

- **`remote` on `TvShell`:** the keys are a remote's, a fourth value of
  `useInputMode()` (`remote`). The hint bar, a player's Back and a toast's
  Undo name its buttons: OK, Hold OK, Back, Play/Pause, Rewind,
  Fast-Forward. A `Control` names its own in a new field, `remote`; one with
  none is left out of the hints. Typing is on the on-screen keyboard, where
  Back deletes a letter, then cancels.
- **`holdSelect` on `TvShell`:** the action that holding Enter or the pad's
  bottom button for half a second runs, such as `menu`. Where it is taken, a
  short press acts on the release; everywhere else a press acts at once, as
  before.
- **`onBackAtRail` on `TvShell`:** called when Back is pressed in the rail,
  with the section the page is in.
- **`PLAYER_CONTROLS` has more keys:** Enter and the Play/Pause key on
  `playPause`, Rewind on `seekBack`, Fast-Forward on `seekForward`. A
  Play/Pause key the browser has just answered itself isn't counted again.
  This is the one change for an app that passes no new prop.
- **`useControls` takes `onButtonUp`,** called as a pad button is let go.
- **For tests, `tvFocus(page).mode()`** can be `remote`.

How an app adopts it: bump both packages to 6.81.0, run
`npx ui-foundation sync` and commit what it writes. For a TV's remote,
follow "A remote" in `docs/foundation/tv.md`. A `switch` or a `Record` over
every `InputMode` gains `remote` (`tsc` names it).

## 6.80.0 — AI chats: a record reached by its address under its parent

`ui-foundation-backend` and npm package 6.80.0. No migration. An entity
that sets neither new field answers exactly as before.

- **`nested_paths` on `McpEntity`** (optional): the app's addresses for a
  record it shows under its parent, before `/<id>`, with the parent's id
  as `{field}`, a field of `out` by its wire name:
  `nested_paths=("/tasks/{taskId}/pages",)` for a task's pages at
  `/tasks/<task>/pages/<id>`. Until now only `path` reached such a record,
  so a chat that followed the link in the parent's notes was told it
  "isn't a record address".
- **That address opens the record by its own id** in `fetch`, `update`,
  `edit_text` and `delete`, as a path or a full link, with a query or a
  trailing `/`. The record's `{field}` must hold the id the address
  gives: under any other parent the answer is "No page at
  /tasks/81/pages/5: page 5 isn't under task 81.", with nothing of the
  record and nothing written. A segment that isn't a number is no record
  address. `restore` takes `path`'s address only, as a deleted record's
  parent can't be read; `delete`'s answer names it.
- **`address_nested=True`** (optional) makes answers give the first nested
  path, filled from the record (`fetch`, `list`, `search`, and each
  write's answer). A record with no parent, and a relation's link, are
  given under `path`. The tools' descriptions and the server's
  instructions name the nested form whenever an entity has one.
- **The backend refuses to start** on a nested path that can be the same
  address as any entity's `path`, alias or other nested path, that isn't
  segments and `{field}`s, starts with a `{field}` or names none, is
  under `/api`, or whose field isn't a whole number of `out` (or is `id`);
  and on `address_nested` with no nested path.

How an app adopts it: bump both packages to 6.80.0, run
`npx ui-foundation sync` and commit what it writes. Then, optionally, for
each entity whose records the app shows under a parent, set
`nested_paths` (and `address_nested`, for answers that give that address)
in `backend/app/mcp_entities.py` (`docs/foundation/add-an-entity.md`
"Records under another record").

## 6.79.0 — Keys that may write, for named routes only

npm package and `ui-foundation-backend` 6.79.0 (the npm package doesn't
change). **One migration to copy and run before upgrading, every app:**
`AuditEntry` reads and writes `audit_log.read_key`, so a write that logs
fails without it.

- **An app names a scope in code:** `read_keys.register_scopes(app,
  {"notes": [("GET", "/api/notes"), ("PATCH", "/api/notes/{note_id}")]})`,
  after its last `include_router`. A route the app doesn't have, by that
  method and path, stops the app at start; so does a sign-in, `/mcp` or
  OAuth route, or one whose router is also mounted (`app.mount`), which
  would open at the mount's address too.
- **`create_read_key <email> <label> --scope <name>`**, repeatable, makes a
  key that opens exactly the routes its scopes name, writes included, and
  is a 403 ("This key can't use this route") on every other route and
  method, reads included. The route the router matched is compared, never
  the address's text. An unknown scope is refused; the script loads the app
  from `--app` (`app.main:app`) to check. Not with `--only`.
- **Every other key still only reads,** `--only` keys included, and an app
  that registers no scope can't make one that writes. A scope a key holds
  and the app no longer registers opens nothing. Revoke a scope's keys when
  you remove it, and never reuse its name: a key still held would open the
  new routes.
- **A key never opens** `/auth`, `/mcp`, `/oauth` or `/.well-known`,
  whatever its scope says. That is now checked on the matched route's path
  too, so a proxy's path prefix (`root_path`) doesn't hide one.
- **The write log names the key:** `audit_log.read_key` holds the label of
  the key a write was made with, in the package's session and in one
  `audit_dependency` was given; null without a key. `Change.read_key` and
  the `history` tool show it. The key itself is never logged.
- **The wrong-key limits are unchanged.**
- **Rolling back:** a scoped key holds an empty `only_paths`, so 6.76.0 or
  later refuses it everywhere. **6.20.0 to 6.75.0 don't read that column
  and let it read every path its user can:** before rolling back that far,
  revoke every scoped key or set `READ_KEYS_ENABLED=false`.

How an app adopts it: bump both packages to 6.79.0 and run
`npx ui-foundation sync`.

1. Copy `foundation_backend/migrations/0023_read_key_scopes.py` into
   `backend/migrations/versions/`, renumbered after the app's last revision
   (the template's `0026`), and run it before 6.79.0 serves. An app
   without `read_keys` takes out the lines that name it.
2. Optional: register a scope, make a key for it, and copy "A key that may
   write" and the new rows of the template's `docs/deploy.md` "Read keys"
   into the app's.

## 6.78.0 — Couch screens: Back between pages, a list entered at its current row; AI chats: records in another app

npm package and `ui-foundation-backend` 6.78.0. No migration. Only couch
apps look any different, and an app that already uses the connector changes
nothing.

**Couch screens**

- **Back pressed before a new page is drawn goes back from that page.**
  React Router changes the address first and draws the page a moment
  later, longer on a busy machine or for a page loaded on demand. A Back
  in between was heard by the page being left, which sent focus to the
  rail: the press was lost. It now waits for the new page.
- **The page being left keeps the card it was left on.** Anything focused
  in that moment was saved as its place, so the next Back landed on the
  rail.
- **`MediaRow` takes `current`**, as `TvRow` does: a `TvList` with
  `enter="current"` is entered at it, for a season's next episode. The row
  is filled and says `aria-current`. Back to the page still lands on the
  row it was left on.
- **A page that fits the screen isn't scrolled.** `TvShell` keeps room at
  the foot of a page, and focus on a button down there scrolled a page
  that fits, its title out of view. A longer page still centres what is
  focused.
- **A toast shown over an open menu or dialog is drawn above its
  dimming**, not under it. Its Undo, which can't be pressed there, is
  hidden until the menu closes. A player with `toastUndo` shows it as
  before.
- **At a phone's width a `Shelf`'s and a `CardGrid`'s title is whole**,
  with the note and the place under it. From 768px up nothing changes.
- **`defineA11ySuite` takes `sidebarRoute`** (default `/`), the page it
  reads the sidebar from, for an app whose `/` has none.
- **`/tv` exports the type `ItemProps`**: what every part focus can land
  on takes.

**AI chats: records that live in another app**

- **`search` answers without an entity that can't be reached.** An entity
  whose `list` raises `ToolError` failed the whole search. Now the others
  answer, and the answer names that entity with the error's words, a search
  that finds nothing included. When no entity searched could be reached,
  the search is refused, as before.
- **`fetch` shows a related record that can't be read** as "(couldn't be
  read)" beside its address, when the related entity raises `ToolError`,
  and the fetched record still answers. A record just saved is shown the
  same way.
- **`titles` on `McpEntity`** (optional): `titles(session, user, ids)`
  gives the titles of many records at once, by id. `fetch` then asks once
  for all of a relation's ids, each given once, instead of calling `get`
  for each. An id left out shows as "(missing)". An entity without it is
  read as before.
- **Only `ToolError` counts as "can't be reached".** Any other exception
  still fails the tool and is reported.

How an app adopts it: bump both packages to 6.78.0, run
`npx ui-foundation sync` and commit what it writes. Then, in a couch app:

1. Drop a negative margin (or anything like it) that took back the
   shell's room at the foot, so a page that fits stayed still.
2. For a list with a next one: `enter="current"` on its `TvList` and
   `current` on that `MediaRow`.
3. A test that expects "Undo" in a toast while a menu is open looks after
   the menu has closed.
4. A spec that waited for the new page only to get past the lost Back can
   stop.

For a connector's entity that reads another app's API: raise `ToolError`
when that app doesn't answer, and give `titles` if other records point at it
(`docs/foundation/add-an-entity.md` "Records that live in another app").

## 6.77.1 — Back to a search page lands on the result, not on the text box

npm package and `ui-foundation-backend` 6.77.1 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **A `TvTextField` takes focus as it appears, except on Back.** On a
  page that puts the text box beside a list (a search page), Back to the
  page with the keys or the mouse in use landed on the box, which took
  focus as it appeared, before the page's restore was asked for, and was
  saved as the item to go back to. Now a page come back to whose saved
  item is another one leaves the box alone and lands on that item once
  the page is ready. A first visit, an arrow pressed on a page used with
  the pad until then, and a `TextEntry` opening still focus the box, and
  so does a page left on the box itself. The same holds in React's
  StrictMode, where effects run twice.
- An app that kept the last result focused and put focus back on it
  itself can drop that.
- The story `TV/App` Evening keeps its search text in the app, so Back
  finds the results again.

## 6.77.0 — A section accent: a second main colour for a page or a card

npm package and `ui-foundation-backend` 6.77.0 (the backend doesn't
change). No migration. An app that names no accent looks as it did.

- **An accent is a second main colour over a graphite palette**, named
  like `palette`: `red`, or `app` for the app's own (`ACCENTS`,
  `AccentName`, `AccentChoice`). It takes the place of the palette's main
  colour: the primary fill, the ring, links, progress bars, the active
  item's tint, the glow, the chart series but Silver's. The greys, the
  text and the status colours stay.
- **`usePageAccent('red')`**, in a page or a section's layout: everything
  on screen wears it, with dialogs, menus, toasts and a couch app's focus
  ring, from the page's first frame and with no fade, until the page goes.
  A page's wins over its layout's and the next page's over the one leaving.
- **`<Accent accent="red">`**, around an element or on it (`render`), and
  **`accent`** on `MediaCard`, `MediaRow`, `TvRow`, `TvButton` and
  `Focusable`: that element alone. What is opened from it wears it too,
  and the focus ring while focus is on it; the rest of the page doesn't
  change.
- **`accent="app"`** keeps the app's own colour inside either.
- **Delete buttons are quiet in the red**: `Button`'s `destructive` and
  `TvButton`'s `danger` are a dark fill with pale red words, so they don't
  read as the main button. Errors and statuses keep their red. In classes,
  `bg-destructive` is a button's fill and goes quiet;
  `bg-(--destructive)`, with or without an opacity, doesn't.
- **`styles/palettes/accent-red.css`** is its file. `styles.css` loads it.

How an app adopts it: bump both packages to 6.77.0 and run
`npx ui-foundation sync`. For a section with a colour of its own:

1. An app that imports `core.css` rather than `styles.css` adds
   `@import "@tristan2828/ui-foundation/styles/palettes/accent-red.css";`
   after its palette's files.
2. `usePageAccent('red')` in the section's layout.
3. On pages that mix sections, `accent="red"` on that section's cards, or
   `<Accent accent="red">` around them.
4. `<Accent accent="app" render={<span />}>` around the app's name, if it
   should stay in the app's colour.
5. A status the app fills or tints itself with `bg-destructive` inside a
   red part: `bg-(--destructive)`, so it stays the status red.

## 6.76.0 — A read key that reads only the paths it was made for

npm package and `ui-foundation-backend` 6.76.0 (the npm package doesn't
change). **One migration**, every app with `read_keys` (an app that
turned read keys on); an app without the table does nothing.

- **`create_read_key <email> <label> --only <path>`**, repeatable, makes
  a key that reads those paths and the ones under them, and is a 403
  ("This read key can't read this path") anywhere else. The check comes
  after the key is found good, as the method check does, so a wrong key
  is still a 401 and a refused path isn't a use (`last_used_at`).
  `create_read_key(session, user, label, only=[…])` in code.
- **Whole segments, and one way to write a path.** `/api/media/shows`
  opens `/api/media/shows/3`, never `/api/media/shows-private`. For a
  limited key, a path the server decoded into a `.` or `..` segment, an
  empty segment (a double slash), or one with a `%` or `\` left in it is
  a 403; a trailing slash is the same path, and an encoded letter reads as
  the letter. The paths given are checked the same way when the key is
  made.
- **A key made with no `--only` reads every path its user can**, as
  before; every existing key is one.
- **`read_keys.only_paths`**: a JSON array of strings in text, null for a
  key that reads every path, with its `COMMENT ON COLUMN`.

How an app adopts it: bump both packages to 6.76.0 and run
`npx ui-foundation sync`. An app with `read_keys`:

1. Copy `foundation_backend/migrations/0022_read_key_paths.py` into
   `backend/migrations/versions/`, renumbered after the app's last
   revision (the template's `0025`), and run it before 6.76.0 serves: the
   package's `ReadKey` reads `only_paths` on every key.
2. For another app's server, make a limited key and swap it in for the
   old one, then revoke the old one:

   ```bash
   cd backend && .venv/Scripts/python -m foundation_backend.scripts.create_read_key <email> "<label>" --only /api/media/shows
   cd backend && .venv/Scripts/python -m foundation_backend.scripts.revoke_read_key "<old label>"
   ```

3. Copy the new passage and rows of the template's `docs/deploy.md` "Read
   keys" into the app's.
## 6.75.0 — A click brings back the sound of an audio context iOS left dead

npm package and `ui-foundation-backend` 6.75.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`unlockAudio()` mends a dead context.** The cues kept one audio
  context for the page's life, so a page left open for days (a home-screen
  app) whose context iOS left `interrupted` with a `resume()` that never
  settled, or `running` with a clock standing still, stayed silent until
  it was reloaded: cues were booked on the dead clock with no error, and
  each tick's rebook landed on the same context. Now the start or resume
  click mends it, synchronously, before anything is booked:
  - a context saying `running` while its clock stood still for a second
    is restarted (suspended, then resumed once that settles), and replaced
    at the next click if its clock still stands;
  - one that had run and is stopped (not while a fallback line holds it),
    is closed, has a resume that hasn't settled in 2 s, or had the click's
    resume refused is replaced by a new context. Around a replacement, an
    audio session (`navigator.audioSession`) that isn't `"playback"` has its
    type changed and put back; `keepAudioAlive`'s `"playback"` is left
    alone.
  A watch 2 s after each click and `cuesInSync()` on the tick look for a
  frozen clock, so a context that dies in a run is mended by the next
  click. A replaced context is closed, its bookings silenced and its late
  events ignored; loaded lines play on the new one as clips; the new
  context's first run calls `onCuesRecovered()` once, and a restart's
  recovery does the same. A running context whose clock moves is left be.
- **`onAudioMended(callback)`**, new and optional: called with what was
  done and why (`AudioMend`: `action` `restarted` or `replaced`, `reason`
  an `AudioMendReason`), for a sound log. A log that wraps the browser's
  `AudioContext` sees a restart as `suspend()` then `resume()`, and a
  replacement as a new context made in the click and the old one's
  `close()`.

How an app adopts it: bump both packages to 6.75.0 and run
`npx ui-foundation sync`. A screen that calls `unlockAudio()` from its
start and resume clicks and rebooks in `onCuesRecovered()` needs nothing
else. For a sound log, optionally:

```ts
useEffect(() => onAudioMended(({ action, reason }) => log(`audio ${action}: ${reason}`)), [])
```

## 6.74.0 — A table says which row a key opens, and a folded name gives way on a phone

npm package and `ui-foundation-backend` 6.74.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`onKeyOpen` on DataTable**, `(row, event) => void`, off unless given:
  called as Enter is about to open a row's record, in the key press's own
  task and before anything opens. It covers a table's row and its title
  link, a phone's row (`phoneRow`) and a card's link to the record, with
  `opens` or `onRowClick`; never a click or a tap. An app whose records
  open on an editor holds what's typed next there, so no letter is lost
  between Enter and the editor. `event.preventDefault()` leaves the
  opening to the app.
- **On a phone, a `meta.fill` column with columns folded under it
  (`meta.phoneUnder`) has no least width.** It kept 12rem, which grows
  with the density, so at `large` and `extra-large` a button at the row's
  end was pushed off a 393 px screen. Now the name is cut and the folded
  lines wrap, and the button is whole. A `fill` column with nothing folded
  under it, and every table above 48rem, is as before.

How an app adopts it: bump both packages to 6.74.0 and run
`npx ui-foundation sync`. For a list whose records open on an editor,
optionally:

```tsx
<DataTable
  opens={{ kind: 'page', to: (note) => `/notes/${note.id}` }}
  onKeyOpen={() => holdKeysForNextEditor({ fromText: true })}
  …
/>
```

## 6.73.0 — The TV kit: a toast's Undo can be pressed in a player

npm package and `ui-foundation-backend` 6.73.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`FocusGroup` takes `toastUndo`:** while that trap is the one on top,
  the newest toast's Undo can be pressed. A trap keeps every action to
  itself, so in a player the Undo of `tvNotify` was drawn and did nothing;
  a player that skips a stretch by itself can now say so and take it back
  with one button. The toast is asked before the trap's own `actions`, as
  it is before a page's.
- **Off by default.** A menu, a dialog and `TextEntry` keep the action to
  themselves as before, over a player with `toastUndo` too, until they
  close.

**How an app adopts it:** nothing. A couch app adds `toastUndo` beside
`trap` on its player's group (`docs/foundation/tv.md` "The player").

## 6.72.0 — Walls between an app's modules, as a lint option

npm package and `ui-foundation-backend` 6.72.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`uiFoundation({ moduleWalls: { dir, entries, importers } })`** in
  `eslint.config.js`, off unless set, for an app whose modules are a
  folder each under one `dir` (`src/modules/<module>/`). It turns on a
  rule of the package's own, `ui-foundation/module-walls`:
  - A file in one module never imports from another.
  - With `entries` (`['module.tsx']`), a file outside `dir` imports a
    module only through those files.
  - With `importers` (`['src/app-modules.ts']`), only those files outside
    `dir` may import from a module; every other one imports nothing from
    one.
- It covers `@/` and relative paths, static and dynamic imports and
  re-exports, in `src/`. The gateway's import rule is untouched.
- **`check-lint-disables` refuses a comment that switches it off,** as it
  does the Hard Rules' lint.

How an app adopts it: bump both packages to 6.72.0 and run
`npx ui-foundation sync`. An app with a rule of its own that keeps its
modules apart deletes it and passes `moduleWalls: { dir: 'src/modules' }`,
with its own folder; a disable comment for the old rule has to go, not
move.

## 6.71.3 — A rename elsewhere no longer stops a save, and the change sent as the page goes covers whole lines

npm package and `ui-foundation-backend` 6.71.3. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **A field edited in place asks only when that field changed elsewhere.**
  A record's version is the whole record's, so one renamed on a phone
  refused the next save of its text on a laptop, which then said "This
  changed elsewhere" about words nobody else had touched. `useRecordUpdate`
  with `optimistic: false` (`useEditField`) now reads the record again
  after a 409 and, when the fields it sends are what they were on the
  record the save was built on, sends them again on the newer version:
  three times at most, each judged on a new read. A field that did change
  asks as before, and so does a save whose read fails. One refused with
  the version unchanged isn't sent again, nor is one that the save sent as
  the page goes has gone past. Another save of the record waiting its turn
  goes on the newer version too when nobody changed its fields. A quick
  action (`optimistic`, the default) is refused with its toast, as before.
- **The change a long text sends as the page goes (`saveChange`) covers
  whole lines.** It was the smallest one, so a line typed above one that
  begins the same way arrived without its first letters, and a picture's
  address could be cut in two. The server makes it as before; one that
  refuses it and keeps its `insert` now has the words whole. Past 15,000
  bytes of JSON (a very long paragraph) the smallest change is sent
  instead, so it still fits what a browser finishes after the page is
  gone. `textChange` and `text_change` are unchanged.

How an app adopts it: bump both packages to 6.71.3 and run
`npx ui-foundation sync`. A test that expected a conflict from a change to
another field, or that pinned a leaving change's `insert`, looks again.

## 6.71.2 — A Postgres restart no longer fails the next request

npm package and `ui-foundation-backend` 6.71.2. No migration.

- **The shared engine tests a pooled connection before using it
  (`pool_pre_ping`).** After the database restarted, the pool still held
  the connections the server had closed, and the first query on one raised
  an `InterfaceError`: a 500, or a failed job run. A dead connection is now
  replaced by a new one; SQLite is unaffected. `check_jobs_live.py` ends the
  pooled connections from the server's side on real Postgres and runs a query.

How an app adopts it: nothing to do. Bump both packages to 6.71.2.

## 6.71.1 — A toast leaves a sheet's buttons clear, a chat's edit never overwrites a save made meanwhile, and a too-large id is not found

npm package and `ui-foundation-backend` 6.71.1. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **On a phone, a toast sits above an open `Sheet` from the bottom,** as
  it does above a dialog since 6.70.1; above its `SheetFooter` when the
  sheet is too tall for a toast to fit above it, wherever that footer has
  been scrolled to. It lay over Clear Filters and Done in
  `SecondaryFilters`' sheet and Reset in `WidgetLayoutSheet`'s. A sheet
  kept mounted while closed (`keepMounted`) counts for nothing.
- **`get_or_404(lock=True)` gives the row as it is once the lock is
  held.** When the session had read the record before, SQLAlchemy handed
  back the old values, so a version check passed on a version that was no
  longer the record's. The object is now loaded again; what the caller had
  changed on it and not written yet is flushed first, so it's kept.
- **A chat's `edit_text` over a record saved meanwhile is refused, and
  the save kept.** It made the whole new text from the one it read and
  sent no version, so nothing could tell it was stale. It now sends the
  version it read, for an entity whose update takes `baseUpdatedAt`; the
  refusal tells the chat to fetch the record and make the edit again. An
  entity whose update takes no version is saved as before.
- **`get_or_404` answers 404 for an id its column can't hold,** by the
  column's own type (`smallint`, `integer`, `bigint`). Postgres's driver
  refused one before the query ran, a 500. `check_refs` and
  `check_item_refs` call such an id unknown (their field error), a push
  device's address is a 404, and a chat's `history` with one is refused
  as a missing record's is.

**How an app adopts it:** nothing. Optional: an app that checks an id's
size itself before `get_or_404` drops the check. A row the app locks with
its own `select(...).with_for_update()` still gives back what the session
had read before: add `.execution_options(populate_existing=True)` where
that matters. An id an app gives to `session.get` or a `where` of its own
isn't checked: use `get_or_404`, or bound it in the route.

## 6.71.0 — The TV kit: screens for a couch and a controller

npm package and `ui-foundation-backend` 6.71.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

A new entry, `@tristan2828/ui-foundation/tv`, is what an app for a TV and
a game controller is built from. The kit is ready to use; its guide is
`docs/foundation/tv.md`.

- **One focus across the whole app**, moved by the controller, the arrow
  keys and the mouse, with a ring that glides between items. It remembers
  each row's card, comes back to the same card after Back or a reload,
  and moves to a neighbour when a card is removed.
- **The screens' parts:** `TvShell` (the rail, the page, the hint bar,
  going back), `TvPage`, `PillTabs`, `Shelf`, `CardGrid`, `MediaCard`,
  `MediaRow`, `TvList`, `TvRow`, `TvButton`, `TvLoading`, `TvErrorState`.
- **Over the page:** `ActionMenu` with sub-pages, `TvDialog`, toasts with
  an Undo on a button (`tvNotify`), `useDiscardGuard`.
- **Typing:** an on-screen keyboard in two layouts that gives way to a
  text box when a real keyboard is used.
- **A player's chrome:** `PlayerChrome`, `SeekBar`, `useIdleChrome` and
  the buttons a player takes, `PLAYER_CONTROLS`.
- **For tests**, from `/testing`: `tvFocus` and `pressOnClock`.
- **`useControls` takes `dominantStick`**: a stick pushed diagonally is
  one direction. Off by default.

**How an app adopts it:** nothing, for an app used at a desk. The main
entry never loads the kit. A couch app follows the guide's "Setting an
app up".

## 6.70.1 — A note keeps its place behind another tab, a toast leaves a dialog's buttons clear, and a late answer leaves the offline notice up

npm package and `ui-foundation-backend` 6.70.1. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **A long text changed elsewhere keeps its caret when the focus isn't in
  it.** Its caret's line was noted only while the field had the focus, so
  a note kept mounted behind another tab started over with the caret at
  its end (`autoFocus="end"`), and coming back to it scrolled there. The
  editor now puts its caret back on the same line as it's built, without
  taking the focus or scrolling. In front with the focus elsewhere (a
  search box), it no longer takes the focus and jumps to its end; and keys
  held for a new note (`holdKeysForNextEditor`) no longer go to a note
  that starts over meanwhile.
- **On a phone, a toast sits above an open dialog's buttons:** above a
  confirm's sheet, or above the bar of buttons of a form that fills the
  screen. "Couldn't save …" lay over "Discard your changes?", so Keep
  Editing couldn't be tapped until it went. An open dialog publishes the
  room it takes as `--dialog-bottom`.
- **An answer that lands while the browser says it's offline leaves the
  offline notice up.** It was on its way before the connection dropped.
  The notice goes when the browser is back online, or, when the browser
  never said it was offline, at the next answer. A server on the same
  computer still answers with the network off; the notice stays there too.

**How an app adopts it:** nothing. A test that waited for a page to finish
loading before going offline, or for a toast to go before pressing a
dialog's button on a phone, can drop the wait.

## 6.70.0 — A search result shows the line that matched, and a list needn't carry whole records

npm package and `ui-foundation-backend` 6.70.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes (#865).

- **`DataTable`'s `titleLine`:** one muted line under a row's title, cut
  to one line, for the line of its text a search matched. In the table
  it's under the name in its cell, outside the name's own cut and tooltip
  and no part of the name the row's actions are labelled with; in a
  phone's row it's between the title and the facts. A row that gives none
  is drawn as before.
- **`MarkedWords`** marks the words searched in a text: as typed, anywhere
  in it, case ignored. Its contrast is checked in both themes and every
  palette, in a muted line and in a highlighted row.
- **A list whose rows are a summary of the record,** typed apart from it:
  `entityGateway`'s fifth type parameter, and `summaryRows: true` on
  `entityQueries` and `useRecordUpdate`. A save made from a row sends the
  row's version, and puts in a list's rows only the fields a row has. A
  row is never written into the record's own query, and a change built
  from the record (a function) needs the record loaded.
- **A save no longer cancels a record's first load.** Saving from a row
  while the record's page was still loading left that page on its skeleton
  until something refetched it. The load now goes on, or shows the saved
  record if the save is answered first.
- **Types:** `EntityRowOf`, and `EntityGateway`, `EntityGatewayOptions` and
  `RecordUpdateOptions` take the row's type last, the record's unless
  given.
- **Docs:** "The line that matched" (`cell-patterns.md`) and "A list of
  summaries" (`add-an-entity.md`).

**How an app adopts it:** nothing; a list whose rows are the record works
as it did. A list that searches long text adds a `matchedLine` to its rows
and passes `titleLine`. A list that sends a long text it doesn't show
answers a summary instead, one entity at a time ("A list of summaries").

## 6.69.0 — A chart shows what happened on its dates, a star doesn't open its row, and the write log over an app's own session

npm package and `ui-foundation-backend` 6.69.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **`MultiLineChart` takes `lanes`:** rows under the plot, one per kind of
  thing (prices, promotions, outages), each thing a mark at its own date
  on the plot's scale. A click or a tap in a row reads the nearest mark in
  a line under the lanes: its date, its lane, its title (a link with `to`)
  and its detail. Two on one day are read together. By keys the marks are
  one Tab stop, Left and Right in date order. A screen reader gets each
  mark by name and a second table of them all.
- A mark outside the points' dates widens the plot to hold it. The lanes
  have their own loading, empty and error states, the lines staying drawn.
  A chart without `lanes` renders as before. New types: `ChartLanes`,
  `ChartLane`, `ChartLaneMark`.
- **A star pressed in a table's row only saves.** In a `DataTable` whose
  rows open a record, pressing a star of `RatingCell` saved the rating and
  opened the record as well. A row's click now leaves radios alone, as it
  does buttons, checkboxes and switches.
- **`foundation_backend.audit.audit_dependency(session_dependency)`** builds
  a write route's `Audit` over the app's own session, for an app that
  carries synchronous code on its own engine and connection pool. The
  person is the signed-in one, and the row is added to the session that
  saves the write, so one commit saves both and a rollback drops both.
  `get_audit` is now built with it, over the package's session, and is used
  as before.
- **`Audit` takes a synchronous `Session` or an `AsyncSession`**,
  SQLAlchemy's or SQLModel's, and is typed as `AuditSession`, either of
  them.
- **`unlogged_write_routes` counts a route that asks for any log built that
  way**, and still names one that asks for none. `is_audit_dependency` is
  the question it asks of each dependency.
- When to build one, and the ways a route can end up with a second session,
  are in the backend package's README ("The write log over an app's own
  session").

**An app may need to:** nothing. A list that drew its own stars because of
this can use `RatingCell`. Lanes: `design-language.md`, "Several values
over time".

## 6.68.0 — A sign-in that ends takes no typed text with it

npm package and `ui-foundation-backend` 6.68.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes (#861).

Before, the first 401 in an open page dropped everything cached and went
to `/login`, and whatever had been typed and not saved went with it.

- **`AppShell` asks for the password over the page**, in both frames, in a
  box titled "Your Sign-In Ended": the email, the password, the code for
  an account with two-step sign-in, Sign In and Sign Out. The page stays
  behind it with everything typed in it. Esc and a click outside don't
  close it, and keys still being typed as it opens reach neither the
  password nor a shortcut of the shell's.
- **Refused requests wait.** `safeFetch` holds a request answered 401 (not
  `/auth/*`), and any made meanwhile, and makes it again once the same
  person has signed in, once each and in the order they were made. The
  lists then load again and the caret goes back where it was.
- **Never for anyone else.** Signing out, or another person signing in
  from another tab, refuses what waited, drops every cache and toast, and
  mounts the page afresh. One person's unsaved text is never sent, shown
  or offered to the next.
- **Sign Out in the box asks first** when something typed isn't saved, and
  closing the tab asks as it does for any unsaved text.
- **`useAuth()` has `signInEnded`**; `user` and `status` still say who was
  signed in while it's true. `useControls` stands down by itself.
- **A 401's message is "Your sign-in ended."** in place of the backend's
  "Not authenticated" or "Session expired or invalid". A wrong password's
  message, and one an app's own route gives, are as they were.
- **A lost edit's toast reads as two sentences**, whatever the reason ends
  with.
- **`endSignIn(page)`** in `/testing` ends the mock sign-in in an open page.
- `DialogContent` takes `overlayClassName`.

**An app may need to:** change a test that expects `/login` after a 401
in an open page (the page stays, and the box shows), and one that reads
"Not authenticated"; have its own key listeners on the window ignore keys
while `signInEnded` is true. A page opened with no sign-in still goes to
`/login`, and so does one with no `AppShell` around it when its sign-in
ends. The case left: a page that goes before anyone signs in loses what
hadn't saved (`cell-patterns.md` "Leaving the page").

## 6.67.1 — A text put back shows in the field that once sent it

npm package and `ui-foundation-backend` 6.67.1 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **An open field takes a saved value put back to one it sent itself.**
  A long text open for editing shows what another tab, a phone or a chat
  saves, unless the value is its own save coming back. It took any of the
  last four texts it had sent for that, however long ago their saves had
  landed. So when an earlier version of a note was restored, or a restore
  was undone, in the tab that had typed it, the field kept its old text
  and the next key typed saved that over the one put back. The save was
  built on the record's latest version, so nothing refused it (no 409).
- Once a save has been seen coming back, the texts sent before it are done
  with, and starting over from a value saved elsewhere forgets the rest.
  One of them turning up later shows at once, and under unsaved typing it
  asks, with Keep Mine and Show Saved, as any change elsewhere does.
- The field's own saves coming back are still no change: as sent, as the
  server trimmed them, an earlier one landing late behind a newer one, or
  one whose answer was lost.

**An app may need to:** nothing.

## 6.67.0 — A toast's second line reads in every palette, and a page fills the bare shell

npm package and `ui-foundation-backend` 6.67.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes (#856).

- **A toast's description (its second line) is `muted-foreground`.** It
  was one of two greys of Sonner's own, picked by the device's theme even
  where a palette forces the page's, so on a device set to light an app
  with a dark palette drew it dark grey on the dark popover. The toaster
  is now told the forced theme too.
- **`Toaster`'s `toastOptions` add to the package's own** instead of
  replacing them: one that sets a `className` or a `style` keeps the
  description's colour.
- **`AppShell`'s `fill`, with `frame="bare"`:** `<main>` is a column, so a
  page whose root says `flex-1` reaches the window's bottom and knows
  nothing of the shell's padding or of the offline notice above it. Off
  by default: a bare shell without it, and the full shell, lay out as
  before.
- **An outline's rows are 44px on a touch screen**, as 6.50.0 said; they
  were 41px (`NotesOutline`, `NotesOutlineSheet`).
- **Alt+F10 reaches the rich-text editor's floating toolbar and a
  picture's bar from the moment they show.** For a frame after either
  appeared the key did nothing.
- **Also in this release, not finished:** the first parts of a kit for
  couch screens, behind the new `/tv` entry (its styles are in
  `styles/core.css`, its test helpers in `/testing`), and `useControls`'
  `dominantStick` (`controls.md`). The kit has no guide yet and its parts
  may still change: wait for the release that announces it.

**How an app adopts it:** nothing, for the toasts and the rows. An app
with a bare shell whose page works out the window's height itself
(`min-h-[calc(100svh-3rem)]`) can add `fill` to its `AppShell` and give
that page `flex-1` instead. Without a page that says `flex-1`, `fill` does
nothing useful; a root centred with `mx-auto` also needs `w-full`.

## 6.66.2 — A long note's pinned line clears the row of tools

npm package and `ui-foundation-backend` 6.66.2 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **On a touch screen, while the editor's row of tools shows**, a long
  field's status line pinned to the screen's bottom (a refused save's
  reason, a conflict's Keep Mine and Show Saved) sits above the row, the
  keyboard and the Aa panel under it included. Before, it stayed at the
  screen's bottom edge, under the row, so Keep Mine couldn't be tapped
  until the text lost the focus. A line in place that the row would
  cover is pinned above it too.
- **A phone's toasts sit above the row and a pinned line**, so neither
  covers the other; before, a bottom toast was drawn over both.
- The row's reach stays until the tap that took the focus from the text
  has clicked, as 6.64.1's room does, so the line doesn't drop from under
  the finger tapping Keep Mine.
- How: the row sets `--keyboard-row-inset` on `<html>` while it shows, and
  a pinned line `--pinned-status-top`; the toaster's bottom offset clears
  the larger of those and `--toast-bottom-offset`.

**An app may need to:** nothing. A test that found a long field's pinned
line at the screen's bottom edge on a touch screen, with the text
focused, finds it above the row now.

## 6.66.1 — The leaving change goes beside a save in flight

npm package and `ui-foundation-backend` 6.66.1 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes (`cell-patterns.md`).

- **`useRecordUpdate` (and `entityQueries`' `useSaveField` and
  `useEditField`) returns `sendNow`** beside `mutate` and `mutateAsync`:
  a save that doesn't wait its turn. `mutateAsync` sends a record's saves
  one at a time, each waiting for the last one's answer, so 6.66.0's
  wiring, `saveChange: (changes) => edit.mutateAsync({ bodyChange:
  changes })`, held the leaving change in the browser behind a save in
  flight: with the page gone, it was never sent. `sendNow` goes at once,
  through the caches as any save does; `afterRecordSaves` waits for it;
  and once the server takes it, the saves it overtook put no older record
  back in the caches when their answers land, and a refusal of one (its
  version old) shows nothing and fetches nothing.
- **`cell-patterns.md` "Leaving the page"** wires `saveChange` through
  `sendNow`, and says the change goes alone in its request.

**An app that gave a field `saveChange` on 6.66.0:** send it with
`edit.sendNow(...)` in place of `edit.mutateAsync(...)`.

## 6.66.0 — Closing mid-sentence saves a long text

npm package and `ui-foundation-backend` 6.66.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes (`cell-patterns.md`).
Nothing changes for a field that doesn't give `saveChange` (#845).

- **The save sent as the page goes can be a change, not the whole
  text.** A long text's `editInPlace` takes `saveChange` beside `save`.
  As the page goes (closing, reloading, put away on a phone), and only
  then, the store sends the change since the text the server has, a few
  hundred bytes for typing in one place whatever the text's length, so
  it fits what the browser finishes after the page is gone. Before, a
  text past about 30 KB went as an ordinary request the browser drops.
  Every other save still sends the whole text.
- **It goes at once, never behind a save in flight.** Before, the
  leaving save waited for that one's answer, which a page that's gone
  never hears, so nothing was sent. It holds one change against each
  text the server may have (the last it confirmed, the one in flight).
  The whole save it overtook, refused when it lands later, isn't shown
  as a conflict.
- **`textChange`, `applyTextChange`, `crc32` and `TextChange`** (main
  entry): one edit over the texts' UTF-8 bytes, at whole characters, with
  CRC-32 checksums of before and after. `foundation_backend.versions`
  has the same: `TextChange`, `text_change` and **`apply_text_change`**,
  which makes the change or raises `VersionConflict` (409). Both are
  checked against one fixture, `tests/fixtures/text-changes.json`.
- **The transport counts the `keepalive` budget across requests**: a
  request is kept alive only while the bytes of those still in flight
  leave room (60,000, under Chrome's 64 KB), so a third long save no
  longer gets the browser's refusal.
- **`cell-patterns.md` "Leaving the page"** has the whole pattern,
  including the one case left: a change itself over 30,000 bytes (a long
  paste closed within the second) goes whole as an ordinary request.

**Optional, for a long text that can grow past about 30 KB:** give the
field `saveChange` (6.66.1: `(changes) => edit.sendNow({ bodyChange: changes })`;
`mutateAsync`, as first written here, holds it behind a save in flight),
add the change to the update's schema in `openapi.yaml` (a list of
`TextChange`, never sent with the text itself), and in the router lock
the row and save `apply_text_change(row.body, update.body_change)`, as
"Leaving the page" says.

## 6.65.0 — A timed screen's stage fits its height

npm package and `ui-foundation-backend` 6.65.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes (`timed-screens.md`). Nothing changes for a screen that
doesn't pass `fit`.

- **`SessionStage` takes `fit`**: the stage becomes a size container, so
  what's inside can size by its height as well as its width (`cqb`,
  `cqmin`). Off by default: a stage in a box of automatic height would
  collapse.
- **`SessionStageTime`** is the big time on such a stage: its `size` where
  there is room, and the first thing to shrink where there isn't, down to
  `minSize`.
- **`expectInside(part, container)`** in
  `@tristan2828/ui-foundation/testing` checks that one element lies wholly
  inside another, and names the edges that don't.
- **`timed-screens.md` has "Fitting the Stage"**: which size follows what,
  and how to test it. Its dark-stage example sized the time by the stage's
  width alone, which runs off the bottom of a TV or a laptop; it now uses
  the parts above.

**Optional, for a timed screen whose time or buttons run off a landscape
screen:** pass `fit`, make the time a `SessionStageTime`, and size the rest
as "Fitting the Stage" says.

## 6.64.1 — A tap under a focused note lands

npm package and `ui-foundation-backend` 6.64.1 (the backend doesn't
change). No migration. Nothing to do.

- 6.61.1's room under the page, added while the editor's row of tools
  shows, went the moment the text lost the focus. A tap on a button under
  the text takes the focus on its mousedown, which on a touch screen comes
  after the finger is up. With the page scrolled into the room, the page
  shrank there, the button moved, and the click landed on something else:
  a form whose submit button is last on the page needed a second tap. The
  room now stays until that tap's click (or a moment, for a gesture that
  never clicks, and past a press still held), and a focus that comes back
  first keeps the one room.

**An app may need to:** nothing.

## 6.64.0 — "Back to", not "Back To"

npm package and `ui-foundation-backend` 6.64.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- The way out of `ErrorState` (a record's not-found state, `EntityView`'s
  included, and `NotFound`) read "Back To {label}"; it now reads
  "Back to {label}". A test that finds the link or button by its old
  name changes its casing. The `testing` helper that clicks it follows.

## 6.63.0 — React Router 8 and MSW 3 are accepted beside 7 and 2

npm package and `ui-foundation-backend` 6.63.0 (the backend doesn't
change). No migration. An app on React Router 7 and MSW 2 does nothing.

- **The package's peers** are now `react-router ^7.18.4 || ^8.5.1` and
  `msw ^2.15.0 || ^3.0.0`. New apps start on 8 and 3. `startMockWorker`
  passes its answer to an unhandled request under the option name each
  MSW major reads.
- **`@types/node` in the template is `^22`**, the Node that CI runs on,
  and Dependabot leaves its majors alone.

**Optional, to move to React Router 8:**

1. Run Node 22.22 or later.
2. `npm install react-router@8`, and import from `react-router`, not
   `react-router-dom`, which is gone.

**Optional, to move to MSW 3:**

1. `npm install -D msw@3`, then `npx msw init public` (3 no longer updates
   `public/mockServiceWorker.js` on install).
2. Rename `onUnhandledRequest` to `onUnhandledFrame` in the tests'
   `server.listen()` and in any options passed to `startMockWorker`.
3. In Node, MSW 3 no longer fills in a request's `cookie` header: a
   handler reads the resolver's `cookies`.
4. MSW 3 also sends page navigations through the mock handlers, and
   remembers the page when the browser restarts its worker. A spec that
   forces a worker restart, or holds a document over CDP, takes the
   template's version of `e2e/msw-boot.spec.ts` or
   `e2e/msw-leave-after-save.spec.ts`.

## 6.62.0 — Edge to edge on a phone, and a lock for the backend image

npm package and `ui-foundation-backend` 6.62.0. No migration.

- **Edge to edge on a phone** (#631). With `viewport-fit=cover`, an app
  fills the screen on a phone with a notch or a home bar, and AppShell
  clears both: the header, the sidebar (its sheet, and the fixed one a big
  phone shows on its side), the page, the bottom bar and the bare frame.
  So do the banners above the router, sheets, FormDialog, record dialogs,
  toasts and the rich-text editor's full screen and phone row. Without
  the line every inset is zero and nothing changes. Checked with
  Chromium's emulated insets, not yet on a real iPhone.
- **The backend image's dependencies are locked, indirect ones included**
  (#816). A new app starts with `backend/requirements-lock.txt`:
  everything its image installs, each at one version with its hashes, so
  two builds of one commit install the same files.
  `python -m foundation_backend.scripts.lock_deps` writes it from
  `backend/pyproject.toml`, and `--check`, in the template's
  `backend/scripts/verify.sh`, fails when it is stale.
- **The synced AGENTS.md block is slightly shorter** (#812): the scope rule
  and "Adding an Entity" lose wording an ablation showed redundant.

**How an app adopts it:**

1. Run `npx ui-foundation sync` and commit what it writes (the AGENTS.md
   block, `timed-screens.md`, `upgrading.md`).
2. Optional, edge to edge: in `index.html`, change the viewport meta to
   `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />`.
   Then check anything the app itself pins to the window's edges (`fixed`,
   `sticky`, a full-height page in a bare frame): it pads for
   `env(safe-area-inset-*)` on its own.
3. Optional, recommended for an app that builds an image: adopt the lock
   (`docs/consuming.md`, "Locking the backend's dependencies").
   `pip install -e ".[dev]"` on this release, run `lock_deps` (with
   `--extra push` if the image installs that group), add the `--check`
   line to `backend/scripts/verify.sh`, and have the Dockerfile, `dev.sh`
   and CI install with `pip install --require-hashes -r requirements-lock.txt`.
   From then on, relock whenever the `ui-foundation-backend` pin moves.

## 6.61.1 — A long note's last line clears the keyboard row

npm package and `ui-foundation-backend` 6.61.1 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **On a touch screen, while the editor's row of tools shows** (pinned to
  the keyboard's top, or the screen's bottom), the page gains room under
  its end as tall as the row (and the Aa panel, while it's open), so the
  text's last line scrolls clear of it. 6.59.0 broke this for a filled
  note: its status line, empty, no longer took room under the text, so a
  long note scrolled to its end had its last line under the row, where no
  scroll could reach it. Before, that room was only the empty line's
  height, which happened to be enough.
- The room is added at the page's very end and goes with the row, so
  nothing above it moves. An editor in a box of its own that scrolls (a
  dialog, full screen) is left as it is.

**An app may need to:** nothing.

## 6.61.0 — A list edited in place folds its groups

npm package and `ui-foundation-backend` 6.61.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **`groupBy.fold`** on `editInPlace({ kind: 'list' })`
  (`{ storageKey, defaultOpen: 'first' | 'all' | 'none' }`, the type
  `EditListFold`): each group's heading is a button that folds its rows
  and its Add, with the group's count beside it. Which groups were opened
  or folded by hand is remembered on this device under `storageKey`; the
  others follow `defaultOpen`. A group stays open while one of its items
  is being edited or added, and opens while the list's `filter` keeps any
  of its items. An app's own `add` sits after the groups.
- Without `fold` a grouped list is exactly as it was.

**Optional:** `fold` on a grouped list long enough to want it.

## 6.60.0 — The package says when a record's saves have landed

npm package and `ui-foundation-backend` 6.60.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes (a line of
`cell-patterns.md`).

- **`afterRecordSaves(queryClient, detailKey)`** resolves once none of
  a record's saves (`useRecordUpdate` with that `detailKey`, editing in
  place included) is in flight or waiting its turn; at once when there's
  none. A refused save counts as settled, and another record's saves
  aren't waited for. It's for a follow-up that must come after the
  record's last save and isn't part of any one save: erasing a record
  closed empty only once the server holds what was typed. Before, an app
  had to read the saves' mutation key, which the package didn't export.

**Optional:** an app that waits on `['record-update', detailKey]` itself
uses `afterRecordSaves` instead, and drops any test that reads the
package's build to check that key.

## 6.59.0 — A filled note's status line sits under its text

npm package and `ui-foundation-backend` 6.59.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **An `EditableValue` around a `RichTextEditor` with `fill`** shows its
  status line (a refused save's reason, a conflict's Keep Mine and Show
  Saved, "Saving…" and "Saved" when they show there) right under the
  text, over the empty space the field fills. Before, it sat at the
  field's bottom, which for a note that is the page is the window's: on a
  phone that's under the row of tools pinned to the bottom and the
  toasts, where Keep Mine couldn't be pressed. Once the text runs past
  the screen the line pins to the screen's bottom edge, as for any long
  field. A press anywhere else under the text is still the editor's.
- How it knows: a filled editor marks its text `data-fill-text`, and the
  field puts its line where that element ends. A control of an app's own
  that fills its field can do the same.

**An app may need to:**

- look again at a test that finds a filled field's line at the field's
  bottom: it's under the text now, on every width.

**Optional:** an app that passed `fill` only from a width, to keep the
line clear of a phone's bottom row, passes it on every width.

## 6.58.0 — A refused pick says why under its control

npm package and `ui-foundation-backend` 6.58.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

- **`SaveOnPick`** goes round one control that saves as soon as it's picked
  and stays where it is: a switch, a select, an emoji or icon pick, a
  toggle group. When the save is refused, the control goes back, and the
  reason shows under it in one red line with Try Again, which sends the
  same value. `check` refuses a pick before anything is sent, with its
  reason and no Try Again. If the control has gone by the time the save
  fails, the reason is a toast, as `useAction` has it. Cell pattern 29 in
  `cell-patterns.md` says when to use it.
- **`ActionError look="line"`** is that line alone, for a small button in a
  table row or a form row. `id` names the reason for `aria-describedby`,
  and an action with no `retry` has no Try Again. The box stays the
  default and looks as it did.
- **`EntityView`'s `switch` fact** shows the same line when the promise its
  `onCheckedChange` returns rejects. Before, the switch went back and said
  nothing. If the page was left before the save failed, the reason is a
  toast.
- **`useAction` keeps `error` while a `retry` runs** and clears it when
  that works, so `ActionError`'s Try Again shows its spinner, disabled, in
  place. Before, the message left the page during every retry. A new `run`
  still clears it at once.
- **The voice model's download can't hang an image build.**
  `python -m foundation_backend.scripts.fetch_voice_model` drops a
  connection that has sent nothing for 30 seconds, or that fails or closes
  early, and tries again from the start, 4 times in all; then it exits
  with an error naming the file. A slow download that keeps moving is
  never cut off. The SHA-256 check, and keeping a file already there, are
  as they were.
- **RichTextEditor saves a new list typed right above another of its
  kind.** Typing `- ` on the line above a `-` list (or `* ` above a `*`
  one, `1. ` above a `1.` one) was refused with "This change can't be
  saved without rewriting parts of the text you didn't edit". The new
  list is now written with another marker (`*`, `1)`), and the list under
  it stays exactly as written. An app does nothing.

**An app may need to:**

- stop a `kind: 'switch'` fact's refusal being said twice, where its save
  both rejects and toasts: `useRecordUpdate` with `toastOnError: false`,
  or no toast of the screen's own. A screen that catches the error and
  doesn't pass it on sees no change;
- look again at a test that expects an `ActionError`, or `useAction`'s
  `error`, to go as soon as Try Again is pressed: it goes when the retry
  works;
- nothing for the voice model: an app's Dockerfile keeps the same command,
  and takes the fix with the backend package's new version.

**Optional:** put `SaveOnPick` round a control that toasts its refusal
today, and `ActionError look="line"` under a small button that does.

### Dependency updates

- Patch and minor updates: Base UI 1.10, TanStack Query 5.108.9, TanStack
  Table 9.3.3, React Hook Form 7.94, React Router 7.18.8, lucide-react
  1.94, js-yaml 5.6.1, Playwright 1.66.1 (and the template's `tools` pin).
  `npm audit` is clean.
- **`@hookform/resolvers` 7** (from 5.9): only its effect-ts and typebox
  resolvers broke, and nothing here uses them. `zodResolver` is unchanged;
  an app's own 5.x keeps working beside the package's.
- The template's tests use `openapi-response-validator` 13.
- `ui-foundation-backend` allows FastAPI up to 0.168 (`<0.169`) and pins
  SQLModel 0.0.51: an app that pins SQLModel itself moves to 0.0.51 with
  it. The template pins FastAPI 0.168.3, uvicorn 0.58.0 and PyYAML 6.0.5.
- **Milkdown 7.26** (from 7.23, where the package held it). A list keeps
  the marker it was written with, so an edit to a `1)` list right before a
  `10.` one now saves; the editor used to refuse it.
- No npm peer range moved. Majors not taken (MSW 3,
  React Router 8, `@types/node` 26, TypeScript 7) each have a row in
  `docs/DEFERRED.md`.

## 6.57.0 — A picked outline toggle is filled

npm package and `ui-foundation-backend` 6.57.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **The picked button in the outline look is filled with the theme
  colour**, and the words of the ones not picked are muted: `Toggle` and
  `ToggleGroup` with `variant="outline"`, at every size, apart or joined.
  Before, the pick was only a slightly lighter fill, 1.1 to 1.3:1 against
  the button beside it in both themes and every palette. It is now 4.8:1
  or more, so it reads without its colour.
- **DataTable's layout switch and `RecurrenceField`'s presets** wear the
  same look.
- `PillFilter`, DataTable's view pills and `FillInChoice` already did, and
  don't change. `ChoiceButtons` and `MultiPick` keep their own quieter
  picks. A `Toggle` or `ToggleGroup` without `variant="outline"` (the
  editor's toolbar) doesn't change either.

**An app may need to:**

- remove a class of its own that colours a picked outline toggle
  (`aria-pressed:bg-…`, `aria-pressed:text-…`). One that sets only the
  words (`aria-pressed:text-foreground`) now sits on the solid fill and
  can be unreadable; one that sets only the fill has the same problem;
- give an icon with its own colour inside an outline toggle a colour for
  the picked button: `group-aria-pressed/toggle:text-primary-foreground`.

## 6.56.0 — Two more status kinds: next and again

npm package and `ui-foundation-backend` 6.56.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes.

- **`next`**: picked to start next, ahead of the rest of the queue. A ring
  with an arrow in gold (`--status-next-text`), "Up Next" by default.
- **`again`**: finished before and queued to do again (a replay, a
  re-read, a rewatch). A loop arrow in purple (`--status-again-text`),
  "Again" by default.
- Everything that draws a kind takes both: `StatusMark`, `StatusIcon`,
  `StatusLegend`, `defineStatuses`, `OptionSelect`, `ChoiceButtons`,
  `MultiChoice`, and EntityView's status fact and `inPlace.select`. Both
  colours are set in every palette and both themes.
- A legend's order is now `active`, `next`, `planned`, `again`, `paused`,
  `done`, `ended`, `attention`.

The other six kinds keep their icons, colours and meaning, and a status an
app has sorted stays as it is until the app moves it.

**An app may need to:**

- add `next` and `again` to an exhaustive `Record<StatusKind, …>` of its
  own; `tsc` fails on it until then;
- pass `kinds` to a `StatusLegend` that lists every kind by default, if
  its screen has no `next` or `again` (`STATUSES.kinds` gives the ones a
  table uses). The same goes for a list of its own drawn from
  `STATUS_KINDS`.

**Optional:** move a status to one of them in its `defineStatuses` table:
"Up next" from `planned` to `next`, "Replay" or "Re-read" to `again`. The
rest of the queue stays `planned` (`design-language.md` "Status marks").

## 6.55.0 — A list's search box hands the keyboard to its rows

npm package and `ui-foundation-backend` 6.55.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes; nothing else.

- **↓ in a list's search box moves focus to its first row.** FilterBar's
  search, in DataTable's `toolbar`, does it with nothing passed: the
  table's first row where rows open (or the picked one, with a
  `detailPanel`), where the list's ↑ and ↓ then take over; else the first
  row's first link or control, the same in a phone's row list and a card
  layout. With no row listed (loading, empty, failed) the caret stays.
  `search.onKeyDown` still gets the key first, and `preventDefault()`
  keeps it.
- **`search.autoFocus`**: the caret in FilterBar's search box when the
  list first shows, so a list people come to in order to search can be
  typed into straight away. Never on a touch screen (`pointer: coarse`),
  where it would raise the keyboard over the list, and only once, not
  again when the phone's layout and the laptop's swap.
- **For a search box of the app's own:** DataTable takes a `ref`
  (`DataTableHandle`), whose `focusRows()` does the move and returns
  false when there's no row to go to, and `useFocusOnArrival()` is the
  ref callback that puts the caret in a box on arrival, not on a touch
  screen. `useDataTableRows()` gives the same handle to anything drawn in
  the table's `toolbar`.

## 6.54.0 — A copy takes its pictures with it

npm package and `ui-foundation-backend` 6.54.0 (the backend doesn't
change). No migration. An app runs `npx ui-foundation sync` and commits
what it writes; nothing else. An app's content security policy needs
`connect-src 'self'` (the template's has it): the copy reads its own
pictures back.

### A copy carries its pictures

- **`RichTextEditor`: a copy, cut or drag out carries each picture on the
  app's own site** as its bytes (`data:`) in the clipboard's HTML, marked
  `data-copied-from` with its full address. The bytes are read ahead,
  from the browser's cache, as each picture loads and when a selection
  takes it in, so the copy stays the browser's own synchronous one: a cut
  never loses words, and Ctrl+A then Ctrl+C straight after carries them
  (ten pictures, three times out of three, in Brave 159). One cache for
  the page holds at most 20 MB.
- **Up to 20 MB of pictures a copy**; on Android, 300,000 characters of
  `data:` (about 220 KB), as its clipboard can refuse a larger copy whole.
  A picture past the limit, or not read yet, is left out and a smaller one
  after it may still go; the words always copy. A copy or cut that leaves
  any out says so: "2 pictures couldn't be copied. They'll paste only in
  this app." A drag doesn't.
- The copy's text is still the Markdown, with the pictures' addresses as
  written. Copy Table reads its table's pictures before it writes.
- Each picture is carried as its exact bytes, never re-encoded.

### A paste puts a picture where it was, and never takes another app's address

- **Pasted back on the same site**, a carried picture is its address
  again: nothing is uploaded twice.
- **Pasted into another app's editor with `upload`**, it's stored there
  in its own place (it used to go at the caret after the paste), with its
  description, title and width. One undo takes back the whole paste. A
  picture refused by type or size, or whose upload fails, leaves the
  words and says why, as before.
- **A picture whose site the paste can't tell is left out and counted**:
  a bare path (`/api/files/12/content`, which an app on an older release
  still sends, and which used to become the receiving app's file 12: the
  wrong picture), a relative address, or one the copy couldn't carry.
  With `upload`: "1 picture didn't come with the copy. Copy it from where
  it is and paste it here." Without: "Images can't be added here.", as
  before. A full address on the same site (a browser's own copy of a read
  view) keeps its path; a picture on another site (`https:`) is as before.
- A pasted picture's empty title stays empty; only a web page's picture
  with no title of its own takes its description as one.

### Not covered

- A paste with no HTML (Markdown text, an app's Copy as Markdown) keeps
  its addresses as written; nothing on it says where it came from.
- A read view (`<Markdown>`) is copied by the browser itself: its
  pictures are addressed, not carried.
- A link to a page of the app (`/notes/5`) still points into whichever
  app it's pasted in.
- Safari: from WebKit's source, its copy keeps `data:` and `data-*`; not
  tested. Firefox was checked by hand; CI runs Chromium.

## 6.53.0 — An outline's jump puts the caret in the text; the test sign-in lasts its full lifetime

npm package and `ui-foundation-backend` 6.53.0. No migration, and an app
must do nothing.

- **A heading picked in `NotesOutline` or `NotesOutlineSheet` puts the
  caret in the text** when the outline sits beside a `RichTextEditor`
  with the same `foldKey` that can be typed in: at the end of the
  heading's line, the editor focused, so typing goes on there and Enter
  starts the section's first line. It does so for every heading, a toggle
  heading too, and the same from the outline beside the text as from the
  sheet. Not on a touch screen (`pointer: coarse`), where the caret would
  raise the keyboard over the heading just brought into view: there the
  jump only scrolls, the focus as before. Ctrl/Cmd+Alt+[ folds from there, and
  Ctrl/Cmd+Alt+] opens a folded toggle heading. Before, a plain heading
  left the focus on the outline's button (beside the text) or sent it
  back to the button that opened the sheet, so typing after the jump went
  nowhere.
- **The sheet no longer sends the focus back** to the button that opened
  it when the caret goes into the text.
- Beside `<Markdown>` or a read-only editor, the jump lands as before: a
  toggle heading's fold button focused, else the focus stays (beside the
  text) or goes back to the button that opened the sheet.
- **`foundation_backend.testing.signed_in.session_cookie` gives its sign-in
  the full `SESSION_TTL_DAYS`, not 1 day.** Since 6.51.0 the first request
  with it renewed it, and that commit expired rows a test had loaded in a
  shared database session (`MissingGreenlet`) and set a second `session_id`
  cookie beside one the test set for another user. An app that worked
  around either can drop the workaround.

### How an app takes it

Bump both packages to 6.53.0 and run `npx ui-foundation sync`. An e2e
test that expected a toggle heading's fold button focused after a jump
into an editor that can be typed in now reads the editor's focus.

## 6.52.0 — Quick add reads a bare time as meant; the stepper and scale fit a phone; a click while the editor loads focuses it; dependency updates

npm package and `ui-foundation-backend` 6.52.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes.

### Quick add reads a bare time as meant

- **`parseQuickAdd` (and so `QuickAddInput`) reads a time with no am or pm
  from 1:00 to 6:59 as PM**: `at 2:30` is 14:30. 7:00 to 12:59 is as
  written, and a leading zero or an hour past 12 is 24-hour (`at 02:30` is
  2:30 AM). `at 7`, with no colon, is now read as a time.
- `QuickAddInput`'s Due chip already shows the time it read, so a wrong
  read shows before Enter.
- A repeat phrase's bare time (`every sun at 2:30`) is still read on a
  24-hour clock; see `docs/DEFERRED.md`.

### The stepper and the marked scale fit a phone

- **`EqualItems look="stepper"`**: on a column too narrow for its named
  steps, each step is its mark alone, every step in view, with "Step N of
  M" under the row. Screen readers still read each step's name.
- **`MarkedScale`**: no mark loses its value or name at any width. A label
  that would collide moves down a line. On a wide column this changes only
  scales whose labels collided.

### A click while the editor loads focuses it

- **`RichTextEditor`**: a click or tap on the note's text drawn while the
  editor loads focuses the editor once it's up, instead of whatever
  focusable element holds it. A click elsewhere still keeps focus there.

### Dependency updates

- Patch and minor updates: `@types/react` 19.3.4, `@types/node` 24.19.5,
  TanStack Query 5.108.7, ESLint 10.17, typescript-eslint 8.76, Vite
  8.4.4, React Router 7.18.7, lucide-react 1.92, react-day-picker 10.0.3,
  tw-animate-css 1.5, js-yaml 5.6, Playwright 1.66.0 (and the template's
  `tools` pin). `npm audit` is clean.
- No peer range moved. The template, and so every new app, asks for
  `react-router ^7.18.7`; an app still on 7.18.4 should update past it for
  its two advisories (framework-mode server code).
- The majors not taken (MSW 3, `@hookform/resolvers` 7, React Router 8,
  `@types/node` 26, TypeScript 7) each have a row in `docs/DEFERRED.md`.

## 6.51.0 — A not-found route; sign-ins that renew; jobs at set times; each app's own database; the upgrade steps in their own doc

npm package and `ui-foundation-backend` 6.51.0. No migration. An app runs
`npx ui-foundation sync` and commits what it writes; everything else is
optional.

### A not-found route

- **`NotFoundRoute`: an address no route matches shows a 404 inside the
  shell**, with the sidebar and a way home (`home?: { label, to }`,
  `message?`), instead of React Router's own error page outside it.
- **`defineNotFoundSuite({ address?, home? })`** in
  `@tristan2828/ui-foundation/testing` checks it.
- The template uses both. An app adds
  `{ path: '*', element: <NotFoundRoute />, errorElement: <RouteErrorBoundary /> }`
  as the shell route's last child, calls `defineNotFoundSuite()` in its
  shell spec, and can delete a not-found route of its own.

### Sign-ins renew while they're used

- **A sign-in that's used keeps renewing.** Each use, at most once a day,
  moves its expiry and the cookie's `max-age` to `SESSION_TTL_DAYS` from
  then. An unused sign-in still expires on schedule. Nothing for an app to
  do.

### Jobs at set times, and each job's own history

- **`register_job(..., at=on_days("sun", "18:00", "America/Chicago"))`**
  runs on set weekdays at a time in a zone, with no drift. A time missed
  while the app was down runs once, at the next start. `at=` takes any
  `recurrence.Recurrence`.
- **`register_job(..., keep=timedelta(days=7))`** keeps that job's
  `job_runs` rows for that long, whatever `JOB_RUNS_KEEP_DAYS` says.
- `every=` jobs behave as before, and `GET /api/jobs` keeps its shape.

### Each app's own local database

- **A new app's local Postgres database, user and compose project are
  named for the app**, so two apps on one PC never share one.
- **`npm run db:status` and `npm run db:down`** say whose container holds
  the database port, and `dev.sh` stops when another project's does.
- An existing app keeps `ui_foundation`. To rename, follow
  `docs/consuming.md` "Each app's own local database (6.51)".

### The upgrade steps in their own doc

- **The "Upgrading the Foundation" procedure moves from the synced
  `AGENTS.md` block to `docs/foundation/upgrading.md`.** The block keeps a
  short pointer with the two facts needed first: both packages move
  together, and every skipped release is read first. Run `sync` and
  commit what it writes.

## 6.50.0 — A note's outline in a sheet, where there's no room beside it

npm package and `ui-foundation-backend` 6.50.0. No migration, and an app
must do nothing.

- **`NotesOutlineSheet`: the outline in a sheet, opened on demand.** For
  a narrow window or a phone, where `NotesOutline` has no room beside
  the note. It takes the outline's props (`foldKey`, `markdown`,
  `depth`, `minHeadings`) and a sheet's (`open`, `onOpenChange`, `side`
  `right` or `bottom`, `title`, "Headings" by default). Picking a heading
  closes the sheet, then jumps to it as the outline does (its section
  opened, brought into view, a toggle heading's fold button focused).
  The order matters: a modal sheet's scroll lock puts the page back
  where it was as it closes, and its focus trap holds the focus, so a
  `NotesOutline` in a sheet of an app's own loses the jump.
- **`useOutlineHeadings(foldKey, { markdown, depth, minHeadings })`: the
  headings the outline lists**, current as the editor is edited, empty
  when it would show nothing (under two). For a menu item that opens the
  sheet only when there's an outline.
- **An outline's headings are 44px rows on a touch screen**, in the
  sheet and beside the note.

### How an app adopts it

Bump both packages to 6.50.0 and run `npx ui-foundation sync`. To offer
a note's outline where it isn't drawn beside the note: an item in the
note's menu, shown while `useOutlineHeadings(foldKey, { markdown })` has
any, opens `<NotesOutlineSheet foldKey={foldKey} markdown={markdown}
open={open} onOpenChange={setOpen} side={phone ? 'bottom' : 'right'} />`
with the editor's `foldKey` (`docs/foundation/cell-patterns.md`, "The
outline where there's no room beside the note").

## 6.49.1 — Plain text pasted over a table's header row

npm package and `ui-foundation-backend` 6.49.1. No migration, and an app
must do nothing.

- **`RichTextEditor`: plain text pasted over chosen table cells that take
  in the header row no longer throws.** Each chosen cell takes the text as
  one line, as a caret in a cell already does, and the header row's cells
  stay headers.

## 6.49.0 — EntityView's tabs stay mounted when the facts rail arrives; a removed row's badges aren't struck

npm package and `ui-foundation-backend` 6.49.0. No migration, and an app
must do nothing.

- **An `EntityView` with `factsRail` no longer remounts its tabs when the
  rail comes in.** It renders narrow first and measures its room after;
  the rail's arrival used to move the tab panels into a new wrapper, so a
  field opened in that moment (a notes editor) was rebuilt and lost its
  focus. The wrappers are now always there, with no box while there's no
  rail.
- **A removed `ListEditor` row strikes its text, never its marks.** New,
  Edited and Removed sit clear of the row's line-through.
- **`ListEditorBadges`: an item's own badges, clear of the strike too.**
  Put a status or a range in it inside `renderItem`; a badge put straight
  into a flex row is struck with the row (`docs/foundation/cell-patterns.md`,
  "A list of sub-items").

## 6.48.0 — ListEditor's draft rows: removed until saved, a row menu, marks, a line under, a header

npm package and `ui-foundation-backend` 6.48.0. No migration, and an app
must do nothing: every new prop is optional, and a list that sets none
draws as before. For a record's own rows edited as one draft and saved by
the page's Save Changes, which cell pattern 26 puts on `ListEditor`, not a
hand-built `Table` (`docs/foundation/cell-patterns.md`, "A draft's rows"
under pattern 18).

- **`removed` and `onRestore`: a removed item stays until the save.** It's
  muted, struck through, marked Removed, never opens, and its only button
  is Undo ("Undo removing <name>"). Remove puts the focus on its Undo, and
  Undo back on the row's Remove (or ⋯). Moves pass over removed items:
  Up and Down, "2 of 5" and `max` count only the others, and `onMove`
  gets the next live item's index.
- **`marks` and `ListEditorMarks`: the draft's state, as badges.** `'new'`
  (New) and `'changed'` (Edited) tint the row (`data-mark`), `'conflict'`
  (Changed Elsewhere, `data-conflict`) warns. They go where the item
  renders `<ListEditorMarks />`, else at the row's end. A removed item
  shows Removed in place of New and Edited. `ListEditorMark` is the type.
- **`rowMenu`: the row's own actions, first in its ⋯.** Before Move Up,
  in groups with labels. Without `menu="always"`, a ⋯ follows the row
  buttons from md up to hold them.
- **`menu="always"`: one ⋯ at every width** for rows that read as text,
  holding `rowMenu`, Move Up, Move Down, Duplicate and Remove; 44px on a
  phone.
- **`below`: a line under a row**, across it and its buttons, never struck
  through (a question the row asks before the save).
- **`header`: column names above the items**, laid out as an item is,
  from md up, hidden from screen readers. The row buttons' room is now one
  width on every row and the header (the list is a subgrid), so columns
  inside `renderItem` line up down the list, a removed row included.
- **`RowOrder`: `menuItemsBefore` and `menuOnly`.** Items before Move Up
  (the ⋯ then shows at every width), and one ⋯ with no buttons. Its menu is
  `min-w-44` and grows to its longest item rather than wrapping it.

## 6.47.0 — A guide page; a palette's CSS on its own

npm package and `ui-foundation-backend` 6.47.0; new parts in the npm
package only. No migration, and an app must do nothing.

### A guide page

An app shared with a few people can explain itself on one page instead of
its owner explaining it to each new person (design-language.md "A guide
page"). An app must do nothing; all of it is new and optional.

- **`GuidePage`:** the title (h1) and an intro, Start Here's numbered
  steps (`start`), then `groups` of sections, each an h2 with its nav
  icon, a picture, the app's own words (plain `<p>`, `<ul>`, `<table>`,
  `<strong>`, styled by the package, or `<Markdown appLinks>`) and a link
  to its screen. On This Page lists them beside the text from 48rem of the
  page's width, marking the section in view, and folded above it below
  that; a named `navigation` landmark. `/guide#<id>` lands on its section
  on the first load, and a contents link moves the address so Back works.
  A picture keeps its space while it loads lazily, shows `phoneSrc` on a
  phone and opens in `ImageViewer`.
- **`guideCoverage(nav, paths, { leftOut })`** and
  **`guideSectionPaths(groups)`:** the nav entries no section covers, for
  an app's unit test, so a screen added without its section fails it; a
  `leftOut` path the nav no longer has is reported too.
- **`GuidePointer`** and **`useGuideFirstVisit(app)`:** "New here? The
  guide shows what it does." on an overview, until this device opens the
  guide (`GuidePage`'s `seenKey`) or dismisses it, kept in `localStorage`
  as `<app>:guide.seen`.
- **The pictures recipe:** a Playwright spec that takes each section's
  picture from the app's mocks at 1280 and 390 with the clock fixed.

### A palette's CSS on its own

An app that imports `styles.css` gets exactly what it did before.

- **`styles/core.css` and `styles/palettes/<name>.css`, exported.** The
  palettes' primitives and blocks moved out of `theme.css` into
  `styles/palettes/`: `graphite.css` (the shared greys, status text
  shades and mapping block), `graphite-periwinkle.css`,
  `graphite-amber.css`, `graphite-silver.css`, `graphite-green.css` and
  `palm-lcd.css`. `core.css` is everything else. `styles.css` imports
  `core.css` and every palette, so an app that imports it gets every
  palette as before. An app with one palette and no picker can import
  `core.css`, `palettes/graphite.css` and its hue's file (or
  `palettes/palm-lcd.css`) instead, which leaves about 16 KB (2 KB
  compressed) of other palettes' colours out of its CSS
  (design-language.md "Palettes").
- **A palette named but not loaded warns, in development.** When the
  palette on `<html>` has files the page didn't load,
  `FoundationProviders` says so once on the console, naming the imports.
- **`pwa()` reads its colours from the palette files** (`vite/theme-css.js`
  folds them into `theme.css`'s shape), so `pwa({ palette })` works
  whichever CSS the app imports.

## 6.46.0 — Entity helpers: ties ordered before the id, extra keys a write refreshes, a state test's one request

npm package and `ui-foundation-backend` 6.46.0. No migration, and an app
must do nothing. The three gaps an app's first trial of the entity helpers
found, each kept hand-written there until now.

- **`crud.page` breaks a descending timestamp sort's ties newest first.**
  The id tiebreak was always ascending, so rows saved in the same clock
  tick came oldest first under "newest first". Under a descending sort on
  a `DateTime` column the tiebreak now descends too; every other sort
  keeps it ascending. A list sorted that way may show tied rows in the
  other order; nothing else changes.
- **`crud.page(then=[...])`: the order for the sort's ties, before the
  tiebreak.** A list that orders ties by a name before the id (or, with no
  sort, orders by several terms) gives them in turn:
  `then=[func.lower(Widget.name)]`, or `col(Widget.name).desc()` for the
  other way. Without it, `page` orders as before.
- **`entityQueries({ alsoInvalidates })`: other query keys a write
  changes.** A hub's `['hub', 'widgets']`, or a related list that shows
  the records. Each is invalidated after every accepted create, delete,
  restore and field save (`useSaveField`, `useEditField`), besides the
  entity's own keys. A refused write invalidates none of them.
- **A state screen's `api.query`, and `MswOverride.query`.** When the page
  reads the same path for something else first (the app shell's own read
  of the list, with other query parameters), the error test's one 500 went
  to that request and the screen never showed the error. `api: { path,
  query: { sort: 'name:asc' } }` gives each state's answer only to the
  requests with those parameters; the others reach the normal mocks. An
  override's `once` now counts only the requests it matches.

## 6.45.0 — Sideways tables alike pass axe; the wide panel in a narrow card; a phone add row's whole day; a table pasted into a cell

npm package and `ui-foundation-backend` 6.45.0; fixes in the npm package
only. No migration, and an app must do nothing.

- **Two sideways tables alike no longer fail axe's landmark-unique.** Without `aria-label`, a `DataTable`'s scroll box,
  while the table is wider than it, is a tab stop named from its first
  columns ("Table, scrolls sideways: Ticker, Company, Sector, …"), and two
  tables on one page with the same columns had the same name. It's now a
  group, not a region: still a tab stop with that name and the arrow keys
  scrolling it (axe's `scrollable-region-focusable`), but no landmark, so
  two alike pass. With `aria-label` it's a region named for it, as before
  ("Watching, scrolls sideways"). An app must do nothing; it may drop the
  `aria-label`s it gave two such tables only to tell them apart. A spec
  that found the box by `getByRole('region')` on an unlabelled table finds
  it by `getByRole('group')`.
- **`detailWidth="wide"` is at most half of the table's area, not half
  the screen.** In a card narrower than the screen (a 620px section at
  1280px), the panel took up to 40rem and left the table nothing; now it
  takes at most half the area after the gap, so the table keeps at least
  the panel's width, and its 18rem wherever the area is 37rem or wider.
  Narrower than that, the two share the area evenly. The panel is 40rem
  once the area is about 81rem wide; on a laptop with a sidebar it is
  now a little narrower than before.
- **A `DateField` in a table's `add` row shows its whole day.** Its box
  shrank rather than widening its column, cutting the year on a phone
  ("Dec 12, 20"); in the add row it's now never narrower than its day.
  On a phone, in a table that folds a column (`meta.phoneUnder`), the add
  row's fields are one line across the row, each as wide as it is,
  wrapping when they don't fit, rather than each under its column: a
  phone's table had no room for a whole day, an amount and the actions
  side by side. The button stays on its own line under them. Other
  fields keep their widths.
- **A table pasted with the caret in another table's cell no longer
  throws.** Copy Table, then paste into a cell of a table (or HTML cells
  copied from anywhere), threw an uncaught `RangeError` from
  prosemirror-tables and the paste didn't go in: its cell-wise paste
  put header cells into body rows, which Milkdown's table, with a row
  type of its own for the header row, doesn't allow. The paste now fills
  the cells from the caret (or the selected cells), the table growing by
  the rows and columns it needs, each pasted cell made the kind its row
  holds; in a column the table had, it takes that column's alignment and
  width. One undo step takes it away.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. A spec that found an unlabelled table's scroll box by
   `getByRole('region')` finds it by `getByRole('group')`; an
   `aria-label` given only to tell two such tables apart can go.
3. A spec that reads a phone add row's layout in a table with
   `meta.phoneUnder` meets its fields on one wrapping line.
4. `npm run verify`.

## 6.44.0 — The editor's rough edges: code blocks, tables, tasks, pictures, the key hold; pwa() can receive a share

npm package and `ui-foundation-backend` 6.44.0; the change is in the npm
package only. The rich-text editor's rough edges a notes app met daily.
Additive, no migration, and an app must do nothing; `fill` and
`fromText` are opt-in.

- **Typing carries on under a code block.** Enter at a code block's end
  on its second blank line in a row leaves it: the two blank lines go,
  the caret is on a new line under the block (inside the list item or
  quote that holds it), one step to undo. One blank last line is still
  code. Down Arrow and Ctrl+Enter work as before.
- **`RichTextEditor`'s `fill`**: the field takes the height its parent
  column gives, so a press anywhere under a short note is the editor's
  (a new line under a last code block, table, quote or divider; the end
  of a last plain line). In place, give the EditableValue around it
  `className="flex-1"` too (cell pattern 18, "An editor that is the
  page").
- **A code block has a copy button**, at its top right beside the
  language, in `<Markdown>` and in the editor. It shows while the
  pointer is over the block, focus is in it or the editor's caret is in
  it, and always on a touch screen; never printed. It copies the code
  alone (no fence, no language), turns to a tick and says "Copied"; a
  clipboard the browser keeps closed is said in a toast. Read, it's a tab
  stop (one more per code block); edited, it's out of the tab order and a
  press keeps the caret. A block with no language floats it over its
  corner, so the block's height never changes. A test that counts Tab
  stops through a read code block meets one more.
- **A table copies whole and duplicates.** A table's three menus (a
  column's grip, a row's, and a cell's right-click or Shift+F10) end in
  Copy Table, Duplicate Table and Delete Table; the row grip's menu had
  no table items before. Duplicate Table puts a copy straight under the
  table, widths, alignment, colours and header column with it, the caret
  in its first cell, one undo step. Copy Table puts the whole table on
  the clipboard as HTML (it pastes back into a note as the same table,
  widths kept, and into Docs or Word as a table) and as text, its
  Markdown with the widths comment; a toast says it's copied, or that the
  browser kept the clipboard closed. Cells dragged over and copied are
  still their words apart by tabs. A phone shows none of the table's
  menus, so neither.
- **Ctrl+Shift+7 makes a task** (Cmd+Option+7 on a Mac), and on a task
  makes it a plain line, as the Task List button does. 7 is the key
  shown (the toolbar's and the slash menu's hint, `aria-keyshortcuts`);
  Ctrl+Shift+4 still makes one where the browser passes it (Brave takes
  it for itself).
- **A picture can be resized.** A selected picture's bar has Small,
  Medium, Large (240, 480, 720 px) and Original beside Description (the
  keyboard's and the phone's way; the arrow keys move along the bar), and
  with a mouse its right edge drags, catching on the three sizes, the
  width in a label, never wider than the picture's own pixels or the
  column. Each is one undo step. The width is kept as a comment straight
  after the picture: `![Fuse box](/api/files/12/content)<!-- image width: 320 -->`.
  `<Markdown>` and the editor draw it at that width or the column's,
  whichever is less (a phone and print too); GitHub shows the picture
  alone. No comment is the picture's own size; any other comment, or one
  after no picture, stays its characters. The merge compares the comment
  by its width. An app that names a note from its first line leaves the
  comment out of the name.
- **`holdKeysForNextEditor({ fromText: true })`** holds the keys even
  when focus is in editable text, for New Note pressed from inside a note
  (Alt+N with the caret in it): nothing typed after the press lands in
  the old note, all of it goes into the new one. Letting go (the
  request failed, Esc, the timeout) gives focus back to the old note, as
  it was. Without the option nothing changes: a hold asked for from an
  input or editable text still holds nothing.
- Tests: `rich-text-load`'s cold-import tests have 30 s (they ran past
  vitest's 5 s with every file's tests at once).

### pwa() can receive a share

- **`pwa({ shareTarget: { action, params } })`** writes the manifest's
  `share_target`, so the installed app is offered in the OS share sheet
  (Android, desktop Chrome and Edge) and opens `action` (a path in the
  app, under the base) by GET with the shared `title`, `text` and `url` in
  the query names `params` picks. Left out, the manifest has none. An
  action outside the app or with a query, no params, or a param name that
  isn't a plain query name is refused at build. Typed as `PwaShareTarget`.
- iPhones and iPads never offer a web app in the share sheet, and Android
  sends a shared link in `text` as often as in `url`: read both
  (`docs/foundation/reminders.md` "Receiving a share").

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. A test that counts Tab stops through a read code block meets one more
   (its Copy Code button), and one that names Task List's shortcut reads
   7 (Ctrl+Shift+4 still works).
3. Optional, a note that is the page: `fill` on its `RichTextEditor` and
   `className="flex-1"` on the `EditableValue` around it, in a pane laid
   out as a column down to the window's bottom, so a press under a short
   note is the editor's.
4. Optional, New Note pressed from inside a note: pass
   `{ fromText: true }` to `holdKeysForNextEditor`.
5. An app that names a note from its first line leaves out a picture's
   `<!-- image width: N -->` comment.
6. Optional: `pwa({ shareTarget })` to be offered in Android's share
   sheet.
7. `npm run verify`.
## 6.43.0 — DateChoices icon rows, a folded month and foot actions; a first page by its own name; one count on a bar button

npm package and `ui-foundation-backend` 6.43.0; the change is in the npm
package only. Additive. No migration, and an app must do nothing: a
`DateChoices` given only `choices` and `onPick` looks and behaves as
before, and a nav or bar that doesn't use the new shapes answers as before.

- **`DateChoices` groups** (`groups`, each `{ label, look, choices }`):
  more choices under their own headings, after `choices`. `look: 'icons'`
  draws a group as one row of icon-only buttons, each named and
  tooltipped for its label and value ("Tomorrow, Thu, Nov 26"). A choice
  gains `icon` (before its words in a line) and `tint`, a category slot
  1 to 12 for its icon, dropped when it's disabled. New type
  `DateChoiceGroup`.
- **`calendar`**: `'shown'` (the default, as before), `'folded'` (the
  month behind a calendar button, `calendarLabel`, "Pick a Day" by
  default, at the end of the first icons group, opening under it; a line
  under the groups when there is no icons group) or `'none'`. `onPick`
  is optional, unused with `'none'`.
- **`actions`**: lines at the popup's foot under a rule, each its icon,
  label and value, for commands that aren't a place to move to (Skip).
- **A first page by its own name:** when a nav entry lists its own
  address again as a child (`end: true`) under another label, `navTrail`
  on that address answers the entry, then the child ("To-Do / Today"),
  and `navPageLabel` the child's label. With the same label, or on a
  deeper path, both answer as before; the current entry, the sidebar's
  marks and the phone's back arrow don't change.
- **`countFrom`** on a bottom bar group (an entry's `to`): the button
  shows that entry's count and `countLabel` alone, and nothing when it
  has none, in place of the section's sum.
- Conventions: design-language.md "A few choices, then the month" and
  "The sidebar and the phone's bar" describe them.
## 6.42.0 — A list's filters make their own chips, Clear and Clear All (#619)

npm package and `ui-foundation-backend` 6.42.0; the change is in the npm
package only. Additive; an app may delete its hand-written chips. No
migration, and an app must do nothing: a FilterBar given `primaryActive`,
`active`, `onClear` or `onClearAll` behaves exactly as before.

- **The filters report themselves to FilterBar.** A `FilterSelect`,
  `FilterDate` or `MultiChoice` with a `label` inside the bar tells it the
  words it shows ("Status: Active"; a multi-choice's chip lists every
  pick) and how to clear itself. With no `primaryActive` or `active`, the
  bar draws those chips, at the page's width and on a phone, and its
  Clear and Clear All take each filter off in one update. A chip always
  says what its control says. The filters behind the Filters button stay
  mounted, hidden, while it's closed, so they report too.
- **`FilterMultiChoice`**, FilterSelect's sibling: "Any Rooms" while off,
  "Rooms: Hall +1" with picks, named "Rooms". In place of `MultiChoice`
  with `label`, `placeholder` and `aria-label`, and of an app's own
  `multiChip(...)` helper.
- **`useFilterChip(words, clear)`** for a control the bar doesn't know (a
  `MultiReference`): its chip's words, `null` while it's off.
- **`SecondaryFilters`'** `active` and `onClear` are optional: without
  them it counts and chips what its filters report. New `keepMounted`.
- The four props stay and win when given: either chip prop and the bar
  draws exactly the chips passed; `onClear` and `onClearAll` win over the
  filters' own clears.
- `useTableUrlState`: its setters called in one Clear All write one URL
  update (they used to lose all but the last under a memory router or at
  a default view). Without the `chips` option, `filterBar.primaryActive`
  and `filterBar.active` are `undefined` (they were `[]`), so spreading
  `{...list.filterBar}` leaves the chips to the filters.
- `PopoverContent` and `SheetContent` pass `keepMounted` to their portal.
- The template's Widgets list is on FilterBar: no captions, no
  hand-written chips. Its filters read "Any Status" (was "All Statuses")
  and "Stock: Out of Stock"; Tags shows "Tags: Bulky +1" in place of a chip
  per tag; on a phone Status and Tags are in the Filters sheet.
- Conventions: cell pattern 25 and the playbook's list step build the
  toolbar this way (`docs/consuming.md` "A list's filters make their own
  chips").

## 6.41.0 — Entity scaffolding, part 4: the query hooks every entity repeated

npm package and `ui-foundation-backend` 6.41.0; the change is in the npm
package only. No migration, and an app must do
nothing: PR 5 of
[`docs/plans/entity-scaffolding.md`](docs/plans/entity-scaffolding.md),
the last, all additive.

- **`entityQueries` in `@tristan2828/ui-foundation`**: an entity's query
  hooks from its gateway functions (`entityQueries({ key: 'widgets',
  gateway: { list, get, create, update, remove, restore }, name,
  withVersion })`). `useList` (the previous page stays while the next
  loads), `useOne`, and for each write the gateway has, its hook:
  `useCreate` and `useRestore` put the record in its detail cache,
  `useDelete` drops it, and each invalidates every query of the entity;
  `useSaveField` and `useEditField` are `useRecordUpdate` (optimistic
  with a toast, and in place without either), with `name` for the toast
  and `withVersion` adding `baseUpdatedAt`. The keys are `[key, 'list',
  query]` and `[key, 'detail', id]`, the template's, in `keys` for a hook
  of the entity's own. It takes no type parameters: the record, create
  and update types come from the gateway's functions, and a mutation hook
  exists only when its function is given (`tsc` refuses `useRestore` on
  an entity without `restore`). The main entry still makes no request
  and imports nothing from `/gateway`.
- The template's `src/routes/widgets/use-widgets.ts` is one
  `entityQueries` call and exports the same names, so no route changed,
  and its Playwright suite passes unedited. `use-widget-categories.ts`
  stays hand-written, the shape for an entity's other requests.
- `add-an-entity.md` builds an entity on all three helpers
  (`entityGateway` in step 5, `entityQueries` in step 6,
  `defineStateSuite` in step 8), each with when not to use it.
  `docs/consuming.md` gains "Moving an entity onto the scaffolding".

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional, per entity: replace the hooks file's list, record and
   mutation hooks with one `entityQueries` call, exporting each hook
   under its old name. No route file should change, and the entity's
   Playwright specs pass unedited.
3. `npm run verify`.

## 6.40.0 — Entity scaffolding, part 3: the gateway every entity repeated

npm package and `ui-foundation-backend` 6.40.0; the change is in the npm
package only. No migration, and an app must do nothing: PR 4 of
[`docs/plans/entity-scaffolding.md`](docs/plans/entity-scaffolding.md),
all additive.

- **`entityGateway` in `@tristan2828/ui-foundation/gateway`**: the five
  requests of a standard entity (`list`, `get`, `create`, `update`,
  `remove`), and `restore` when it's called with `softDelete: true`,
  from the collection's path and the app's generated types
  (`entityGateway<Widget, WidgetCreate, WidgetUpdate, true>({ path:
  "/widgets", softDelete: true })`). Each is the request a gateway
  module wrote by hand: `safeFetch`, the one success status the contract
  gives (201 for create, 204 for delete), and `toAppError` for anything
  else, now with the response's headers (a 429's Retry-After). A list
  body that isn't `{ items, total }` passes `toPage`. The types stay the
  app's: the factory has none of its own, and the wire is checked as
  much as a hand-written gateway's casts checked it.
- **`listQueryParams(query)`**: the standard list's query string from a
  `QuerySpec` (offset, limit, `sort=field:dir`, each filter, a
  multi-value one repeated, empty ones left out), for a request the
  factory doesn't make.
- The template's `src/api/gateway/widgets.ts` uses it and exports the
  same names, so no hook or route changed, and its gateway tests pass
  unedited. `widget-categories.ts` stays hand-written, the shape for an
  entity's other requests. `add-an-entity.md` step 5 shows both, and
  when not to use the factory.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional, per entity: replace the gateway module's five (or six)
   functions with one `entityGateway` call, exporting each method under
   its old name. Its gateway tests must pass unedited.
3. `npm run verify`.

## 6.39.0 — Entity scaffolding, part 2: the list helpers every router repeated

npm package and `ui-foundation-backend` 6.39.0; the change is in
`ui-foundation-backend` only. No migration, and an app must do nothing:
PR 3 of [`docs/plans/entity-scaffolding.md`](docs/plans/entity-scaffolding.md),
all additive.

- **`foundation_backend.crud` gains the list's helpers**, beside the
  record helpers: `scoped(stmt, Model, scope)` (the scope, `Owned(user)`
  or `Shared()`, named as for the others), `live_or_deleted(stmt, Model,
  deleted)` (the live rows, or only the trash), and `await page(session,
  stmt, offset=, limit=, sort=, sort_columns=, tiebreak=)`, which counts
  the filtered statement, sorts by `"name:asc|desc"`, adds the unique
  tiebreak last (so paging never repeats or skips a row that ties) and
  returns `(items, total)` for the router's own `Page`.
  `sort_pattern(SORT_COLUMNS)` is the `sort` query's `pattern`, the same
  string openapi.yaml has. The entity's filters stay in its router,
  between `live_or_deleted` and `page`; a list that isn't paged (a
  typeahead) keeps its own code.
- The template's `list_widgets` uses them, with its routes, filters and
  tests unchanged; `add-an-entity.md` step 10 names them. Optional for an
  app: move an entity's list block onto them; its tests must pass
  unedited.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional, per entity: move the router's list block onto `scoped`,
   `live_or_deleted` and `page`, with `sort_pattern` for the query's
   pattern. Its tests must pass unedited.
3. `npm run verify:backend`.

## 6.38.0 — Entity scaffolding, part 1: a screen's states from one call; the record helpers every router repeated

npm package and `ui-foundation-backend` 6.38.0. No migration. PRs 1 and
2 of [`docs/plans/entity-scaffolding.md`](docs/plans/entity-scaffolding.md);
all additive, so an app must do nothing and adopts each piece one entity
at a time.

### A screen's states from one call: `defineStateSuite`

- **`defineStateSuite({ screens })`** in `@tristan2828/ui-foundation/testing`
  writes a data screen's loading, empty, error and not-found tests from a
  `StateScreen`: its path, the one request its first render waits on, the
  body it loads with and its heading, and each state's text. Loading holds
  the real body until the skeleton has shown; error answers a 500 once, so
  Try Again reaches the normal mocks and loads the screen; not found
  checks there is no retry and the way back works. Each test is named
  `<screen>: <state>`. Call it inside the spec's own `test.describe`.
- **`expectLoadingState`, `expectEmptyState`, `expectErrorState`,
  `expectNotFoundState`**: the same checks one at a time, for a screen
  that needs a step first (signing in, opening a tab).
- **`MswOverride.once`** (`/mocks`, and `forceMswOverride`): the override
  answers the first matching request of each page load, then the normal
  mocks answer.
- The template's widgets table and widget view specs use it, and the
  playbook's step 8 (`add-an-entity.md`) says to. Optional for an app:
  move an entity's state tests onto one call per screen, delete the
  spec's local override wrapper, and check the test count.

### Record helpers a router calls

All additive: an app must do nothing. An entity moves onto them when it
likes, one at a time, and its tests should pass unedited
(`docs/plans/entity-scaffolding.md` "Adopting one entity").

- **`get_or_404(session, Model, id, scope=..., detail=...)`**: one record
  or the entity's 404. Another user's record, a missing one and one on
  the wrong side of the soft delete are the same 404; `deleted=True`
  reaches only the deleted (restore), `deleted=None` a model without
  soft delete; `lock=True` holds the row for a versioned update.
- **Scopes, never a default:** `Owned(user)` (the row's `owner_id`, or
  `column=`) or `Shared()` (a table every signed-in user reads).
- **`field_error` and `item_field_error`**: one 422 on one field, or on
  one item of a list field (`["body", "pairings", 2, "categoryId"]`).
- **`check_refs` and `check_item_refs`**: the ids a write refers to
  exist, are in scope and aren't soft-deleted (`live=False` for a model
  without soft delete); else a `value_error.foreign_key` field error.
- **`check_unique`**: a value no other live record in scope has,
  compared trimmed and ignoring case; else a `value_error.unique` field
  error. add-an-entity.md's new "Names that must be unique" adds the
  partial unique index that stops two creates racing past it.
- **`soft_delete` and `restore`**: each logs the whole record through the
  route's `Audit` (required). `restore` takes `unique=[UniqueRule(...)]`
  and refuses with a 409 when a live record has taken one of its values
  since.
- None commits: the route does. A column name the model doesn't have
  fails on the call (`ValueError`).
- The template's `routers/widgets.py` uses them for its 404s, category
  checks, delete and restore; its routes, signatures and tests are
  unchanged. add-an-entity.md step 10 and "Deleting" name them.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional, per screen: move its state tests onto one `defineStateSuite`
   call, delete the spec's local override wrapper, and check the test
   count is unchanged.
3. Optional, per entity: replace the router's own get-or-404, reference
   checks, field-error helper, name check, delete and restore with
   `foundation_backend.crud`, keeping every route signature and the
   entity's wording. Its tests must pass unedited; one that has to change
   means a behaviour changed.
4. `npm run verify` and `npm run verify:backend`.

## 6.37.0 — RelatedTable: a group's sums and colour, several totals rows, a wider panel, a sideways table reachable by keyboard

npm package and `ui-foundation-backend` 6.37.0. No migration.

### RelatedTable: what a record's hand-built tables still needed

All additive: an app must do nothing. A table that scrolls sideways now
has a tab stop it didn't have; the rest is opt-in. Cell pattern 26 has
the details.

- **A table that scrolls sideways is reachable from the keyboard.**
  `DataTable`'s scroll box (`table-container`) is a tab stop and a region
  only while the table is wider than it ("Invoice Lines, scrolls
  sideways", from `aria-label`, else from its first columns), with a
  focus ring and the arrow keys scrolling it, as written text's tables
  already were; a table that fits has no stop. Axe's
  `scrollable-region-focusable` no longer fails on a phone for a table
  with nothing focusable in it. A test that counted Tab presses across a
  table that scrolls meets one more stop.
- **`aria-label` on `DataTable` and `RelatedTable`**: the table's name.
- **`RelatedTable` passes on** `groupSummary`, `groupTotals`,
  `detailRow`/`onDetailRowChange`, `detailWidth` and `header`.
- **A group's sums under their columns: `groupTotals`** on `DataTable`
  and `RelatedTable`, `(rows, group) => ({ amount: '$807.50' })`, drawn on
  the heading's line, the label spanning the columns before the first
  sum; on a phone a sum under a folded column (`meta.phoneUnder`) is a
  second line, as in the rows. The table layout's alone.
- **A group's colour dot: `RowGroup.category`** (a categorical slot, 1 to
  12) from `groupBy` draws a dot in that colour before the heading's
  label.
- **Several totals rows:** `totals` takes a list, a row each in order
  (a total, then what's due after a deposit). One object still draws one.
- **A wider detail panel: `detailWidth="wide"`**, up to 40rem and never
  over half the screen, for a panel holding a sub-record's table
  (`DataTableDetailWidth`).
- **Conventions:** add-an-entity.md's "never a side panel" is about
  forms; the panel beside a table is for reading a row (patterns 23 and
  26).

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. A test that counts Tab presses across a table that scrolls sideways
   meets one more stop (the scroll box).
3. Optional: `groupTotals`, `RowGroup.category`, a list for `totals`,
   `detailWidth="wide"` and `aria-label` on a record's own tables (cell
   pattern 26).
4. `npm run verify`.

## 6.36.0 — A pad's focus across a grid of cards; an entity's old page paths keep working

npm package and `ui-foundation-backend` 6.36.0. No migration. Both
additions are opt-in: an app must do nothing.

### A pad's focus across a grid of cards

- **`useGridFocus({ rememberAs, within? })`**: `move`, `press`,
  `focusedKey`, `restore`, `forget`. A screen's own controls move a focus
  across cards by where they're drawn (a wrapping grid at any width, a
  grouped list's headings), stopping at the edges and scrolling the card
  into view; `press` clicks the card's `[data-grid-main]`; the focused key
  is remembered for the session. `docs/foundation/controls.md` "A grid of
  cards".
- **`DataTable`'s card layouts** mark each card `data-grid-item` (its row
  id) with `tabIndex={-1}`: the Tab order is unchanged. A card with
  `data-grid-focused` (set only while the pad's focus is on it) has a 3px
  ring around it.

### MCP

- **An entity's old page paths keep working: `McpEntity.aliases`.** A
  tuple of page paths the entity was at before its `path` (default
  empty). An address pasted under one (`/shelves/3`, or the full link)
  reaches the record in `fetch`, `update`, `edit_text`, `delete` and
  `restore`; no answer or tool description ever gives it, since every
  address handed back is under `path`. `check_entities` refuses an alias
  that is any entity's path (its own included), another alias, or under
  `/api`. Additive: no migration, and an app does nothing unless it moves
  an entity's pages, when it sets the new `path` and lists the old one in
  `aliases` (add-an-entity.md "Moving an entity's pages").

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional: a screen of cards driven by a gamepad uses `useGridFocus`
   with its own controls (`docs/foundation/controls.md` "A grid of
   cards").
3. Optional: an app moving an entity's pages sets the new `path` and
   lists the old one in `aliases` (add-an-entity.md "Moving an entity's
   pages").
4. `npm run verify`.

## 6.35.0 — A table column folds under another on a phone

npm package and `ui-foundation-backend` 6.35.0. No migration.

### A table column folds under another on a phone

- **New: a column's `meta.phoneUnder`**, the id of another column. Below
  the phone breakpoint (48rem) the column's header isn't drawn and its
  value is a muted second line under the named column's value, in the
  same row; its `add` field sits under that column's field, and its
  `totals` value under that column's value. At a laptop's width nothing
  changes. It works on `DataTable` and so on `RelatedTable`: a record's
  own rows (cell pattern 26) fit a phone instead of scrolling sideways,
  e.g. a balance's Source under its As Of day.
- It folds only under a column that's showing and doesn't fold itself
  (else it stays its own column), and never the first column. Its place
  in the Columns menu is unchanged. With `phoneRow` or a card layout it
  does nothing.
- On a phone, a table that folds a column draws its add row's button on
  a line of its own under the fields, so the fields alone set the
  columns' widths. Without a fold, the add row is as before.

### How an app adopts it

1. Bump both packages to 6.35.0, then `npx ui-foundation sync`.
2. Optional: `meta: { phoneUnder: '<column id>' }` on a column of a
   record's own rows, with its add row's fields narrow enough on a phone
   (an amount input `w-24 md:w-32`) for the table to fit.
3. `npm run verify`.
## 6.34.0 — A crash in a query is reported; the recurrence engines agree; the emoji grid is one tab stop and the package 15 MB smaller; plain themes checked on whole screens

npm package and `ui-foundation-backend` 6.34.0. No migration. Stricter
recurrence validation can refuse a few stored rows (see step 3).

### Errors

- **A crash inside a query or mutation function is reported.** With
  error reporting on, anything a query or mutation function throws that
  isn't an `AppError` (a `TypeError` from a bad field read, a failed parse,
  a thrown string) is sent to `POST /client-errors` with its stack, as
  source `query` or `mutation`, with no method or status. A cancelled,
  aborted or timed-out query (TanStack's `CancelledError`, an `AbortError`
  or `TimeoutError`) never is, and `AppError`s are as before: only kind
  `server`. An app with reporting on may see reports for query bugs it
  didn't see before; one that's noise goes in `ignore`.
- **An MCP write whose answer fails to render stands, once.** `create`,
  `update`, `edit_text` and `restore` write the `audit_log` row before
  turning the record into the answer. If that render raises, the write is
  reported (`report_error`, tags `mcp_render: failed`) and answered as
  saved, with a note to fetch the record, instead of as a failure the chat
  would retry into a duplicate.

### Recurrence

- **The browser's and the server's recurrence engines accept and refuse
  the same recurrences.** The two named in the queue (COUNT's digits and
  the 24-times cap) already agreed; probing both with edge cases found
  these, now the same rule on both sides:
  - A rule is ASCII: COUNT, INTERVAL, BYMONTHDAY and UNTIL in other
    digits (`COUNT=١٢`, a fullwidth `５`), which the server read as
    numbers, are refused, and so is a rule with a no-break space or other
    non-ASCII letter in it. Only spaces, tabs and newlines are trimmed
    from its ends.
  - INTERVAL and COUNT are one number: `COUNT=5,6`, which the browser
    read as 5, is refused.
  - A newline inside a rule (`BYDAY=MO\n;COUNT=3`) or after a time
    (`"09:00\n"`), which the server let through, is refused.
  - A start is `YYYY-MM-DD`: the server no longer takes a date and time
    (`2026-11-01T00:00:00`).
  - A zone is spelled as the time zone database spells it: the browser
    no longer takes an offset (`+05:00`) or another case
    (`america/chicago`, `utc`), which the server refused (on Windows and
    macOS the server took another case too); a name the
    browser spells another way (`Asia/Kolkata`, `Asia/Calcutta` in some)
    is still taken. Link names (`US/Pacific`) work only where the
    server's time zone database has them. The browser also refuses a zone over
    64 characters, as the contract says.
  - `fromCompletion` is `true` or `false` (or left out): the server no
    longer takes `"true"` or `1`, the browser no longer takes `null` or
    keeps a non-boolean.
  - A start or UNTIL before year 1000 is read as that year in the
    browser, as on the server: year 50 was 1950 or refused, and the
    walk failed on such a day.
- **The server writes UNTIL's year in four digits.** On Linux it wrote
  a year before 1000 short (`99` for `0099`), so the rule it stored
  couldn't be read back.
- Both suites read a new `tests/fixtures/recurrence-walks.json`: 127
  random recurrences and early years with their next occurrences,
  written by `packages/backend-foundation/scripts/recurrence_walks.py`,
  and `recurrence-validation.json` has 29 more cases.

### Emoji

- **EmojiField's grid is one tab stop.** It had a stop per emoji, about
  1,900, so Tab couldn't get past it. Now Tab reaches the grid once: the
  arrow keys move through it (Up and Down by a row, into the group above
  or below), Home and End go to a row's ends, Ctrl+Home and Ctrl+End to
  the first and last emoji, and Enter or Space picks. The stop starts on
  the picked emoji, or the first one, and a group tab moves it to that
  group's first emoji. Nothing for an app to do; a test that tabbed
  through emoji one by one presses an arrow key instead.
- **The emoji pictures ship as one packed file.** The package's `emoji/`
  folder held 1,923 SVGs (21 MB unpacked); it now holds
  `emoji/pictures.json.br`, the same SVGs Brotli-compressed into one file
  (6.1 MB), beside its `LICENSE`. The `emoji()` Vite plugin unpacks it
  with Node's own zlib, so an app's dev server and build serve the same
  files at the same `/assets/emoji-18.0/` paths as before, byte for byte,
  and the picker still works offline. The published package goes from
  25.0 MB unpacked in 2,709 files to 9.8 MB in 787 (7.8 MB to 7.2 MB as a
  tarball). Nothing for an app to do. `vite/emoji.js` gains `packEmoji`,
  `emojiAssets` and `EMOJI_PACK` for the package's own generator and
  tests.

### Accessibility

- **New: `defineA11ySuite`'s `plainThemes`**, default `false`. With
  `palettes`, it also checks every screen in the plain light and dark
  themes, with the palette kept off the page and the theme following the
  OS setting whatever `FoundationProviders` forces. The template passes
  it: its screens are the only whole screens the foundation's plain
  tokens are checked on, and until now its a11y run checked only
  Graphite and Silver. An app made from the template may drop the line;
  nothing else changes for an app.
- The package's own specs' axe scans run in legacy mode, as
  `expectNoAxeViolations` does (no change for an app).

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. With error reporting on, expect reports for crashes inside query and
   mutation functions; put noise in `ignore`.
3. Recurrence: nothing for a recurrence made with `RecurrenceField`,
   `from_weekdays` or the phrase reader, or stored through the server's
   `Recurrence`, which never wrote a refused form on Linux. Two can be in a
   stored row and now fail `Recurrence.model_validate` (the send-reminders job
   skips such a row, logging "unreadable recurrence"): a zone in another case, saved
   by a server on Windows or macOS, and a time with a newline after it, sent
   by an API client. Look for them before upgrading and fix them in place.
   An API client sending any other refused form gets a 422 where it got a
   200.
4. Optional: drop `plainThemes` from `e2e/a11y.spec.ts` if the app always
   forces a palette; a test that tabbed through emoji one by one presses
   an arrow key instead.
5. `npm run verify`.

## 6.33.0 — Lint checks what the Hard Rules say; a missing mock handler names itself; a record dialog's table keeps it open; specs wait instead of sleeping

npm package and `ui-foundation-backend` 6.33.0. Additive, with no
migration. Two lint rules catch more, and in mock mode an unhandled
`/api` request now fails instead of reaching the dev server.

### Lint checks what the Hard Rules say

- **Lint refuses what the Hard Rules say it does.** The token rule catches
  a Tailwind palette class in any string or template text, not only a
  literal `className`: through `cn()`, in a variable or a variants map.
  `fetch` read off `window`, `globalThis` or `self` fails the no-fetch rule
  (new export `NO_GLOBAL_FETCH`, beside `NO_BARE_FETCH`, in every config
  that has it). An app that follows the rules sees no new errors.
- **`ui-foundation check-lint-disables`**, a new command: fails if a
  comment in `src/`, `tests/` or `e2e/` switches off a Hard Rule's lint
  (`no-restricted-syntax`, `no-restricted-imports`, `check-file/*`,
  `@tanstack/query/*`), or names no rule and so switches off every rule.
  The template's `verify:fast` runs it after `check-deps`; optional for an
  app: add `&& ui-foundation check-lint-disables` there.
- **`check-deps` refuses a script that runs a tool at `@latest`.**
- The repo's own rules get checks in the package's `verify:fast`
  (`scripts/check-repo-rules.mjs`): every e2e spec in the harness config's
  `testMatch`, the template's tool pins matching what is installed and the
  docs, no `@latest`, one version across both packages. The package's
  specs build axe only from `e2e/axe.ts` (lint).

### A missing mock handler names itself

In mock mode a request to the app's own `/api` that no handler matches
used to pass to the dev server, whose SPA fallback answered it with
`index.html`, which the app read as a lost session: the screen said
"Sign-in expired" and the agent building the app looked at auth instead
of the missing handler. `startMockWorker` now answers it 501 with a
`detail` naming the method and path (`No mock handler for GET
/api/gadgets`), so the screen shows an ordinary error, and logs the same
line with `console.error`, so the foundation's Playwright `test` fails
on it. Any other unhandled request (assets, other origins) still goes to
the network. The answer is `onUnhandledMockRequest` in the package's
`mocks/start-worker.ts`, the new default of `startMockWorker`'s
`onUnhandledRequest`; an app passing its own keeps it.

### Mock login signs in an account mock register made

The mocks' `POST /auth/login` checked only the seeded `MOCK_USER`, so a
mock-mode demo of sign-up ended at "wrong password" on the next sign-in.
It now signs in any account the mocks know (the seeded ones, or one a
mock registration made since the last `resetMockAuth()`) with its current
password, as the reference backend does.

### Fixes

- **A table inside a record dialog keeps the record open.** A
  `useTableUrlState` table in a record opened over its list (a
  `RecordDialogRoute` child) turned the dialog into the record's full page
  on its first page, sort, size, grouping or filter change: each update
  replaced the history entry without its state, the state that says the
  record is over its list. The hook's updates now keep the entry's state.
  Reproduced in the harness (app/RecordDialog, "A URL-state table inside").
- **The search box keeps its caret.** `useTableUrlState`'s `search` (the
  FilterBar box) showed the URL's value only, and the router applies an
  address change in a transition, after the key's own render: editing a
  term in the middle put the box back for a moment, threw the caret to
  the end and sent the next key there (`bsil` + "as" after the b read
  `basils`). The box now shows what was typed until the URL has it; a
  view, a clear or Back still shows the URL's value.

`e2e/table-url-state.spec.ts` covers both.

### The foundation's own specs wait instead of sleeping

The package's and the template's specs wait on what is on screen, not a
fixed `waitForTimeout`; lint refuses a new one in their `e2e/` folders.
Nothing reaches an app.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Run lint: a Tailwind palette class outside a literal `className`
   (through `cn()`, a variable, a variants map) or `window.fetch` now
   fails. Move it onto a semantic token, or the fetch into
   `src/api/transport/`.
3. In mock mode, an unhandled `/api` request now answers 501 and logs
   `No mock handler for <METHOD> <path>`, which fails a foundation
   Playwright test. Add the handler, or pass
   `startMockWorker(worker, { onUnhandledRequest: 'bypass' })` to keep
   requests reaching a real server.
4. Optional: add `&& ui-foundation check-lint-disables` to
   `verify:fast` after `check-deps`.
5. `npm run verify`.

## 6.32.0 — A list wired through useTableUrlState's returns; DataTable, EntityView, Board and the charts take their query

npm package and `ui-foundation-backend` 6.32.0. Additive, with one
behaviour change: a list's `filtered` at its plain address.

### A list wired through useTableUrlState's returns

Additive: no app must change anything. A list can drop its hand-built
`QuerySpec`, chips and pass-through props for what `useTableUrlState`
now returns (`docs/consuming.md` "A list through useTableUrlState's
returns"; the review is `docs/reviews/2026-12-11-list-screen-wiring.md`).

- `useTableUrlState` options, beside 6.31.0's `defaultSort`: `query`
  (the API's filters from the URL's) and `chips` (each filter's chip:
  label, `of` for its words, `secondary`, `clearTo`).
- Its returns, beside 6.31.0's `table`: `query` (a `QuerySpec` that
  keeps its identity while its value is the same: no `useMemo`, no
  joined keys), `filterBar` (FilterBar's search, chips and clears, to
  spread) and `empty` (`filtered` and Clear Filters, for DataTable's
  `empty`).
- `DataTableEmpty.description`: the line under "No <noun> yet", in that
  state only.
- **Changed:** `filtered` is false at the plain address of a list with a
  `defaultView`: its default view's filters fill the bar, but nothing has
  been filtered, so an empty list there says "No <noun> yet" rather than
  "No <noun> match your filters".
- The playbook's list step teaches the returns, and the template's
  Widgets list uses `search`, `choices`, `query` and the plain-address
  rule (its own toolbar still waits for FilterBar, so it doesn't spread
  `table` or `filterBar` yet).

### The composites take their query

- **DataTable (and RelatedTable), EntityView, Board and the charts take their query**, as
  WidgetCard does: `query={list}` in place of the flags wired from it by
  hand. DataTable's rows are the page's `items` and the pager's count its
  `total` (`data` and `total` are optional with it); EntityView's
  loading, error and not found come from it; Board's cards are the
  page's `items`, and a column's own `query` gives it its loading, error
  with Try Again and `count`, the board's cards then being every column
  query's rows, each card once (no merging five queries by hand). Each
  flag given beside `query` wins. The charts (`LineChart`,
  `MultiLineChart`, `StackedAreaChart`) gain an error state with Try
  Again (`error`, `onRetry`, or from `query`), so a chart needs no
  `ErrorState` of the screen's own around it. Additive: nothing an app
  passes today changes. `onRetry` on DataTable and Board takes a promise
  (a `refetch()`) and shows Try Again busy until it settles. The
  template's Widgets table and view use it, and the playbook teaches it.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. A list with a `defaultView` whose filters fill the bar: an empty list
   at its plain address now says "No <noun> yet", not "No <noun> match
   your filters". A test that expected the filtered words there expects
   the other.
3. Optional: a list drops its hand-built `QuerySpec`, chips and
   pass-through props for `query`, `filterBar` and `empty`
   (`docs/consuming.md` "A list through useTableUrlState's returns").
4. Optional: pass `query={…}` to DataTable, RelatedTable, EntityView,
   Board (or a column) and the charts in place of the flags wired by
   hand; a chart's own `ErrorState` wrapper can go.
5. `npm run verify`.

## 6.31.0 — A record's own rows in RelatedTable; the playbook and the demo agree; a list's sort and table props from one hook; six fixes

npm package and `ui-foundation-backend` 6.31.0. Additive. Nothing an
app must do; the optional steps are below.

### A record's own rows

The pick from the record sub-tables options page
([`docs/options/record-sub-tables.md`](docs/options/record-sub-tables.md),
the review [`docs/reviews/2026-12-11-record-sub-tables.md`](docs/reviews/2026-12-11-record-sub-tables.md)):
a record's own rows (an account's balances, an item's prices) are drawn
in `RelatedTable`, where apps hand-built a `Table`.

- **DataTable `add`**: a row at the table's foot for adding one, the
  app's fields (`cells`, keyed by column id) under the columns they fill,
  then the button (`label`). Enter in a field or the button runs
  `onAdd`; it says Adding… while that runs, a rejection's message (or a
  message `onAdd` returns, to refuse before sending) shows under the row
  with the fields kept, and a row added puts the focus back on the first
  field. With no rows, the table still shows, its empty title a row above
  the add row. The table's alone: a card layout, or a phone with
  `phoneRow`, leaves it out. `DataTableAdd` is exported.
- **RelatedTable for a record's own rows**: `limit={null}` shows every
  row with no View all, `opens` is optional (the rows open nothing), and
  it passes on `add`, `detailPanel`, `detailLabel`, `totals` and
  `groupBy`. Each value is edited in its cell as cell pattern 18's are,
  Delete a row action. Cell pattern 26 has the recipe.
- **On a phone** the table scrolls sideways, as the hand-built ones did;
  a phone shape for editable rows is not built yet (`docs/BLOCKERS.md`).

### A list's wiring, step 1

Step 1 of the plan in
[`docs/reviews/2026-12-11-list-screen-wiring.md`](docs/reviews/2026-12-11-list-screen-wiring.md).

- **`useTableUrlState`'s `defaultSort`**: the sort while none is
  picked, after the URL's and the default view's `sort`. Picking it
  again writes no `?sort=`, and sorting can't be removed to nothing.
  Without it the hook behaves as before.
- **Its `table` return**: DataTable's paging, sort, views and grouping
  props, to spread: `<DataTable {...list.table} />`. Views are left out
  when the list has none; a prop after the spread wins.

### The entity playbook and the Widgets demo agree

The playbook (`add-an-entity.md`, the plan template, the cell patterns
and `design-language.md`, synced) and the template's Widgets demo now
give the same answers, with the developer's decisions:

- **Every field is edited in place; no Edit button.** The form is for a
  new record only; Screens is `list, view, create, delete`, with `edit`
  only for a field the view can't edit in place yet. The template's
  `/widgets/:id/edit` and `useUpdateWidgetMutation` are gone.
- **A form of eight fields or more puts each sub-record list in a card**
  of its own (`FormSection`); a shorter one keeps a `FieldSet`.
- **No row actions by default on a list whose records open**; the plan's
  List screen can name some (`rowActions`).
- **A status is its `StatusMark`**; `StageCircle` only for a pipeline of
  four or more stages.
- **Every list is framed** (`look="framed"`).
- The demo follows the playbook's settled rules: Add Widget, `notify.done`,
  validation that says what to do, `ReferenceCombobox`, `ChoiceButtons`,
  `OptionSelect`, `DeleteAction`.

### Six fixes

- **Every request has a 30-second timeout** (`src/api/transport/`). A
  server that accepts the connection and never answers used to leave the
  spinner up for the browser's own limit (minutes); now the request ends
  as the `network` kind, so a query retries it and ErrorState offers Try
  again. A caller's own `signal` still cancels it as before. The limit is
  `REQUEST_TIMEOUT_MS` in the transport; a request that rightly takes
  longer (a large upload) would need it raised.
- **The push device list retries only a network error**, twice, as every
  other query does. A 401, a 404 (push off on the server), a 422 or a
  500 shows at once instead of after two retries.
- **`useAction` with two runs at once**: `pending` stays true until the
  latest run settles, and `error` is the latest run's. The first of two
  overlapping runs to finish used to clear `pending` while the second
  was still running. Each `run` still resolves with its own outcome.
- **`returnPath` refuses `/\host`**, which a browser reads as `//host`,
  another site. A backslash further along a path is still accepted.
- **The template's dev Postgres listens on `127.0.0.1` only**
  (`docker-compose.yml`), not every interface, since its password is in
  the file. Optional for an app: change its `docker-compose.yml`'s port
  to `"127.0.0.1:${POSTGRES_PORT:-5432}:5432"`. Nothing else connects
  differently: `localhost` reaches it, and CI's Postgres is its own
  service.
- **The template's demo widgets are out of its migrations.** A new app's
  chain no longer writes the Widgets demo's three widgets and their tags,
  extra categories, checklist items and pairings (`0001`, `0004`,
  `0007`, `0008`, `0016`). `backend/scripts/seed_demo.py` writes them to
  a development database, once: `dev.sh` runs it on the local database,
  and `check-backend-live.sh` checks that a fresh chain has no widgets
  before it runs it. The seeded dev user (`0002`) and the three
  categories stay: the user is a deployment's first account
  (`deploy.md`), still refused in production while it takes the
  published password. Nothing for an existing app: its chain has
  already run, and its database keeps whatever rows it holds.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Optional: move a record's hand-built `Table` of its own rows onto
   `RelatedTable` (`limit={null}`, `add`), cell pattern 26.
3. Optional: a list passes `defaultSort` and spreads `{...list.table}`
   into DataTable in place of its paging, sort and view props.
4. Optional: bind the dev database's port to `127.0.0.1` in
   `docker-compose.yml` (`"127.0.0.1:${POSTGRES_PORT:-5432}:5432"`).
5. A new entity follows the updated playbook; existing screens need no
   change.
6. `npm run verify`.

## 6.30.0 — The phase 2 picks: links without colour, notes headings, editing in place, quiet sections, compact money, charts you read, a record's photo

npm package and `ui-foundation-backend` 6.30.0. The design picks from the
phase 2 options pages, and `PhotoTile` (#625). One changed default:
notes headings follow the text's own highest heading.


- **Links and today read without colour** (#466). Under Graphite and
  Silver the link colour is a near-white beside near-white text
  (1.09:1), so links outside written text are now underlined at rest,
  the line at 40% of the link's colour and full on hover (3.5:1 on a
  card under Silver): Button's and Badge's `link` variants,
  `FACT_LINK_CLASS` (a fact's value, a FactList item), DataTable's View
  All and OverviewPage's links. MonthCalendar's heading for today drops
  the link colour and " · Today" for a Today pill. Every palette and
  theme gets the underline. A test that read the heading's text as
  "<day> · Today" reads "<day>, Today" (the comma is for a screen
  reader).
- **Silver's chart series are colours** (#467): `--chart-1` to
  `--chart-5` under `graphite-silver` are the categorical slots 1 to 5
  (4.5:1 to 8.5:1 on a card), not five greys. The other palettes and
  the default themes are unchanged; the package's own charts never read
  these tokens.
- **MultiPick's chips: no edge until picked.** An unpicked chip is a
  quiet word with no edge (muted words, 4.5:1 or more); a picked one has
  the foreground edge, foreground words, the muted fill and the tick.
- **An item's state in a FactList** (#567) is a StatusMark in `end`,
  the word after the title; the mark stays the item's kind
  (`design-language.md`, synced). No API change.
- **A record's photo on its view: `PhotoTile`**, the view's side of an
  image as `ImageField` is the form's. A tile that opens the photo large
  in ImageViewer, with Replace Photo beside it; empty, a dashed tile that
  adds one. Both open a small dialog holding ImageField, and the new
  photo (or none) saves the moment it's stored, a refusal shown there.
  `size="thumb"` for a header's `leading`, `size="large"` for a Photo
  section; `onOpen`, `picking` and `onPickingChange` for an app whose
  viewer shows the record's other pictures too. `photoInPlace({ value,
  save, upload, thumbFor })` is the section's pencil (ImageField in
  place). Additive: ImageField's props are unchanged. An app with its
  own photo button and an `editInPlace` around ImageField can use these
  instead (`add-an-entity.md` "An image on a record").
- **Notes headings fit the outline by default.** `<Markdown>` and
  `RichTextEditor` take `headingLevel` from the text's own highest
  heading (`headingFrom="text"` is now the default), so notes that start
  at `##` (a paste, an import, an AI chat's text) never skip a level.
  Text that starts at `#` renders as before. Only the element of a
  heading in text that starts below `#` changes (`<h4>` to `<h3>` under a
  section), never its look. `headingFrom="hash"` keeps the old rule.
- **Task boxes tick wherever the notes are edited.** A `<Markdown>`
  inside a long-text value edited in place (`EntityView`'s section with
  a long-text `edit`, an `EditableValue`) ticks its `- [ ]` boxes with no
  `onTasksChange`, saving the whole text through the editor's own save;
  a tick shows "Saved", a refused one goes back and toasts. `tasks:
  false` on the section (or `EditableValue`) keeps the boxes pictures.
  An `onTasksChange` passed still wins.
- **An inline value sits flush, and its line never moves.** An inline
  `EditableValue`'s pencil takes no room on hover or focus either: it
  shows over what follows the value, on the value's hover tint. A touch
  screen keeps its room. `keepPencilRoom` is unchanged.
- **Timeline adds and edits entries in place.** An item's `editor` gives
  it an Edit button ("Edit the Nov 2 entry") that turns the entry into
  its form where it stands, the date kept; `add` (`label`, `editor`,
  optional `date` and `dateTime`) puts an Add button above the entries
  that opens the new entry's form at the top, with today's date. One is
  open at a time, the caret goes into the form and back to Edit or Add
  after, and each form gets `done`. New type: `TimelineAdd`.
- **The template:** the widget's description drops `headingFrom="text"`
  and `onTasksChange`, now the defaults.
- **A record's empty or failed section is one quiet line**:
  `PartEmpty size="line"` (the muted words, then its action as an
  extra-small outline button) and `ErrorState size="line"` (the icon and
  title in the error colour, then Try Again or Sign In Again). The
  playbook's record view says a section uses them, never a box or a
  hand-written `<p>`.
- **DataTable's columns hold their widths** with `width="content"`: a
  search that narrows the rows, or a page of shorter ones, leaves the
  columns, the frame and its tools where they were. The widths are
  worked out again when the column set or the window's width changes.
- **`groupHeadingLook="eyebrow"`** on DataTable: a group heading small,
  uppercase, spaced and muted, for a feed grouped by day or source.
- **ListHeader on a phone keeps the title, ⋯ and New on one row**: New
  is its + icon alone (its label still its accessible name) and a long
  title wraps under itself.
- **FilterBar puts every chip on a line under the bar** at the page's
  width, primary filters' too, then Clear All when two or more are on
  (`onClearAll`, or `onClear` while no primary filter is on). The chips
  no longer sit beside the Filters button there. `SecondaryFilters`
  takes `chips={false}` to leave its own out.
- **Board draws a saving card's mark**: a muted spinner and "Saving…"
  under the card's content while `onMove`'s promise is out. An app that
  draws its own from `renderCard`'s `saving` drops it, or the card shows
  two.
- **OverviewPage: compact money in a tile.** `OverviewPart.fullValue`
  is the headline in full when `value` is a short form: the tile becomes
  a tooltip trigger saying it, a screen reader reads it for the value,
  and the open detail shows it. `compactMoney(amount)` (new export) gives
  both for $100,000 or more ("$1.24M" and "$1,240,330.12"), the full
  figure alone below that; spread it into the part. A long value that
  isn't money still steps its size down to fit.
- **OverviewPage: a tile with no value says something** (#558). A part
  with no `value` shows its `line` in the value's place, muted, on up to
  two lines, rather than its icon and title alone.
- **Charts read point by point** (#576). `LineChart`, `MultiLineChart`
  and `StackedAreaChart` are each one Tab stop: a pointer, a finger (it
  follows a drag and stays where it lifts) or Left, Right, Home and End
  show a rule at the nearest point, a dot on each line there and a plate
  beside it with the date and each value (a StackedAreaChart's total
  too), announced politely. The mark is put away meanwhile; Escape or
  leaving puts it back. `readable={false}` turns it off for a chart that
  is decoration.

### How an app adopts it

1. Bump both packages, then `npx ui-foundation sync`.
2. Drop `headingFrom="text"` where you pass it (it's the default). Where
   a note's `#` must stay pinned to `headingLevel` whatever the text
   starts at, pass `headingFrom="hash"`
   ([`docs/consuming.md`](docs/consuming.md), "Notes headings from the
   text"). A test that found such a heading by its old level finds it
   one level up.
3. A Board whose `renderCard` draws its own mark from `saving` drops it,
   or the card shows two.
4. A test that tabs through a page with a chart meets one more Tab stop
   per chart, or passes `readable={false}` where the chart is
   decoration. A test that read MonthCalendar's heading as
   "<day> · Today" reads "<day>, Today".
5. Optional: drop `onTasksChange` from a `<Markdown>` inside a section
   with a long-text `edit`, where it hands over the same save; add
   `tasks: false` to a section whose boxes shouldn't tick.
6. Optional: move a Timeline's own `editing`/`adding` state and its
   swapped `body` onto `editor` and `add`; a finance overview passes
   `...compactMoney(amount)` for its money parts; a record's own photo
   button and `editInPlace` around ImageField can become `PhotoTile` and
   `photoInPlace` (`add-an-entity.md` "An image on a record").
7. `npm run verify`.

## 6.29.1 — The playbook after a Fresh UI Build; clean comments; steadier tests

npm package and `ui-foundation-backend` 6.29.1. Nothing an app runs
changes.

- **The entity playbook** (`add-an-entity.md`, synced), from a Fresh UI
  Build of an Invoice on 6.29.0 that passed: a plural `<entities>` name
  for the folder, gateway, mocks, hooks, table and addresses (one
  record's files stay singular), as the template has them; step 2 stages
  the regenerated `schema.d.ts` before `verify`; the view's phone-width
  wording matches what the view does (a `rail` section's labels sit
  beside their values). `cell-patterns.md` and `entity-plan-template.md`
  follow.
- **Comments say what's true now:** release tags, issue numbers, review
  IDs and decision dates are gone from about 135 files' comments and
  docstrings (migrations included), checked to change no code.
- **Tests:** the keyboard file-picker race (three specs) and the phone
  upload specs' caret and timing races are fixed; the template's
  `widget-view.spec.ts` routes example.com to a stand-in page.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.29.1, then `npx ui-foundation sync` (the playbook's text changes).
2. `npm run verify`.

No migration.

## 6.29.0 — Monthly on the 31st falls on the month's last day; the template on the new APIs

npm package and `ui-foundation-backend` 6.29.0.

- **A month day a month doesn't have falls on its last day** (the
  developer's decision). Both engines, `lib/recurrence.ts` and
  `foundation_backend.recurrence`, used to skip such a month, as RFC 5545
  does. "Every month" done on 31 January is now next due 28 February (29
  in a leap year), then 31 March; a yearly rule on 29 February falls on
  28 February in a common year. It applies to a rule's start day and to
  an explicit BYMONTHDAY. A day counted from the end (-31) and a fifth
  weekday (`5FR`) still skip a month without one. Feb 30 is now accepted
  (it falls on the month's last day); the "never falls" refusal is a day
  like Feb -30.
- **The template uses 6.26.0 to 6.28.0's APIs:** the Widget status from
  `defineStatuses`; `DeleteAction` with `id`, `remove` and `restore`; the
  Widgets list's header as a `ListHeader` in `pageHeader`, Show Deleted
  from DataTable's `deleted` and `useTableUrlState`'s `deletedFilter`, its
  empty states from `empty`, and the record's way back from
  `useListReturnPath`; ListEditor's `itemNoun`; Available From on
  `DateField` with `quickPicks`; `warnBareLinkLists`,
  `requireStableColumns` and `warnRawDateInputs` on in its lint config.
- uvicorn 0.56.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.29.0, then `npx ui-foundation sync`.
2. A schedule on the 29th, 30th or 31st of the month gets a new next
   date in a month too short for it: the month's last day, where it used
   to skip that month. Stored rules need nothing; only the days they
   expand to change. A test that expected the skip expects the last day.
3. Optional: an app made from an older template may copy the template's
   new shapes by hand (`template/src/routes/widgets/`).
4. `npm run verify` and `npm run verify:backend`.

No migration.

## 6.28.0 — Forms, editing in place, a list's states, pickers, images, lists you order, the shell, boards, dates, counts

npm package and `ui-foundation-backend` 6.28.0. The rest of the
improvement reviews of 2026-12-09 (`docs/reviews/`).

- **Forms.** `FormField` binds one field to the form by `name` (label,
  required mark, hint, error, the control from a render function).
  `EntityForm` and `FormDialog` take `form={form}` and read `dirty`,
  `errors` and `isSubmitting` from it (each prop still wins;
  `isSubmitting` is now optional). `NameDialog` is a FormDialog that asks
  for one name. Inside either form, Save waits while an `ImageField`
  photo uploads.
- **Editing in place.** `formEdits` builds a record's in-place edits from
  its form; five more row-edit cells (text, a day, a rating, several
  choices); an empty `EditableValue` shows the dash (its own empty text),
  and a value inside a line sits flush.
- **A list's own states.** DataTable's `empty` (`{ noun, filtered?,
  onClearFilters?, newAction? }`) words its empty states; `deleted`
  (`{ shown, noun?, onRestore, rowActions? }`) shows deleted rows with
  Restore; `useTableUrlState`'s `deletedFilter`; `useListReturnPath`
  brings a record's back arrow to the list as it was left.
- **Pickers.** `MultiPick filter={false}` shows the chips alone.
  `usePickerCreate` gives MultiPick, MultiReference and ReferenceCombobox
  a Create that opens the app's own form. A picked chip's edge reads
  apart in dark and every palette.
- **Images.** `ImageField` gives back the id type the app's upload
  returns, takes `thumbFor` and `viewFor` (the thumbnail opens large),
  and `FoundationProviders images={{ accept, maxSize }}` sets the rules
  once.
- **Lists you order.** `useListRows(value, onChange, { newItem })` drives
  ListEditor for plain state; `itemNoun` names the rows and Add;
  `RowOrder` is the order buttons for rows an app draws itself (focus
  kept, the move announced, a menu on a phone).
- **The shell.** `navCounts` maps an entry's `to` to its live count;
  `bottomBarPicker` with `<BottomBarSetting />` lets the person pick the
  phone's bar; `isNavSection`, `isNavItemGroup`, `NavChild` and
  `NavItemGroup` are exported.
- **Hubs.** `WidgetCard` takes `query`; `WidgetCardGroup` takes
  `storageKey` and `layout="grid"`; an OverviewPage value too long for its
  tile steps down in size instead of being cut.
- **Boards.** `BoardColumn` takes `isLoading`, `error` and `onRetry`, so
  a column loads and fails on its own; `onMove` may return the save's
  promise, and the card shows it's saving and a refused move is
  announced.
- **Records.** A rail `status` fact takes `iconOnly`; sections are keyed by
  tab and title (a dev warning names a duplicate).
- **Counts.** `tableHref(path, filters)` makes a count link carry every
  condition it counted; `CountLink`'s `label` takes `{ one, other }` or a
  function (`plural` is exported); a count's digit is a bigger target on
  a touch screen. The backend adds `foundation_backend.counts`
  (`related_count`, `count_order`).
- **Dates.** The playbook gives a day ahead `quickPicks`; an opt-in lint,
  `uiFoundation({ warnRawDateInputs: true })`, warns on the browser's own
  date and time inputs.
- The long note's pause budget is checked over three pauses; the
  template's demo notes use `headingFrom`, `foldKey` and `onTasksChange`.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.28.0, then `npx ui-foundation sync`.
2. An empty `EditableValue` now shows the dash: drop a hand-made
   `{x || <EmptyText …/>}`, and a test that expected nothing there reads
   the dash.
3. Optional, each to replace an app's own code: `FormField` and
   `form={form}`; `formEdits` and the new row-edit cells; DataTable's
   `empty` and `deleted`, and `useListReturnPath`; `usePickerCreate`;
   `ImageField`'s number ids, `thumbFor`, `viewFor` and `images`;
   `useListRows`, `itemNoun` and `RowOrder`; `navCounts` and
   `bottomBarPicker`; `WidgetCard query` and `WidgetCardGroup storageKey
   layout="grid"`; each `BoardColumn`'s own query states and `onMove`
   returning `mutateAsync`; `tableHref` and `related_count`.
4. Optional: turn on `warnRawDateInputs` and give due and start days
   `quickPicks`.
5. `npm run verify`.

No migration.

## 6.27.0 — Status marks, notices, Markdown, list URLs, deletes, hubs, the strip, sessions, timelines; this week's dependencies

npm package and `ui-foundation-backend` 6.27.0. More of the improvement
reviews of 2026-12-09 (`docs/reviews/`), and this week's non-major
dependency updates.

- **Statuses declared once.** `defineStatuses({ value: { kind, label } })`
  gives `kindOf`, `labelOf`, `mark(value, { iconOnly? })`, `fact(value)`
  and `options` for the pickers. New `StatusIcon` (a kind's icon alone)
  and `StatusLegend`; `StatusMark` takes `iconOnly` (the word in a
  tooltip and to screen readers). The ended tone is a quiet plum, apart
  from attention's red in both themes and every palette (the `--rose-700`
  and `--rose-400` primitives are now `--plum-*`). design-language
  "Status marks" sorts common status words into kinds.
- **Notices.** `Notice live` keeps its own status region, so a Notice that
  appears after load is announced; `NoticeRegion` is that region for
  several. `FormConflictNotice` is exported for an app's own form. The
  app lint config warns on an import of `ui/alert`, naming Notice,
  ActionError and ErrorState.
- **Markdown.** `appLinks` on `<Markdown>` opens a path or a same-origin
  address in the same tab, through the router. `foldKeyFor(app, entity,
  id, field?)` is exported. A range (`3–5`, `2020-2024`) never wraps at
  its dash. Only `~~` strikes through: a single `~` is plain text in the
  reader, the editor and every helper.
- **List URLs.** `useTableUrlState` takes `search` (`{ filter,
  placeholder?, label? }`) and returns FilterBar's `search` and the
  paused `searchTerm` (`SEARCH_DEBOUNCE_MS`); `choices` lists each
  filter's values, so a value the URL holds that isn't listed is dropped
  and `filters` come back typed. New exports `TableUrlSearch` and
  `FilterChoices`.
- **Deletes.** DeleteAction's sentence is built from `keeps`, `kind` and
  `instead`; `id`, `remove` and `restore` take the record's mutations
  (`DeleteMutation`), with `onDelete`/`onRestore` still winning. A
  `rowActions` entry with `delete` opens DeleteAction's confirm for the
  row (`DataTableRowDelete`).
- **Hubs.** `WidgetCard` takes `query` (`QueryState`, a TanStack result as
  is) and works out loading, error and empty. `WidgetCardGroup` takes
  `storageKey` (every card folds, remembered) and `layout="grid"` (the
  token `--hub-card-min-width`). An OverviewPage value too long for its
  tile steps its size down instead of being cut.
- **The record's strip.** A `KeyStat` takes `edit` (an `inPlace` preset),
  as a rail fact does; `KeyStats` takes `loading`, and `EntityView`'s
  `stripFigures` keeps the strip's place while the record loads.
- **SessionView.** `chrome="auto"` lets the header step aside for a reader
  or player; `align="center"` on `SessionView` and `SessionStage`;
  `keepAwake` takes any condition (`keepAwake={running}`).
- **Timeline** takes `isLoading`, `error` and `onRetry`, and
  design-language has "A record's dated history". "Which chart" is one
  table in design-language, and the playbook names `LineChart`.
- **Dependencies.** lucide-react 1.88, TanStack Query 5.108,
  react-hook-form 7.93, Vite 8.4, Vitest 5.1.2, ESLint 10.16,
  typescript-eslint 8.74, shadcn 4.24.1 (`styles/shadcn.css` follows it;
  the template's `tools` pin `shadcn` 4.24.1 and `@playwright/test`
  1.65.2), cn 0.5.2 and the rest of the npm group; cryptography 51.0.1
  (`ui-foundation-backend[push]` accepts `>=50.0.2,<51.1`), the pip group
  and stubs; the Actions group; Postgres 19 in the template's compose
  file and CI. `@milkdown/kit` stays on 7.23.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.27.0, then `npx ui-foundation sync`.
2. An app that imports `@tristan2828/ui-foundation/ui/alert` gets a lint
   warning; with `--max-warnings 0` it fails until each use moves to
   Notice, ActionError or ErrorState, or carries a disable comment saying
   why.
3. A note that used a single `~` for strikethrough shows it as plain
   text; write `~~` instead.
4. Optional: replace hand-written search wiring with `useTableUrlState`'s
   `search`; a status helper with `defineStatuses`; a hub's per-card
   `collapsible`/`storageKey` and grid class with `WidgetCardGroup
   storageKey layout="grid"`; a strip's own EditableValue wrapper with
   `{ label, edit }`; a second `useWakeLock` beside a SessionView with
   `keepAwake={running}`.
5. Optional: to move the dev database to Postgres 19, change
   `image: postgres:18` to `postgres:19` in `docker-compose.yml` and
   recreate the volume (`docker compose down -v` deletes the dev data,
   then `docker compose up -d`). A deployed database stays on its major
   until it's dumped and restored.
6. `npm run verify`.

No migration.

## 6.26.0 — Error states, FactList, a list's count, DataTable's row keys

npm package and `ui-foundation-backend` 6.26.0. From the improvement
reviews of 2026-12-09 (`docs/reviews/`).

- **ErrorState offers Try Again only where a retry can help** (`network`,
  `server`, `rate_limited`, `conflict`), never for `notfound`, `auth` or
  `validation`, even with `onRetry`. A new optional `back` (`{ label, to }`
  or `{ label, onClick }`) draws "Back To {label}"; EntityView's not-found
  uses it. `onRetry` may return a promise: Try Again shows it's working
  (a spinner, `aria-busy`) and takes no second press until it settles,
  also in `RefreshErrorNotice`, `FillInQueue` and `ModuleCard`.
  `ModuleCard`'s failed body says the kind's title and **Try Again** (it
  said "Couldn't load" and "Retry"). New type exports `ErrorStateBack`
  and `RetryHandler`; design-language has an "Error states" section.
- **FactList's items draw their own links**: `FactListItem` takes `to`,
  `href` and `removed` (as the rail's list fact does), `meta` (a muted
  second line) and `end` (at the item's end). `FactList` takes
  `emptyText`. An opt-in lint, `uiFoundation({ warnBareLinkLists: true })`
  (rule `ui-foundation/bare-link-list`), warns on a list whose every item
  is only a link.
- **A list's header shows its count.** A `ListHeader` passed as a
  DataTable's `pageHeader` with no `count` shows the table's total (the
  pager's "of N"), nothing while loading or failed; `count={null}` turns
  it off. The playbook's list step names ListHeader in `pageHeader`.
- **DataTable keys rows by their `id`** when there's no `getRowId` (by
  index only for a row with no `id`), `RelatedTable` too. `TableRow` has
  `highlighted`, the highlighted row's look for a hand-built table. A new
  `stickyToolbar` pins the framed look's top bar, with the column header
  and sticky group headings below it. An opt-in lint,
  `uiFoundation({ requireStableColumns: true })` (`STABLE_COLUMNS`),
  fails `columns` built inline in render.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.26.0, then `npx ui-foundation sync`.
2. An e2e test that looks for **Retry** or "Couldn't load" in a
   `ModuleCard`'s failed body looks for **Try Again** and the kind's
   title. A test that pressed Try Again on a not-found, not-authorized or
   check-the-form error drops that step: the button is gone there.
3. A `ListHeader` in `pageHeader` with no `count` now shows the total. A
   test that reads the header's text exactly allows for it, or the app
   passes `count={null}`.
4. Rows with an `id` are keyed by it. An app that relied on index keys
   (a row's state kept by position across a re-sort) passes its own
   `getRowId`.
5. Optional: turn on `warnBareLinkLists` and `requireStableColumns` in
   `eslint.config.js` and fix what they find.
6. `npm run verify`.

No backend change and no migration.

## 6.25.0 — Audio cues: one rebook at Go, and hush() leaves idle speech alone

npm package and `ui-foundation-backend` 6.25.0.

- **One rebook at Go.** A screen that books from its start click books on
  a context still starting, whose clock stands still. `cuesInSync()` read
  that as drift, so a screen checking it on a tick rebooked on every tick
  until the context ran (about a dozen times). Now `cuesInSync()` is true
  until the context first runs, and that first run, with bookings made
  before it, anchors the check afresh, takes back the bookings still to
  come and fires `onCuesRecovered` once, so the screen books once more on
  the running clock. A booking already due (a line said at once from the
  click) is kept and plays. A first run with nothing booked fires nothing,
  and a stop later is still the full recovery it was.
- **`hush()` cancels the browser's speech only when a fallback line is
  speaking or waiting** (or `speechSynthesis.speaking` or `.pending` says
  so). With every line a clip, Pause, Mute, Voice off and Stop no longer
  touch iOS's speech. `AudioCuesEnvironment.speechSynthesis` may now carry
  `speaking` and `pending`; both are optional.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.25.0, then `npx ui-foundation sync`.
2. A screen whose `onCuesRecovered` callback books again from where its
   run is (as `timed-screens.md` "Sound" has it) needs nothing more: that
   callback now also runs once just after Go. A callback that assumed it
   only ever follows an interruption (a log line, a message saying the
   sound came back) should allow for that first call.
3. A screen that checks `cuesInSync()` on a tick keeps doing so; Go no
   longer makes it rebook. A screen that doesn't check it yet can now add
   the check without the rebooks at Go.
4. `npm run verify`.

No backend change and no migration.

## 6.24.1 — The template's fixes, and the docs as a control surface

npm package and `ui-foundation-backend` 6.24.1 (the backend is unchanged
but for the version). The last two steps of the December 2026 review:
step 14 (the template) and step 17 (the docs). Nothing to change in an
app but the version.

### How an app adopts it

1. Bump both packages to 6.24.1, then `npx ui-foundation sync`.
2. Optional, for an app from the template: the template's fixes below
   are in `template/` at `v6.24.1`; copy the ones the app's own Widgets-
   shaped screens need.

### The template

- The Available From picker shows the saved day east of UTC; it showed
  the day before.
- A widget's category names past the 20th show. The lookup by id sends
  its own `limit` (more than 100 ids in several requests), and
  `GET /widget-categories?ids=` returns every id asked for; `limit`
  applies to a search only. The typeahead orders by name, then id.
- The widgets list has a **Deleted** view, where a deleted widget waits
  with **Restore** ("Restored X", with Open). The entity playbook
  (`add-an-entity.md`, synced) describes it.
- The form's Category box names a category that isn't on the search's
  first page.
- Status sorts in its enum's order (draft, active, archived) on every
  database and in the mock; the mock sorts price by amount.
- What Postgres answered with a 500 is a 422: a price over 8 digits
  before the point, an id outside 1 to 2147483647, a NUL in stored text
  or a search.
- An unknown address shows a "Page not found" page inside the app.

### Docs (repo only)

- `DEFERRED.md` is one line per item, each linking to its own file in
  `docs/deferred/`, so one read covers the queue. The December 2026
  review's findings no step fixed are rows there, and
  `REVIEW-2026-12.md` is deleted (it is in git history).
- `BLOCKERS.md` lost the items that were answered two majors ago.
- `check-comment-rule.mjs` (in the package's `verify:fast`) fails on a
  new release tag, issue number, review ID or date in a code comment or
  in `conventions/`; its baseline holds today's 47 and only shrinks.
- The table above says what each 6.x release asks of an app; the synced
  "Upgrading the Foundation" points at it.

## 6.24.0 — The December 2026 review: safety net, session, tables, shell, OAuth

npm package and `ui-foundation-backend` 6.24.0. Plan steps 11, 12, 13,
15 and 16 of the December 2026 review (`docs/REVIEW-2026-12.md`).

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.24.0, then `npx ui-foundation sync`.
2. **Tests now fail on page errors.** `test` from
   `@tristan2828/ui-foundation/testing` fails a test whose page threw an
   uncaught error or logged a `console.error` (the browser's "Failed to
   load resource" lines aside). Fix any error the suite now reports, or
   allow one a test causes on purpose with
   `test.use({ pageErrors: { allow: [/its text/] } })` (`'allow'` turns
   the check off).
3. **An endpoint of the app's own that answers 200 or 201 with an empty
   or non-JSON body** must answer 204 instead (or return JSON): it now
   fails as a network error.
4. **An app whose browser pages post to its API from another origin**
   passes `cross_site_writes=True` to `SecurityHeadersMiddleware`; every
   other app does nothing.
5. Optional, for apps from the template: copy
   `scripts/check-backend-live.sh` and the new `check-backend-postgres.sh`
   (they run `alembic check`), and add
   `autogenerate_plugins=["alembic.autogenerate.*", "~alembic.autogenerate.comments"]`
   to `context.configure` in `backend/migrations/env.py`.
6. `npm run verify` and `npm run verify:backend`.

No migration to copy.

### Testing and CI

- `watchPageErrors` is exported for a page an app's own fixture opens;
  the package's specs and the fixture harness fail on a missing fixture
  or a page error.
- The axe sweep reads every fixture state from the fixture files (449
  states in both themes), so no hand list can miss one.
- The typing budget no longer retries.
- CI's `verify-backend` runs `check-backend-live.sh` against its
  Postgres: migrations, the comment check, `alembic check` and a running
  server sent requests. `RecoveryCode.user_id` and `PendingLogin.user_id`
  now declare `ondelete="CASCADE"`, as their migration always made them.

### Session and transport

- A 2xx response whose body can't be read (cut off, empty, or not JSON)
  is a `network` error instead of `undefined` data.
- `toAppError` no longer throws on a 422 whose `detail` is an object,
  and never returns an object as `message`.
- Any change of signed-in user drops the query cache, the mutation cache
  and the records opened lately, including another person found by a
  refetch of `/auth/me` (signed out and in again in another tab).
- Log Out unsubscribes this device from push and removes it from the
  account (new `PushController.forget()`).
- A lazy chunk that fails while offline no longer reloads the page.
- A 422 with a sentence and no fields shows on Login and Create Account.

### Editing in place and tables

- Leaving a screen while a field's save is in flight waits for the save
  and goes, asking only if it fails.
- A background refetch that fails no longer replaces a loaded record
  (`EntityView`) or rows (`DataTable`) with the error state: they stay,
  with an open field's draft, and the error shows above them with Try
  Again. A `notfound` still shows "Not found".
- In a table with a `detailPanel` only the row's title link picks the
  row; other links are followed.
- A double-click on a list item's Remove no longer removes the next item.
- Shift+click on a header sorts by that column alone; group sections keep
  their rows when a group appears before them; `useTableLayout` keeps a
  page set in the same handler; `?page=Infinity` reads as page 1;
  `FormDialog` stays open while it saves; Esc on an autosaving field
  never drops what's unsaved.

### Shell, dates, pickers and charts

- `byDay` puts a plain date (`'2026-12-09'`) under its own day in every
  time zone.
- `ReferenceCombobox` offers Create only once the search for what's
  typed has answered, never against an earlier or failed search.
- LineChart, MultiLineChart and StackedAreaChart place an x by time only
  for a number, an ISO day or an ISO timestamp; other labels are evenly
  spaced, the same in every browser. A y that isn't a finite number is
  left out (0 in a stack) instead of blanking the chart.
- MultiLineChart's target label goes under its line when the plot's top
  leaves no room.
- A dark `SessionView` or `ImageViewer` keeps the app's palette.
- `StepTrack` and the stepper centre the current step, and a `StepTrack`
  first drawn with no steps still becomes scrollable once they overflow.
- `ImageField` taken away mid-upload calls `onBusyChange(false)`.
- `useControls` leaves Space and Enter to menu items, options, tabs,
  checkboxes, radios and `summary`.
- `SpinWheel` reports the slice the pointer stops on, even if `items`
  changed mid-spin.

### Backend: OAuth and auth

- A refresh token presented again after any later refresh, not only the
  next one, ends the AI chat's connection (tokens carry their chain,
  `<chain>.<random>`; no migration).
- `/oauth/authorize` never redirects a malformed request.
- `SecurityHeadersMiddleware` refuses cross-site and same-site writes
  that carry the sign-in cookie (`Sec-Fetch-Site`), unless
  `cross_site_writes=True`.
- TOTP tries, used steps and recovery codes hold under concurrent
  requests, and only ASCII digits are a code.
- A concurrent duplicate registration and a NUL in a name are 422s.
- Also: `form-action` on the OAuth pages, a 64 KiB cap on unauthenticated
  OAuth bodies, each MCP batch message counted toward the rate limit,
  later batch items working after a failed one, `set_password` ending
  pending TOTP sign-ins with a length cap, the approval page's wording on
  deleting, and the seed-email deploy check ignoring case. To opt in to
  `form-action 'self'` in the app's CSP now:
  `csp_extra={"form-action": ["'self'"]}`.

## 6.23.1 — Dependencies, jobs and reminders

npm package and `ui-foundation-backend` 6.23.1. Plan steps 7 and 10 of
the December 2026 review (`docs/REVIEW-2026-12.md`).

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.23.1, then `npx ui-foundation sync`.
2. `npm update dompurify` (it comes through `@milkdown/kit`), so the
   app's own lock takes 3.5.1.
3. `npm run verify` and `npm run verify:backend`. `check-deps` is
   stricter (below): an app with an `npm:` alias, a git, URL or `file:`
   spec or a dist-tag in `package.json` now fails it, and moves that
   dependency to a registry range.

No migration.

### Dependencies

- **Security updates:** `cross-spawn` 7.1.2 (command injection on
  Windows, critical), `dompurify` 3.5.1 (`SAFE_FOR_TEMPLATES` bypass),
  `minimatch` 11.0.10.
- **`shadcn` is a devDependency of the package.** Its Tailwind layer
  ships as `styles/shadcn.css`, so the shadcn CLI and its `cross-spawn`
  no longer reach an app's production install. The built CSS is
  unchanged.
- **`ui-foundation check-deps` is stricter:** an alias (`npm:`), a git,
  URL or `file:` spec or a dist-tag fails, in `overrides` too (the
  foundation's own `npm pack` tarball excepted), and `--package` checks
  another `package.json`. The backend's `check_deps` takes only
  `name[extras]==version`: a URL, a wildcard or `===` fails.
- In this repo, the backend venv is locked
  (`packages/backend-foundation/requirements-lock.txt`, checked by
  `verify.sh`) and Dependabot covers npm, pip, Actions and Compose.

### Jobs and reminders (backend)

- A scheduled job whose lock was taken when a database error hit
  (reading its last run) no longer stays "Already running" until a
  restart: the process and advisory locks are released.
- `is_running` (`GET /api/jobs`) reads `pg_locks` instead of taking the
  lock, so looking can't make a tick skip.
- A reminder due just before midnight and first checked just after is
  still sent, as the day before's.
- A repeating reminder whose push drops a gone device is stamped instead
  of failing the run and re-sending every minute.
- A push service's 400, 401 and 403 now delete the subscription, as 404
  and 410 do (`push.GONE_STATUSES`).

## 6.23.0 — The December 2026 review's first fixes

npm package and `ui-foundation-backend` 6.23.0. Fixes from the December
2026 review (`docs/REVIEW-2026-12.md`, plan steps 1 to 6, 8 and 9). Two
changed backend defaults need an app's attention; they ship in a minor at
the developer's call.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` and `ui-foundation-backend` to
   6.23.0, then `npx ui-foundation sync`.
2. **Jobs are no one's to run by hand until the app says.**
   `POST /api/jobs/{name}/run` answers 403, and a run's `log`, `error`
   and `params` read `[]`, null and null. To keep the old behaviour
   (everyone signed in runs and reads), add this beside the app's jobs:
   ```python
   from foundation_backend.routers.jobs import allow_jobs, any_signed_in_user
   allow_jobs(run=any_signed_in_user)
   ```
   Only do that in an app with sign-up closed. Otherwise name the
   accounts, for example
   `allow_jobs(run=lambda user, job: user.email == "me@example.com")`.
   `read=` is a separate rule if wanted.
3. **`APP_ENV` is `production` or `development`.** Unset or empty is
   development. Any other value (`prod`, `Production`) stops the app at
   startup. Fix the value in the app's environment.
4. Decide whether sign-up stays open: `docs/deploy.md`'s new checklist
   step 6.
5. `npm run verify` and `npm run verify:backend`.

No migration. `login_limits.clear_failures` now takes
`(session, account)`; only the package's own routes called it. Nothing in
an app's `openapi.yaml` has to change: `check-contract` passes as before.

### Backend

- **Sign-up and the limits behind it.**
  - `POST /auth/register` allows `REGISTER_MAX_PER_IP` tries per client
    IP an hour (5, made or refused), then 429. It hashes the password
    before its first query, so no database connection is held across the
    hash.
  - A successful sign-in clears only that account's failures, no longer
    the IP's.
  - A client IP longer than 64 characters is kept as its hash, so a long
    `CLIENT_IP_HEADER` value can't make both failures go unrecorded.
  - `allow_jobs(run=, read=)` in `foundation_backend.routers.jobs` says
    who may run a job by hand and read a run's details (above).
  - Voice: each user gets `VOICE_RENDERS_PER_USER_PER_HOUR` new lines
    (300; cached ones are free; then 429 and the browser's speech).
    `VOICE_DIR` is capped at `VOICE_CACHE_MAX_MB` (500), least recently
    used clips first.
  - The template's uploads are capped at `FILES_MAX_MB_PER_USER` (500)
    per user, then a 422 on `file`.
- **Error reports carry no row values.** `scrub` (every error report,
  the log line, job-run errors and MCP tool failures) now also cuts
  Postgres's `DETAIL:`, `HINT:` and `CONTEXT:` lines. Before, a unique
  violation's `Key (email)=(…) already exists` reached the log and the
  error-reporting DSN. It also caps the input before scrubbing and no
  longer backtracks, so a crafted 16 kB client stack can't hold the event
  loop for a second.

### Package

- **`useRecordUpdate` keeps a save with its record.** On a screen that
  changes record without remounting (the template's `widgets/:id`
  route), a save that was in flight or waiting its turn was handed the
  new record's options: its answer or refusal landed on the new record,
  and a queued change was sent to it. Each record's saves now have their
  own mutation key. Two Keep Mine holes are closed: with another save of
  the record still waiting, Keep Mine is sent on the newer version (it
  got a second 409); for a record cached only in a list, the conflict
  waits for the list's refetch. A refetch that started while a save was
  out no longer writes the old record back over the saved one.
- **Schedules: a rule that never falls stops at once, and a next
  occurrence no longer walks from the start.** `lib/recurrence.ts` and
  `foundation_backend.recurrence` walk a rule's days themselves, the same
  code on both sides, from near the moment asked about. A rule that goes
  28 years without a day now has no next occurrence, found at once
  (before, about a second walking to the year 9999). npm `rrule` and
  python-dateutil are now the tests' reference and stay dependencies.
  `recurrencePhrase` says an until's year when reading it from the start
  would land a year early. `RecurrenceField` keeps its start through a
  phrase it can't read. Both sides now check alike
  (`recurrence-validation.json`): the backend takes COUNT up to 9999, and
  the browser refuses more than 24 times and a rule over 200 characters.
- **Rich text: notes the merge refused stay editable.** A note with a
  list, code fence or quote indented by a few spaces, a long note with
  footnotes, or a label defined twice can be edited again; an untouched
  indented block keeps its first line's indent. A pasted link or image
  stores the address `linkHref` makes of it (`example.com` gains
  `https://`). Anything that stops a save, not only the merge's refusal,
  shows the field's message and reaches `onProblem`; an unexpected fault
  also goes to `reportError`.

### Conventions and docs (synced)

- **The upgrade recipe and the entity playbook cover the backend.** The
  synced "Upgrading the Foundation" bumps both pins to one version, reads
  every skipped release's `CHANGELOG.md` entry, copies the migrations
  they name from `foundation_backend/migrations/`, and runs
  `npm run verify:backend` as well as `npm run verify`.
  `docs/foundation/add-an-entity.md` gains step 10, the entity's backend
  side, with verify as step 11; where the Widgets demo differs from the
  playbook, the playbook wins.

### Repo only (nothing ships)

- `release.yml` releases `main` only: `decide` fails on any other ref,
  and both publish jobs refuse one. Running it or tagging by hand is the
  developer's.
- CI: a check reads the root `.claude/` files on every change; PR checks
  re-run on `edited`; `check-ci-split.mjs` pins `verify:backend` and
  fails on an `e2e/*.spec.ts` with no tests in the harness run.

## 6.22.1 — LineChart's target label keeps clear of the marked value

npm package and `ui-foundation-backend` 6.22.1 (the backend is unchanged
but for the version). Nothing to change in an app but the version.

- **`LineChart` no longer draws its target's label over the marked
  value.** With a `target` and a `mark` (most often `mark="last"`) whose
  point sat at or near the target, the two labels were drawn on top of
  each other at the plot's right edge, worst on a short plot
  (`height={96}`). When the marked dot or its value would meet the
  target's label, the label now moves to the end of its line away from
  the dot (the left end for a dot on the right half). No new props.
- **Neither label leaves the plot at a short height:** the target's label
  goes under its line, and the marked value under its dot (or over it, for
  `mark="min"`), when the plot's edge leaves no room on the usual side.
- Neither label wraps onto a second line (`whitespace-nowrap`), so its height is known.
- The placing rule is `labelPlaces` in `src/lib/line-chart-layout.ts`
  (not exported), unit tested in `tests/line-chart.test.tsx` (the latest
  value at the target and within a few points of it, on a 96px plot). A
  new story, "Near target", is in `fixtures-visual.spec.ts` (axe in both
  themes and every palette, the glyph check), and `e2e/line-chart.spec.ts`
  checks at 1280px and 390px that the two labels and the dot never
  overlap and stay inside the plot.

## 6.22.0 — MarkedScale: a value on a scale with named marks

npm package and `ui-foundation-backend` 6.22.0 (the backend is unchanged
but for the version). Additive: nothing to change in an app but the
version.

- **`MarkedScale`** (new export, with `MarkedScaleProps` and
  `MarkedScaleMark`): where one value sits on a horizontal scale with
  named marks, such as a reading against its thresholds or a price
  against a target. Props `min`, `max`, `value` (`null` draws no pin),
  `band` (`{ low, high, label? }`, an outlined span), `marks`
  (`{ value, label }`), `label` (its accessible name), `format` (a value
  in words) and `emptyText`. Drawn in tokens only: the track `muted`, the
  band outlined in `primary`, the pin `foreground` with its value over
  it, a `muted-foreground` tick and a label (value, then name) under each
  mark. Labels that would collide drop to their value; under 480px (the
  scale's own width) every label is its value; a value that would still
  overlap is left out, its tick kept.
- **Read as a meter:** `role="meter"` with `aria-valuemin`,
  `aria-valuemax`, `aria-valuenow` (clamped to the scale) and an
  `aria-valuetext` naming the marks either side ("21.5°C, between 16°C
  Heating on and 26°C Cooling on"). The marks and the band are a visually
  hidden list beside it. No value is an image named by `label` and
  `emptyText` ("Room temperature: No value").
- **Docs:** design-language.md "A value against named marks";
  add-an-entity.md's record view patterns name it.
- **Tests:** `tests/marked-scale.test.tsx`, `e2e/marked-scale.spec.ts`
  (laptop and phone widths, axe in light and dark), and its two stories
  in `fixtures-visual.spec.ts` (axe in both themes and every palette, the
  token-colour check).

To take it: update both packages.

## 6.21.0 — Keys and a game controller as one input layer

npm package and `ui-foundation-backend` 6.21.0 (the backend is unchanged
but for the version). Additive: nothing to change in an app but the
version, unless it has its own `kbd.tsx` (below).

- **`useControls({ controls, onAction, enabled?, sticks? })`**: a screen
  declares its actions once, each with its `keys`, its pad `buttons`
  (named by place: `south`, `l1`, `left`, `lsLeft`…), `repeat` and the
  legend's `does`, and `onAction(action, source)` says what it means now.
  Keys: one capture-phase `keydown` listener; a press with Alt or Meta,
  in a field or `contenteditable`, or Space and Enter on a button, link or
  switch is left alone; `Ctrl+` bindings; a held key fires only a control
  with `repeat`; `false` from `onAction` keeps the key's default. The pad:
  the Gamepad API's `standard` pads, read each animation frame only while
  one is connected; a press fires once, a held `repeat` button again
  after 400 ms then every 130 ms; a stick direction is down past 0.6 and
  up under 0.4; what is down when reading starts (enable, connect, the tab
  shown again) fires nothing until let go, so the press that shows a pad
  to the page only connects it. Returns `{ pad }`: `none`, `connected` or
  `unsupported`. The rules are `createControls`, tested in
  `tests/use-controls.test.ts`.
- **`legendRows(controls)`** and **`keyLabel(binding)`**: the legend from
  the same table, controls with the same `does` in one row, the keys as
  keycaps say them (`←`, `PgUp`, `Esc`, `Ctrl+←`).
- **`ControlsLegend`** (`rows`, `showButtons`, `letters?`): the rows as a
  `<dl>`, keycaps, the pad's glyphs once one is connected, what each does.
- **`PadGlyph`** and **`PadGlyphs`**: a pad button as a mark the size of
  a keycap in `currentColor`, in Xbox letters (default) or Nintendo's;
  D-pad directions as one cross and a stick's as one ring.
- **`Kbd`** (`@tristan2828/ui-foundation/ui/kbd`): shadcn's keycap, with
  its text in `text-foreground` (shadcn's muted text measured 4.34:1 on
  `bg-muted`).
- **`fakeGamepad(page, { mapping?, id? })`** in
  `@tristan2828/ui-foundation/testing`: a stand-in pad behind
  `navigator.getGamepads()`, with `connect`, `disconnect`, `hold`,
  `release`, `tilt` and `press`. With a paused fake clock: `hold`,
  `clock.fastForward(50)`, `release`, `clock.fastForward(50)`.
- **Docs:** `docs/foundation/controls.md` (new), a `useControls` row in
  `timed-screens.md`'s parts, and a "Controls" section in `AGENTS.md`.

How an app adopts it: update both packages and run `npx ui-foundation
sync`. An app with its own `src/components/ui/kbd.tsx` deletes it and
imports `Kbd` from `@tristan2828/ui-foundation/ui/kbd` (lint refuses the
app's copy once the package ships it). A screen with a `keydown` listener
of its own moves to `useControls` when it is next worked on.

## 6.20.0 — Read keys: another app's server reads as a user

npm package and `ui-foundation-backend` 6.20.0 (the npm package is
unchanged but for the version). Off by default and additive: an app that
doesn't turn it on changes nothing but the version.

- **Read keys** (`foundation_backend.read_keys`): a key another app's
  server sends as `Authorization: Bearer rk_…` to read this app's API as
  one of its users, behind `READ_KEYS_ENABLED` (default off; off, a Bearer
  header is ignored). `get_current_user` takes one when no session cookie
  is sent. The rules, each with its test (`tests/test_read_keys.py`):
  `GET` and `HEAD` act as the key's user; any other method with a good key
  is a 403, "Read keys can only read"; a wrong or revoked key, or one of a
  disabled account, is a 401; `/auth/*`, `/mcp`, `/oauth/*` and
  `/.well-known/*` (with or without `/api`) never take a key; a session
  cookie wins over a key. `last_used_at` is written at most once a minute.
- **Only the hash is stored:** `python -m
  foundation_backend.scripts.create_read_key <email> <label>` prints
  `rk_` and 32 random bytes (URL-safe base64) once and keeps its sha256;
  a label is used once, revoked keys included, and a disabled account gets
  none. `revoke_read_key <label>` ends one.
- **Wrong keys count in the sign-in limits**: each is a failure from the
  client's IP, as a wrong password is (`login_limits.record_failure` and
  `refuse_if_limited` take `account=None` for the IP's limit only). Over
  the limit, keys and passwords from that IP get the 429; a good key
  doesn't clear the count.
- **Table** `read_keys` (`ReadKey`, in `read_keys_models`, on
  `SQLModel.metadata` only once imported): reference migration
  `0021_read_keys.py`, the template's `0024`, every column commented.
  `remove_user` deletes an account's keys.
- **Docs:** the template's `docs/deploy.md` "Read keys", the backend
  README, `docs/consuming.md` "Read keys: another app's server reading
  this one (6.20)".

To take it: update both packages. To turn it on: copy the migration,
re-export `ReadKey` from `app/models.py`, set `READ_KEYS_ENABLED=true`
and make a key (`docs/consuming.md`).

## 6.19.0 — A phone's record tabs, list rows and page padding

npm package and `ui-foundation-backend` 6.19.0 (the backend is unchanged
but for the version). Additive: nothing to change in an app but the
version, unless a page pulls itself out on a phone (below).

- **EntityView's tabs fade at the edge.** A tab row wider than its box (a
  print's five tabs at 390px: 374px of tabs in 342px) scrolled with a
  scrollbar under it and cut a tab mid-word ("Deta"). The row still
  scrolls in its own box, never the page, but has no scrollbar on a phone
  and fades out at each edge with more past it (`useEdgeFade`, inside);
  the line under the tabs stays whole. From md up a thin scrollbar stays
  for a mouse. Tabs that fit don't fade.
- **ListEditor's rows on a phone.** Below md each row shows its item and
  one ⋯ button ("Actions for item 2") whose menu holds Move Up, Move Down,
  Duplicate (with `onDuplicate`) and Remove, so a long item keeps the
  row's width instead of wrapping beside four buttons. From md up the
  buttons sit beside the item as before. `EditableList`, built on it,
  gets the same. A test that counts every `[aria-expanded]` in a list may
  now also find the (hidden) ⋯ trigger: its `data-slot` is
  `list-editor-row-menu`. **To take it:** an e2e test that clicks a row's
  button ("Move item 2 up") at a phone's width now opens "Actions for
  item 2" and picks Move Up from the menu; the template's
  `e2e/list-row.ts` (`clickRowAction`) does either by what's on screen.
- **`usePagePadding('compact')`**: a page asks `AppShell` for 12px at a
  phone's sides instead of 24px while it's on screen; from md up, and at
  the top and bottom (the bottom bar's room too), nothing changes. It
  returns whether there is a shell to ask. **To take it:** a page that
  pulls itself out on a phone with `max-md:-mx-3` drops that class and
  calls `usePagePadding('compact')`; it looks the same.

## 6.18.1 — Keep Mine after a conflict saves on the newer version

npm package and `ui-foundation-backend` 6.18.1 (the backend is unchanged
but for the version). Nothing to change in an app but the version.

- **`useRecordUpdate` with `withVersion` waits for the newer version on a
  conflict.** After a 409 (AppError kind `conflict`) the hook refetched the
  record's detail but didn't wait for it, and the save rejected at once.
  A field's Keep Mine pressed before that refetch landed started the next
  save, whose `onMutate` cancelled the refetch, so it was sent on the old
  `updatedAt`: a second 409, and what was typed wasn't saved. The save now
  rejects only once the newer record is cached (the refetch joined with
  `cancelRefetch: false`, a refetch already running isn't restarted), so
  Keep Mine is built on it. A refusal's toast still shows at once. The
  edit form's check (`useFormVersion`) already held Keep Mine until its
  refetch answered, and is unchanged.
- **An app's own workaround can go:** an `onError` passed to
  `useRecordUpdate` that awaits `refetchQueries` or `invalidateQueries` on
  the detail after a conflict, so the conflict reaches the field with the
  latest version, does what the hook now does itself. Remove it when
  taking this version (leaving it in is harmless: it joins the same
  refetch).
- **Tests:** `tests/record-update-version.test.ts` (a conflict rejects only
  once the newer version is cached, and a save at once after it carries
  that version); the template's `e2e/widget-edit-in-place.spec.ts` "Keep
  Mine saves on the newer version even when it is slow to arrive", which
  holds the widget's GET for 3 s and presses Keep Mine the moment it
  shows. Without the fix it failed 20 of 20 (a second 409); with it, 20
  of 20 passed (`--repeat-each 10`, desktop and phone).

To take it: update both packages; drop any conflict-refetch `onError`
workaround.

## 6.18.0 — A group of views in More Views, items at its foot, and a node after the pills

npm package and `ui-foundation-backend` 6.18.0 (the backend is unchanged
but for the version). All additive: nothing to change in an app but the
version. For an app that lets people save their own views on a list,
shown beside its fixed ones without drawing outside DataTable's row; the
table stores nothing, the app keeps the views and draws the dialogs.

- **`group` on a view** (`DataTableView.group`): in the More Views menu,
  views with the same group sit together under it as a heading ("Your
  Views"), in the order its first view comes, before the views with none.
  Each section is its own radio group, named by its heading; only the view
  that's on is checked. A grouped view that's a pill draws as any pill.
- **`viewsMenuFooter`** on `DataTable`: items at the foot of More Views,
  after a line (`DataTableViewsMenuItem`: `label`, `onSelect`); a pick
  closes the menu. The button shows for them even when no view is left
  over.
- **`viewsEnd`** on `DataTable`: a node after the pills and More Views, on
  their line and in a phone's sideways-scrolling row (a "Save View"
  button). Shown only with `views`.
- **Docs:** `cell-patterns.md`, "Views a person saves sit in their own
  group".
- **Tests:** `tests/split-views.test.ts` (`groupMenuViews`: a group first,
  groups in order, a blank group as none); `e2e/data-table-view-groups.spec.ts`
  on the harness's ViewGroups fixture (the heading and order, the footer's
  pick, a grouped view on and checked across sections, the end node's place
  at 1280 and 390, axe with the menu open in light and dark); the fixture
  in `e2e/fixtures-visual.spec.ts`.

To take it: update both packages; pass `group`, `viewsMenuFooter` and
`viewsEnd` where wanted.

## 6.17.0 — A record's history, on screen and from a chat

npm package and `ui-foundation-backend` 6.17.0. All additive: no
migration, nothing to change in an app but the version, and each piece is
opt-in. The audit log (`audit_log`, 6.0) can now be read back without SQL:
a `ChangeHistory` for a record's page, and a `history` tool for AI chats.

- **`ChangeHistory`** (`@tristan2828/ui-foundation`): a record's changes on
  a `Timeline`, newest first, folded after five. Each change: who, in
  semibold ("Someone" once the account is removed), "via <chat>" muted
  when an AI chat made it ("via an AI chat" once the chat is gone), then a
  line per changed value: its label muted, the old value struck through,
  "→", the new one ("None" muted for an empty value). A `long` key (notes)
  reads "Changed" with Show for its before and after. A create, delete or
  restore is one line: "added the game", "deleted the game", "restored the
  game". Dates read "Today", "Dec 5", "Nov 28, 2025", the time on hover.
  Props: `changes` (`ChangeHistoryItem[]`: `id`, `at`, `action`, `byName`,
  `viaChat`, `chatName`, `before`, `after`), `noun` ("the game"),
  `describe(key)` (a key's `label`, its value's `format` and `long`, or
  null to leave it out; an update with nothing left isn't drawn),
  `footnote` ("Showing the newest 200."), `emptyText` (default "No changes
  logged yet"), `label` and `now`. The types are `ChangeHistoryItem` and
  `ChangeHistoryKey` (`RecordChange` was already `useRecordUpdate`'s).
- **`TimelineItem.dateTitle`**: more of the date on hover, the `<time>`'s
  `title`.
- **`McpEntity.history`** (`ui-foundation-backend`): the app's check of
  who may read a record's history, `async (session, user, record_id) ->
  None`, raising an `HTTPException` (404 for a record that was never
  there). Set on any entity, it adds the read-only **`history` tool**:
  `entity` (those with a check), `id`, `limit` (default 20, at most 50),
  `beforeId` for older changes. It answers one change a line, newest
  first: the time in UTC, the person ("someone" once the account is gone),
  "via <chat>" or "via an AI chat", and for an update each changed key's
  value before and after as JSON; a create, delete or restore names the
  entity's `summary` keys only. A check that raises is the tool's refusal,
  as `fetch`'s 404 is. The built-in instructions gain "To answer who
  changed a record or when, call history."
- **The template:** widgets set `history` (`_widget_history`: the owner,
  a deleted widget included); `tests/test_mcp.py` reads a widget's
  changes back through the tool and is refused another user's.
- **Docs:** `add-an-entity.md` "The record view" (a History tab, last),
  "Log the entity's writes" and "What a chat is told about an entity";
  `design-language.md` "Parts of the page standards"; the template's
  `docs/deploy.md` "The log".
- **Tests:** the package's `test_mcp_tools.py` (listed only when an entity
  sets `history`, read-only; a record's changes newest first with who and
  which chat, a removed account and a gone chat; `beforeId` pages; refused
  as `get` is when the check raises); `tests/change-history.test.tsx`
  (each action's words, a chat's change, a removed account, None, a long
  value behind Show, keys left out, the dates, more than five behind Show
  All, empty); `e2e/change-history.spec.ts` (Show and Hide, Show All, the
  time on hover, the phone layout); axe on its three fixtures in both
  themes (`e2e/fixtures-visual.spec.ts`).

To take it:

1. Update both packages.
2. **A chat's `history` tool:** set `history` on each `McpEntity` that
   should answer it, a function that raises 404 (or 403) for a record the
   user may not read (add-an-entity.md "What a chat is told about an
   entity").
3. **A screen:** a route of the app's own that calls `read_history` and
   returns the rows; the gateway maps them to `ChangeHistoryItem`, and the
   record's page draws `<ChangeHistory>` in a History tab, last.

## 6.16.0 — A job's run keeps who started it and with which parameters

npm package and `ui-foundation-backend` 6.16.0. `foundation_backend.jobs`
records, with every run, the signed-in user who started it and the
checked parameters it ran with, so a job's run is its own trail ("who
started the import that overwrote this, and for what?"). **One
migration**, every app with `job_runs`, copied from the package; the npm
package's code is unchanged.

- **`job_runs.user_id`** (integer, nullable, no foreign key, no index):
  the `users.id` of the signed-in user whose `POST /jobs/{name}/run`
  started the run. Null for a scheduled run, a skipped one, and a run
  started from code with no user. Not a foreign key, as
  `audit_log.user_id` isn't: the run outlives the account.
- **`job_runs.params`** (text holding a JSON object, nullable): the
  checked parameters, `model_dump(mode="json")`. A scheduled run records
  its defaults (what it ran with); a job that takes none, and a skipped
  run, record null. An ok, failed, timed-out and stopped run all carry
  both.
- **`start_job(engine, job, *, params=None, user_id=None)`**: app code
  that starts a run for someone passes their id. `POST /jobs/{name}/run`
  passes the signed-in user's.
- **`JobRunOut`** gains `user_id` and `params` (`userId`, `params` on the
  wire; both required, nullable): an id, not a name, since the jobs read
  no other table; an app that wants a name has its own users.
- **The migration**, the reference
  `foundation_backend/migrations/0020_job_run_starter.py` (the template's
  `0023_job_run_starter.py`): adds both columns, each with its
  `COMMENT ON COLUMN`. It is one an app copies into its own chain,
  renumbered, never runs from the package. The model reads the columns,
  so it runs before the new version serves.
- **The contract** (the template's `openapi.yaml`): `JobRun.userId`
  (`["integer", "null"]`) and `JobRun.params` (`["object", "null"]`), both
  required. Each app owns its copy (`check-contract` doesn't cover the
  jobs paths). A test that compares a whole `lastRun` gains
  `"userId": null, "params": null` for a scheduled run of a job with no
  parameters.
- **Docs:** the template's `docs/deploy.md` "A job run only by hand";
  `docs/consuming.md` "A job's run keeps who started it (6.16)" has the
  upgrade steps.
- **Tests:** the package's `test_jobs.py` (a run started through the
  route keeps the signed-in user's id and its checked params, its
  defaults with no body, and GET shows both; a scheduled run keeps no
  user and its defaults; a job with no params keeps null params and its
  starter; a skipped tick keeps neither; a failed and a stopped run keep
  both).

## 6.15.1 — The editor's keyboard row on iOS 27

`ui-foundation-backend` and the npm package 6.15.1. Nothing to change in
an app: bump the version.

- **The rich-text editor's row pinned to a phone's keyboard sits on it
  again on iOS 27.** Safari on iOS 27 measures client coordinates (a
  box's `getBoundingClientRect`, a caret's) from the visible area, not
  from the corner `position: fixed` and `visualViewport.offsetTop` are
  measured from. The row's marker for a transformed ancestor reported
  itself the page's scroll above the screen, and the row moved that far
  down: behind the keyboard from the Home Screen, off the screen in
  Safari (an iPhone 16 on 27.2.1). It now measures that marker from the
  window's own corner (`layout-corner.ts`, a fixed marker on `<body>`),
  which is 0, 0 everywhere else.
- **The slash menu** works out what's visible above the keyboard in the
  same client coordinates as the caret, so on iOS 27 it no longer reaches
  under the row.
- **Tests:** `e2e/rich-text-phone.spec.ts` gives the page iOS 27's
  numbers (the visible area scrolled 300px, client rects measured from
  it, no keyboard height to read) and checks the row's bottom is the
  visible area's and the slash menu ends above it. Without the fix the
  row's bottom was 300px below the screen's.
- Not yet checked on the phone itself, and on iOS 27 the Aa panel is
  280px rather than the keyboard's own height (`docs/DEFERRED.md`).

## 6.15.0 — Spoken cues as clips

npm package and `ui-foundation-backend` 6.15.0. Additive: an app that
doesn't load lines speaks exactly as before. An app with timed screens
takes it to stop the voice fighting the chimes on iOS (every spoken line
interrupted the audio, and a resume cut the line off).

- **`say(text, { at })` plays a loaded line's clip through the cue
  context, booked like a chime**: `cancelCues()`, `cuesInSync()` and a
  recovery's take-back cover lines, so a screen books its lines with its
  chimes in the same rebook, and a line plays on time in a background tab
  or with the phone locked. A line booked to start while another sounds
  cuts that one off. A line with no clip falls back to `speechSynthesis`
  as before; a future `at` holds it until then (dropped if the page is
  hidden), and `cancelCues()` and `hush()` take it back.
- **`loadLines(clips)`** holds and decodes the clips (made the context, if
  none, so they decode before Start), **`hasLine(text)`** says whether one
  is there, and **`hush()`** now stops every line sounding or booked and
  leaves chimes. `unlockAudio()` speaks its silent primer only while a
  line may still be spoken.
- **`useVoiceLines(texts)`** renders a screen's lines on the backend
  (`POST /voice/lines`, batches of 25, in order), fetches each clip
  (`GET /voice/lines/{id}`) and loads it. Nothing waits; a failure is
  silent (the lines fall back). Also `loadVoiceLines`, `voiceLineList`.
- **The contract's `/voice/*`** (x-optional): an app that takes it copies
  the two paths and `VoiceLinesRequest`, `VoiceLine` and `VoiceLines`
  into its `openapi.yaml` and runs `gen:api`. Mocks: `voiceHandlers` (each
  clip a 100 ms tone carrying its line as the WAV's comment, so a spec can
  tell which line played), with `mockVoiceLineId`, `mockVoiceClip`,
  `mockVoiceClipText`, `getMockVoiceLines`, `resetMockVoice`.
- **Backend: `ui-foundation-backend[voice]`** renders a line with Kokoro
  (`kokoro-onnx`, the 8-bit model; voice `af_heart` by default) to a mono
  16-bit WAV, levelled and trimmed to its first sound, cached in
  `VOICE_DIR` (default `$FILES_DIR/voice`) under the SHA-256 of
  engine, voice, speed and text. `foundation_backend.routers.voice`, off
  unless `VOICE_ENABLED`; `voice.config_problem()` for main.py's start-up
  check; `python -m foundation_backend.scripts.fetch_voice_model <dir>`
  fetches the model against pinned hashes. The extra brings
  `onnxruntime`, `numpy`, `phonemizer` and `espeakng-loader` (espeak-ng and
  phonemizer are GPL-3). The template's docs/deploy.md "Spoken cues".
- **timed-screens.md "Sound"** says how a screen lists and books its
  lines, and the Playwright recipe for a clip and a fallback.

To take it with spoken cues: add the contract paths, mount
`voice.router`, add the start-up check, install `[voice]`, fetch the model
in the image with `VOICE_MODEL_DIR` and `VOICE_ENABLED=true`, then call
`useVoiceLines` on each timed screen and pass `at` to its `say()` calls.

## 6.14.0 — Slider thumb props, two-line tabs, spoken bar names, long texts checked

npm package and `ui-foundation-backend` 6.14.0. All additive: nothing to
change in an app but the version, and each new option is opt-in.

- **`ui/slider` passes `thumbProps` to each thumb's input**:
  `aria-valuetext`, `getAriaLabel`, `getAriaValueText` and `inputRef`
  (Base UI reads them on the Thumb, not the Root, so they couldn't be
  given before). A page slider says "Page 12 of 21". **A plain-number
  `value` or `defaultValue` is one thumb**: it was a range from `min` to
  `max`, so an app passed `[value]`; an array still gives one thumb per
  value, and neither still gives a range. `SliderProps` and
  `SliderThumbProps` are exported types.
- **`Tabs` grows with a two-line trigger** (a name over a count: a
  `<span className="flex flex-col">` in the `TabsTrigger`): `TabsList` is
  at least `h-8` (was a fixed `h-8`) and every trigger stretches to the
  tallest, so the open tab's frame holds the second line, in both looks.
  A one-line bar is unchanged. An app's `h-auto` stopgap on the list and
  its triggers can go. design-language.md "The theme colour as text".
- **`BottomBarItem` takes `spokenLabel`** (a page or a section): the
  name a screen reader hears in place of a label shortened for the bar
  ("Planned Purchases" for "To Buy"), any count still read after it
  ("Planned Purchases, 3 new"). The bar still draws `label`.
  design-language.md "Navigation".
- **`register_entities` / `check_entities` take `long_text_min_length`**
  (backend, opt-in, e.g. `5000`): the backend refuses to start on a long
  text left out of `text_edits` (a top-level plain string field of
  `update_schema`, no enum, format or pattern, allowed that many
  characters or more or with no `max_length`, not `script_only`), and on
  a `text_edits` field shorter than that, naming the entity and field. An
  app with its own guard test for this can set the option and drop it.
  add-an-entity.md "`text_edits`".
- **Tests:** `e2e/fixtures-visual.spec.ts` (one thumb for a number, the
  thumb's input named and its value text following a key; two-line tabs
  inside their bar in both looks, a one-line bar still 32px; the Slider
  and Tabs stories, now with a page slider and two-line tabs, are axe'd
  in both themes and every palette), `e2e/app-shell-phone-counts.spec.ts`
  (the new BottomBarSpoken story: spoken names with a count after, axe in
  both themes), `tests/test_mcp_tools.py` (off by default, a long text
  refused, covered passes, a higher threshold, script_only left alone).

## 6.13.2 — A wide code block from the keyboard; the code language picker on a phone

npm package and `ui-foundation-backend` 6.13.2. Nothing to change in an
app: bump the version.

- **A code block whose line is wider than the text can be scrolled from
  the keyboard.** In `<Markdown>` and a read-only `RichTextEditor`, only
  while a line overflows, the block is a tab stop and a region named for
  its language and first line ("Bash code, scrolls sideways: curl …"),
  which the arrow keys scroll, as a wide table's box already was. A block
  that fits is no stop. Edited, the caret scrolls it as before; its `pre`
  now says it's part of the text, so axe's scrollable-region-focusable no
  longer flags a long line in an editable note.
- **The code language picker on a touch screen**: its items are a finger
  tall (44px, as the slash menu's are; they were 28px), and its list
  scrolls in the room above or below the block. The picker itself
  already took a 40px tap. cell-patterns.md pattern 18.
- **Tests:** `e2e/rich-text-code.spec.ts` (now on the phone project too):
  Tab reaches the wide block past the ones that fit and the arrow keys
  scroll it, the read-only editor's the same, the edited one no stop, a
  block made to fit loses its stop, axe on the story with the wide block;
  on a phone, ```` ```python ```` typed, the picker tapped, YAML tapped
  and saved, the list on screen above the keyboard's row.
  `tests/prose-table-scroll.test.ts` (the code block's name, the shared
  watcher). The Code stories have a line that overflows.

## 6.13.1 — A row's actions say which row

npm package and `ui-foundation-backend` 6.13.1. Nothing to change in an
app: bump the version.

- **DataTable's row actions are named with their row**, so a screen
  reader's list of buttons tells the rows apart: the ⋯ is "Actions for
  Basil" (its tooltip still "Actions", as Board's ⋯ already was), a lone
  action "Delete Basil" (as DeleteAction names it), unless its label
  already holds the name. On a phone's row list too.
- **The row's name** is the title column's value (the first column's)
  when it's text or a number. **`rowName`** (on DataTable and
  RelatedTable) gives it when that isn't the name the row shows: a
  computed title, a cell drawn from several fields. A table whose first
  column has no plain value and no `rowName` keeps "Actions".
- A spec that finds the ⋯ by "Actions" still does (a name's substring);
  one that finds a row's cell by its name may now match the actions cell
  too ("Actions for Basil"): give it `exact: true`. cell-patterns.md
  "Row actions".
- **Tests:** `tests/data-table-tools.test.tsx` (named from the title
  column, a lone action with its row, a label that holds the name left
  as it is, `rowName`), `e2e/data-table-tools.spec.ts` and
  `e2e/print-notes.spec.ts` find each row's ⋯ by its full name.

## 6.13.0 — Jobs run by hand, with parameters, progress and a log

npm package and `ui-foundation-backend` 6.13.0. `foundation_backend.jobs`
runs a job that has no schedule, takes checked parameters, says how far
it has got and keeps a log with its run: what a page needs to start a
long job ("import everything", "rebuild the index") and show it going.
**One migration**, every app with `job_runs`; the npm package's code is
unchanged.

- **A job run only by hand:** `register_job(name, every=None, run=...)`.
  `start_jobs` never schedules it, so `JOBS_ENABLED` doesn't run it on
  its own; `run_at_start` with it is a `ValueError`. `Job.everySeconds`
  is null for one.
- **Parameters:** `register_job(..., params=<pydantic model>)`.
  `POST /jobs/{name}/run` takes an optional body `{"params": {...}}`,
  checked before anything starts: a 422 in the validation envelope (each
  error under `body.params`) when it doesn't fit, or when the job takes
  none; no body, or no `params`, is the model's defaults. Inside the run
  `jobs.params()` is the checked model. `start_job(engine, job,
  params=...)` and `check_params(job, given)` take them too. A scheduled
  job's model must have a default for every field (a `ValueError` at
  `register_job`).
- **Progress:** `jobs.report(done, total=None, note=None)` inside a run,
  kept in this process's memory while it goes. `Job.progress` is
  `{done, total, note}` while it runs here, null otherwise.
- **A log:** `jobs.log(line)` inside a run, written with the run to the
  new `job_runs.log` and answered as `JobRun.log`, a list of lines
  (empty for none). At most 2,000 lines (`MAX_LOG_LINES`), and one more
  saying how many were dropped. `params()`, `report()` and `log()` are
  no-ops outside a run, so code a job shares with a script can call them.
- **One job's state:** `GET /jobs/{name}` (`getJob`), one `Job`, 404 for
  no such job: what a page polls.
- **A run stopped by a shutdown** (`stop_jobs` cancelling it) now writes a
  `failed` row, error "Stopped when the app shut down." (`jobs.STOPPED`),
  with its log so far: shielded, and given 5 seconds. Before, it left no
  row, and a deploy mid-run left an older run showing as the last.
- **The migration**, the reference
  `foundation_backend/migrations/0019_job_run_log.py` (the template's
  `0022`): adds `job_runs.log` (text, nullable) with its `COMMENT ON`.
  The model reads the column, so it runs before the new version serves.
- **The contract** (the template's `openapi.yaml`): `GET /jobs/{name}`;
  `runJob`'s optional body (`RunJob`) and its 422; `Job.everySeconds`
  nullable and `Job.progress` (`JobProgress`); `JobRun.log`. A test that
  compares a whole `GET /jobs` answer gains `"progress": null` and
  `"log": []`.
- **Docs:** the template's `docs/deploy.md` "A job run only by hand", with
  its example; `docs/consuming.md` "Jobs run by hand, with progress and a
  log (6.13)" has the upgrade steps.
- **Tests:** the package's `test_jobs.py` (a by-hand job isn't scheduled
  and can't run at start; params checked in `start_job` and over HTTP:
  good, defaults, bad, missing, none expected; `report` and `log` seen in
  `GET /jobs/{name}` while running and the log kept after; no-ops outside
  a run; the cap and its line; the row a cancelled run leaves).

## 6.12.2 — A code block typed with any language word

`ui-foundation-backend` and the npm package 6.12.2. Nothing to change in
an app: bump the version.

- **```` ```Python ````, ```` ```C# ```` and ```` ```c++ ```` start a code
  block as they're typed.** The rule that turns a typed fence into a code
  block was Milkdown's, which took lower-case letters only, so a fence
  with a capital or a symbol stayed as typed text (the picker could still
  set those languages). The editor has its own rule now: any word without
  a space or a backtick, then a space or Enter. The fence keeps the word
  as typed, and its colours don't mind the case.

## 6.12.1 — The facts rail and Details no longer swap back and forth near the line

npm package and `ui-foundation-backend` 6.12.1. Nothing to change in an
app: bump the version. An app that worked around this with
`html { overflow-y: scroll }` can keep it or drop it.

`EntityView`'s facts rail goes beside the tabs where the view has its
room (960px at Regular) and folds into Details where it hasn't, decided
at that one width (#498). When the rail page is taller than the window
and Details isn't, the rail brings the page's scrollbar, which takes
15px of the room; within a scrollbar's width over the line that put the
room back under it, Details came back, the scrollbar went, and the rail
came back: about 60 swaps a second, until the window was resized.

- **The switch has a margin.** The first measure is at the line, as
  before. After it, Details goes back to the rail only at the line plus
  a margin (a classic scrollbar's width, measured, and never under
  20px), and the rail folds only under the line. A scrollbar coming or
  going can no longer undo the choice. The other way round (Details the
  taller) was never a loop: Details' scrollbar only narrows the room,
  which keeps Details.
- **Tests:** `e2e/facts-rail-scrollbar.spec.ts`, with real scrollbars
  (headless Chromium hides them unless told not to), both ways round on
  the Facts rail story, at every 3px from 6px under the line to 27px over
  it: the rail neither comes nor goes for a second. Before the fix, 0px
  to 12px over the line swapped 60 times a second.

## 6.12.0 — A burst of chat registrations can't hold the cap

`ui-foundation-backend` and the npm package 6.12.0. Nothing to change in
an app: bump the version. Only an app with `MCP_ENABLED` is affected.

`POST /oauth/register` needs no sign-in, and at most `MCP_MAX_CLIENTS`
(50) chats can be registered. A chat no one approved was dropped only a
day after registering, so three addresses at the 20-an-hour limit could
fill the cap and keep a real chat from being added for a day (#491).

- **At the cap, unapproved registrations go after 15 minutes**
  (`UNUSED_CLIENT_AT_CAP_MINUTES` in `routers/oauth.py`) instead of a
  day. A real chat sends its person to approve within moments of
  registering, so it isn't dropped while they do; an approved chat never
  is. Below the cap a day still applies.
- The template's `docs/deploy.md` "AI chats (MCP)" limits say so.
- **Tests:** `template/backend/tests/test_mcp.py` (a burst from three
  addresses fills the cap of 50, and half an hour later a real chat
  registers; at the cap, approved chats and ones inside the 15 minutes
  are kept and the request is refused).

## 6.11.1 — A view picked from More Views closes the menu

npm package and `ui-foundation-backend` 6.11.1. Nothing to change in an
app: bump the version.

- **Picking a view from DataTable's More Views menu closes it.** The
  view turned on and the button read it, but the menu stayed open, and
  its overlay took every click on the page until Escape or a click
  outside it (the menu's radio items keep it open unless told not to).
  Found building Game List's short row of view pills on 6.10.0.
- **Tests:** `e2e/data-table-more-views.spec.ts` "a view chosen from the
  menu" checks the menu is gone after a pick and a pill takes a click
  straight after, at 1280 and 390.

## 6.11.0 — One audit log, for an app's own writes too

npm package and `ui-foundation-backend` 6.11.0 (#490). AI chats' log,
`mcp_audit_log`, becomes `audit_log`, the log of every write: an app's
own routes write to it too, in the write's own transaction. **One
migration**, every app with the table; the npm package's code is
unchanged. Logging the app's own writes is then the app's choice.

- **`foundation_backend.audit`**: `Audit`, which a write route asks for
  with `audit: Audit = Depends(get_audit)`. `created`, `updated`,
  `deleted` and `restored` each only add a row to the route's session:
  the route's commit saves it with the write, and a rollback drops both.
  `updated` keeps only the top-level keys that changed, never `updatedAt`
  (`ignore=` names more), and adds no row when nothing did. A record is a
  response model or a mapping in API names (a mapping may hold only the
  keys that matter: how a route logs a change it made to another record).
  `snapshot(out, record)` is a record as the API shows it.
- **A null `client_id` means the write was made in the app**, by the
  person signed in; a chat's rows carry its id. No other column says
  where a write came from.
- **A chat's write is still one row per record.** The MCP tools call the
  same route function, now inside `audit.chat_write`: the route's row for
  the record the tool acts on is dropped (the tool's own row is the whole
  change, across every function it called), and every other row the route
  adds (a record a removal moved) is kept, with the chat's id. The tool's
  row is written right after the route's commit, as before.
- **`read_history(session, entity, record_id, limit=, before_id=)`**: a
  record's rows, newest first, as `Change` (the person's name, null once
  the account is removed; the chat's name; `before` and `after` parsed). A
  function, not a route: who may read a record's history is the app's
  rule. The package's part of `openapi.yaml` is unchanged.
- **`foundation_backend.testing.audit.unlogged_write_routes(app)`**: every
  POST, PUT, PATCH and DELETE route of the app's own (the package's left
  out) that doesn't ask for `get_audit`, as `"PATCH /api/widgets/{widget_id}"`.
  An app's test asserts it equals the routes it leaves out on purpose, so
  a new write route fails until it logs or is named.
- **The model** is `AuditEntry` (`audit_log`), `client_id` nullable, with
  an index on `(entity, record_id, id)` for one record's history.
  `McpAuditEntry` is the same class, so no import breaks.
- **The migration**, the reference `foundation_backend/migrations/0018_audit_log.py`
  (the template's `0021`): renames the table, its indexes, and on Postgres
  its primary key and id sequence; makes `client_id` nullable; adds the
  index; restates every `COMMENT ON` for both sources. Every row is kept.
  Its downgrade keeps the app's rows too, with `''` for `client_id`.
- **The template is the reference:** the four widget writes log
  (`app/routers/widgets.py`), `app/mcp_entities.py` passes
  `Audit(session, user)`, `app/models.py` re-exports `AuditEntry`, and
  `docs/deploy.md` "The log" has the queries (one record's history; chats
  only). `docs/foundation/add-an-entity.md` "Log the entity's writes" is
  the pattern; `docs/consuming.md` "Logging an app's own writes (6.11)" the
  steps.
- **Tests:** the package's `test_audit.py` (each kind of write is one
  row with a null `client_id`, saved by the write's commit; a rollback
  leaves none; an update of nothing adds none; `ignore`; a mapping record;
  inside a chat's write the target's row dropped and the rest carry the
  chat; a chat's create, update, delete and restore through the tools one
  row each, a side effect's row kept with the chat's id; a route logging
  as the signed-in person; `read_history`'s order, names and paging;
  `unlogged_write_routes`). The template's `backend/tests/test_write_log.py`
  (each widget route's row, its `after` equal to the response; a refused
  update and a no-op none; a chat's update one row with its id; the
  unlogged routes are `POST /api/files`), and
  `scripts/check-backend-postgres.sh` (a chat's row written before the
  rename survives it, the downgrade keeps a null `client_id` row, and the
  live run's app writes are rows with no chat).

To take it:

1. Update both packages.
2. **The migration (every app with the table):** copy the backend
   package's reference `foundation_backend/migrations/0018_audit_log.py`
   into the app's own chain and renumber it (the template's is `0021`),
   then `alembic upgrade head`. **Run it before the new version serves**:
   the model reads `audit_log`, so a chat's write fails on a database that
   still has the old name.
3. **Names:** tests, scripts and docs that name `mcp_audit_log` name
   `audit_log` (a table comment of the app's own that names it too).
   `McpAuditEntry` keeps working; `AuditEntry` is its new name.
4. **To log the app's own writes** (optional): `get_audit` in each write
   route and the `audit` call before its commit, `Audit(session, user)`
   where `mcp_entities.py` calls a route's function, the
   `unlogged_write_routes` test, and `client_id IS NOT NULL` on any query
   of the app's own that means chats only (Homebase's briefing selects
   the log by user and time). `docs/consuming.md` "Logging an app's own
   writes (6.11)".

## 6.10.0 — A More Views menu past a set number of view pills

npm package and `ui-foundation-backend` 6.10.0. Nothing to change in an
app: bump the version. An app opts in per table.

A list with many saved views wrapped its pills onto two rows on a laptop
and ran to a long sideways scroll on a phone, and the only way to keep a
view off the row was to leave it out of `views` (#493).

- **`viewsShown` on `DataTable`**: how many views are pills. The views
  after them go in a **More Views** button with a chevron at the row's
  end, in the views' order, each with its count by the pills' rules
  (none at 0, "99+" past 99; read as "Low Light, 1"). Picking one turns
  it on like a pill. While a view in the menu is on, the button reads
  its label and count and is pressed like a pill, and the menu ticks it.
  On a phone the button is the last item of the scrolling line. No button
  shows when nothing is left over; without `viewsShown` every view is a
  pill, as before.
- **`inMenu: true` on a view** (`DataTableView`, and useTableUrlState's
  views): it is always in the menu, never a pill, whatever `viewsShown`
  is.
- `docs/foundation/cell-patterns.md` pattern 25 says the same, with six
  pills or fewer as the guide.
- **Tests:** `e2e/data-table-more-views.spec.ts` (the first pills and the
  rest in the menu with counts, at 1280 and 390; picking one from the
  menu presses the button and no pill; a pill takes it back; no button
  without a leftover; axe on the row and the open menu, pressed, in both
  themes) on the harness's new MoreViews list, which the fixtures' axe
  suite also checks in every palette; `tests/split-views.test.ts` (which
  views are pills and which go in the menu).
## 6.9.0 — Snippets in the slash menu, coloured code, and lists, toggles and table copies that behave

npm package and `ui-foundation-backend` 6.9.0. Nothing to change in an
app: bump the version. Give `RichTextEditor` the app's `snippets` to
offer them. What's saved is unchanged.

The editor, from a daily notes app's (Quick Jot) feedback:

- **Snippets in the slash menu.** `RichTextEditor` takes `snippets`
  (`RichTextSnippet`: `{ id, name, markdown }`, exported): the menu ends
  with Snippets, which lists them, as does "/snippets" (words after it
  narrow them); "/" and part of a snippet's name finds it among the
  blocks. The one picked goes in where the "/" was as rich text: on a
  line of its own its blocks replace the line, beside words it goes in
  as a paste would. One undo step of its own gives back what was typed.
  Never in a table cell (a cell holds one line). No `snippets`, or an
  empty list: no Snippets item.
- **`>` and a space at the start of a heading make it a toggle heading**,
  Notion's way, for a heading already there (it went into a quote).
  `>## ` still makes a new one.
- **Deleting a list item no longer splits its list.** Backspace on an
  emptied item between two others takes the item out, the caret at the
  end of the one above (it was lifted out as an empty line between two
  lists). An empty first or last item is still lifted out, which splits
  nothing and is how a list is left.
- **Words copied out of a table are plain text.** A copy holds the blocks
  around what was chosen, so words chosen in one cell were written as a
  one-cell Markdown table (`| words |` over `| --- |`). Copied cells are
  now their words: a row per line, its cells apart by tabs, as a
  spreadsheet copies them.
- **A code block is coloured by its language**, in `RichTextEditor` as
  it's typed and in `<Markdown>`, alike: keywords, strings, comments,
  numbers, functions, types and attributes. The language is the fence's
  (```` ```python ````), typed (aliases too: `py`, `ts`, `sh`, `yml`) or
  picked. A block with none, or one not in highlight.js's common set,
  stays plain and keeps its word; nothing is guessed.
- **A language picker at a code block's top right** in the editor
  ("Code Language": Plain text, then the languages by name), writing the
  fence's language as one undo step and giving focus back to the caret.
  Out of the tab order (Tab indents in code); Shift+F10 or the menu key
  in the block opens it. Read-only, and in `<Markdown>`, the language's
  name instead. Neither is printed.
- **Seven syntax colour tokens** (`--syntax-keyword`, `--syntax-string`,
  `--syntax-comment`, `--syntax-number`, `--syntax-function`,
  `--syntax-type`, `--syntax-attribute`; `text-syntax-*`), on `--muted`
  in light, dark, every dark palette and Palm LCD, and printed light
  (design-language.md "Written text (notes)").
- **A new dependency, `lowlight`** (highlight.js's grammars as a syntax
  tree), added at the developer's request. Its grammars are a chunk of
  their own (about 52 KB gzipped in the template's build), loaded the
  first time a block with a language is on screen: text with no code, or
  only plain code, never loads it. The editor's chunk grew by 1.7 KB
  gzipped (145.0 to 146.7) and the template's main chunk by 2.0 KB (465.1
  to 467.1).
- A read-only editor's code block keeps `--foreground` text, as
  `<Markdown>`'s does (read-only text's muted colour measured 4.34:1 on
  `--muted`).
- **Tests:** `tests/rich-text-table-copy.test.ts` (the copied text of
  rows, cells and words in one cell); `e2e/rich-text-editor.spec.ts`
  "typing" (an emptied middle item, a middle item selected and deleted,
  an empty last item, `>` at a heading's start, the snippets: the item,
  "/snippets", by name, beside words, undo, none in a cell) and "editing
  features" (words copied from a cell); `tests/code-languages.test.ts` (the list against lowlight's,
  aliases), `tests/code-highlight.test.ts` (the runs, innermost scope
  wins), `tests/rich-text-code-block.test.ts` (decorations, only touched
  blocks recoloured, grammars asked for only when needed, one undo step),
  `e2e/rich-text-code.spec.ts` (typed `python` colours, the picker and
  Shift+F10, undo, an unknown language stays plain, `<Markdown>` and
  read-only colour the same, not printed, no grammars for plain code);
  the Code stories (`app-markdown--code`, `app-richtexteditor--code`) in
  `e2e/fixtures-visual.spec.ts`'s axe and token checks, in both themes
  and every palette.

## 6.8.0 — A link in editable notes opens with Ctrl/Cmd+click, or Open Link

npm package and `ui-foundation-backend` 6.8.0. Nothing to change in an
app: bump the version. What's saved is unchanged.

In an editable `RichTextEditor` (the Quick Jot app's always-editable
note, `inline` or boxed, a form's field), a plain click on a link opened
it, but Ctrl/Cmd+click, the way editors' links are usually opened, did
nothing, and the link box had no way to follow a link.

- **Ctrl+click (Cmd+click on a Mac) opens a link in a new tab**
  (`noopener,noreferrer`), the caret and the text left as they were.
  The cause: the editor's own handling of a Ctrl/Cmd+press selects the
  block clicked, so the click arrived with a selection and was never
  followed. That press is now kept from the editor when it's on a link.
- **A plain click (or a tap) still opens a link in a new tab**, as
  before, read-only or not; a page link (`pageLink`) still opens its
  page in this tab.
- **The link box (Ctrl/Cmd+K, the toolbar's Link) has Open Link** on an
  existing link: the address in the box, in a new tab, the box left as it
  was. The way to open one from the keyboard, or one just edited. It
  opens only what Apply would save (web and email addresses);
  `javascript:` is refused with the box's message.
- `docs/foundation/cell-patterns.md` pattern 18 says the same.
- **Milkdown is held at 7.23.x** (`@milkdown/kit` `~7.23.0`, was
  `^7.23.0`). 7.24.0 came out during this release, and a fresh install
  took it: with it, an edit the editor used to refuse to save (a `1)`
  list right before a `10.` one) went through, and the template's
  "refused" spec failed. Upgrading is its own change (`docs/DEFERRED.md`).
- **Tests:** `e2e/rich-text-editor.spec.ts` (Ctrl/Cmd+click opens it,
  noopener, the caret kept; a plain click still opens it; Shift+click
  and a drag, with or without Ctrl/Cmd, open nothing; Open Link, and
  `javascript:` refused; no Open Link on a new link),
  `e2e/rich-text-inline.spec.ts` (a typed address in an inline note,
  clicked and Ctrl/Cmd+clicked), `tests/rich-text-links.test.ts` (the
  key per platform, only a web or email address opened).

## 6.7.0 — A full-width table's title can take the spare width

npm package and `ui-foundation-backend` 6.7.0. Nothing to change in an
app: bump the version. An app opts in per table.

- **`meta.fill` on a column**, with `width="full"`: the column takes the
  table's spare width and the others only what they need. Its text is one
  line cut at the column's edge, the whole of it in a tooltip (as
  `clip`'s), and the column is never under 12rem. For a list whose name
  is its one long value (the Quick Jot app's notes): before, a full-width
  table spread two short date columns across the page while the name was
  still cut at 24rem. Nothing changes with `width="content"` or without
  the meta. `docs/foundation/cell-patterns.md` pattern 16.
- **Tests:** `e2e/data-table.spec.ts` "meta.fill in a full-width table"
  (the title column over 60% of the table, the short ones under 120 px,
  cut with its tooltip at 1024 px and whole at 1920) and "meta.fill on a
  phone" (12rem, nothing past the page); the `TitleColumnFill` story in
  `fixtures-visual` (axe and tokens in both themes).

## 6.6.1 — A long note written in this sitting saves as quickly as one opened

npm package and `ui-foundation-backend` 6.6.1. Nothing to change in an
app: bump the version. What's saved is unchanged, byte for byte.

6.6.0 made the pause after typing about 10 ms on a long note opened from
its saved text. On a note written since the editor opened (the Quick Jot
app's 157,000 characters pasted into a new note) each pause was still one
long task of 0.2 to 0.4 s, and stayed so:

- **The merge placed each block the editor wrote with a search over all
  the others**, thousands of them when the whole note is new: now one pass
  each way finds the nearest kept block on either side. Working out which
  original blocks the editor shows (once per open) built every block's
  index for each gap between matches; now only the gap's.
- **The run serializer was never checked**, so the note was serialized
  whole each pause: a note that opens empty has one run, so the check
  after opening was skipped, and a pause checked only once every run was
  known. Now a pause checks once all but a few are, and the runs are
  warmed again at idle after a pause that finds them unchecked.
- The merge still works from the text the editor opened with, not from
  each save: with these, a long sitting costs no more than a fresh open,
  and its result is the same as before.
- **Tests:** `e2e/rich-text-perf.spec.ts` "typed at length in one editor"
  (the `LongNotePasted` story: 157,000 characters pasted, then three
  pauses with no long task, and the save the note as typed; 6.6.0's code
  fails it with 374 to 426 ms pauses, and with only the placement
  reverted, 88 ms ones). Both long-note budgets now count the long tasks
  of the pause itself, after the last key (the keys have their own budget,
  throttled). `tests/rich-text-serialize.test.ts` (the cuts, the check,
  a pasted note checked by a pause, never used when it differs) and
  `tests/markdown-merge-budget.test.ts` on the note written in this sitting.

## 6.6.0 — A long note's autosave no longer pauses typing, and its save status where the app wants it

npm package and `ui-foundation-backend` 6.6.0. Nothing to change in an
app: bump the version. What's saved is unchanged, byte for byte. Built
for Quick Jot.

- **`saveStatusPlace` on `EditableValue`, with `useSaveStatusPlace()` and
  `<SaveStatus>`** (types `SaveStatusPlace`, `SaveStatusProps`,
  `SaveStatusState`): an autosaving field's routine "Saving…" and "Saved"
  show where the app renders `<SaveStatus place={place} />` (a note's
  top line) instead of in a pill pinned under a long note on every
  pause. The same live region (`role="status"`, "Save Status"): the
  spinner and "Saving…", then "✓ Saved", gone after `SAVED_FOR_MS`. A
  refusal, a failed save (and its toast) and a conflict's Keep Mine and
  Show Saved still show under the field, pinned in view, as before.
  Without a place nothing changes. cell-patterns.md 18; the
  EditInPlaceScope PlacedStatus story; `e2e/edit-in-place-scope.spec.ts`
  "the save status on the note's top line" (the routine states only on
  the top line, nothing under the field or pinned, the fade; a refusal
  and a conflict still pinned under it; the Note story, with no place,
  as a control); `tests/save-status.test.tsx`.

- **The pause after typing costs what the edit changed, not what the
  note holds.** On a note of about 157,000 characters (3,600 blocks, the
  size the Quick Jot app measures) the save was one long task of about
  0.5 s, 0.2 s after the last key, so a key typed then waited for it. It
  is now about 10 ms, with no long task:
  - The editor serializes the document by its runs of blocks and keeps
    each run's Markdown until one of its blocks changes
    (`rich-text-serialize.ts`). Runs are cut only between two paragraphs
    or headings, where the Markdown on either side can't depend on the
    other, and each editor checks the joined runs against a whole
    serialization once, in idle time after it opens, before using them.
  - `mergeMarkdown` parses only the stretch of text an edit changed, the
    blocks on either side parsed again as a check; a text with a link
    definition, or a stretch whose neighbours read differently, is parsed
    whole. It matches blocks with the shared ones at either end paired
    at once and a table only for the changed middle, the same pairs the
    whole table gives.
- **Tests:** the new `LongNoteSections` story and a long-note budget in
  `e2e/rich-text-perf.spec.ts` (nothing in the pause over 50 ms, and the
  save is the note as typed; its control adds 120 ms of work in the
  pause and fails; main's code before this fails it with a 456 ms task),
  `tests/markdown-merge.test.ts` "match" (the trimmed table against the
  whole one on 3,500 random lists) and "stretches" (a stretch against a
  whole parse on random edits that open fences, underline headings, add
  list marks, quotes, table pipes, comments and blank lines), and
  `tests/markdown-merge-budget.test.ts` on the 157,000-character note.

## 6.5.0 — Printing from a menu item

npm package and `ui-foundation-backend` 6.5.0. Nothing to change in an
app: bump the version. Built for Quick Jot, which prints a note from its
tab's right-click menu and from All Notes' row ⋯, not only from a button.

- **`usePrintNotes()`** (with `PrintNotesInput`; `PrintNotesContent` is
  the `{ title, subtitle, sections }` both take): `print(notes)` from a
  menu item's select handler (a `ContextMenuItem`, a DataTable
  `rowActions` item's `onSelect`), and `copy`, the printed copy while
  printing, which the page renders once. Given a function, `print` calls
  it after held typing is reported, so it reads the text as typed. A menu
  closing as it prints is left off paper, and its focus goes back to its
  trigger. design-language.md "From a menu item: `usePrintNotes`",
  add-an-entity.md.
- **One copy at a time, across the app:** printing from one place takes
  down a copy another still holds (a phone's, kept until the next touch,
  or a browser's that never said its dialog closed), so paper never shows
  two.
- **`PrintNotes` is that hook behind a button**, unchanged to use: the
  same paper, phone handling and folds. EntityView's Print Notes is
  unchanged.
- **Tests:** unit (`tests/print-notes.test.tsx`: the export, no copy until
  printing, one shape for both), e2e (`print-notes.spec.ts` "from a
  menu": a row's ⋯ prints that note alone, the menu on its way out left
  off paper and focus back on its trigger; the note's own menu prints the
  text as typed; the phone's early `afterprint`; one copy at a time), and
  the new PrintNotes From A Menu story in the axe runs.

## 6.4.0 — Fewer editor buttons, and printing a page of the app's own

npm package and `ui-foundation-backend` 6.4.0. Nothing to change in an
app: bump the version. Built for Quick Jot, whose note is an always-editable
editor in a bare shell: it drops the editor's Image and Full Screen
buttons, and prints a note under its name.

- **`RichTextEditor`'s `imageButton` and `fullScreenButton`** (both default
  `true`): `false` leaves that button off every toolbar, the fixed one, the
  "Editor Tools" strip (`toolbar="floating"`), and a phone's row and Aa
  panel. With `imageButton={false}`, `upload` still takes a pasted or
  dropped picture and the slash menu's "/image". The strip is drawn only
  while it has a button: on a narrow screen Outdent and Indent keep it
  (the one way there to move a list item in or out); on a wider one, with
  neither Image nor Full Screen, it isn't drawn and Alt+F10 leaves the
  caret in the text. cell-patterns.md 18, add-an-entity.md "Notes".
- **A fix on the way:** Full Screen alone on the strip (an editor with no
  `upload`) no longer has a divider before it.
- **`PrintNotes`** (with `PrintNotesProps`, `PrintNotesSection`), exported:
  EntityView's Print Notes, for a page that isn't an EntityView. A Print
  button (`label`, default "Print Notes"; `look="words"`) that prints
  `title`, `subtitle` and `sections` alone, light on paper under any
  palette, folds open, with the same phone handling (the early
  `afterprint` ignored, the copy kept until the next touch). A section's
  `title` is now optional: one without prints its content straight under
  the name (a note's text). The press reports any typing an editor still
  holds first (`flushPendingEdits`), so the last words are printed.
  EntityView's own button is the same component, unchanged.
  design-language.md "Printing a page of the app's own".
- **Tests:** unit (`tests/rich-text-toolbar.test.tsx`: the buttons on and
  off, the strip not drawn with nothing to show, no stray divider;
  `tests/print-notes.test.tsx`: the export, its label and look), e2e
  (`rich-text-editor.spec.ts` "buttons left off": paste, drop and "/image"
  still upload, no strip on a laptop, Outdent and Indent on a narrow
  screen, the fixed toolbar without the two; `rich-text-phone.spec.ts`:
  neither in the row nor the Aa panel; `print-notes.spec.ts`: the note
  alone under its name, folds open, no buttons on paper, the last typing
  printed, the copy gone after the dialog, the phone's early `afterprint`,
  Graphite and Green printing light, labelled sections), and the new
  ButtonsLeftOff, PrintNotes Note and Sections stories in the axe runs.
- **`ui-foundation-backend` holds `opentelemetry-api` under 1.46.** It's
  fastapi's own dependency, and its 1.46.0 broke fastapi 0.163: every
  request failed in fastapi's telemetry (`get_logger()` given arguments it
  no longer takes). An app that installed in between gets 1.45.x back with
  this version; nothing else to change.

## 6.3.0 — Security headers, and retiring an account

npm package and `ui-foundation-backend` 6.3.0. The backend gains security
headers on everything it serves (#471) and a way to disable or remove an
account (#472). **One migration** (`users.disabled_at`); the npm package's
code is unchanged.

- **`foundation_backend.security_headers.SecurityHeadersMiddleware`** adds
  `X-Content-Type-Options: nosniff`, `Referrer-Policy:
  strict-origin-when-cross-origin`, a `Content-Security-Policy` with
  `frame-ancestors 'none'`, `X-Frame-Options: DENY` and, with
  `APP_ENV=production` only, `Strict-Transport-Security: max-age=31536000`
  to every response that doesn't already set the header (the OAuth consent
  page and served pictures keep their own). The default policy is what the
  template's built app needs: `default-src 'self'; script-src 'self';
  style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src
  'self' data:; connect-src 'self'; worker-src 'self' blob:; object-src
  'none'; base-uri 'self'; frame-ancestors 'none'`. Widen it with
  `CSP_IMG_SRC`, `CSP_CONNECT_SRC`, `CSP_FONT_SRC`, `CSP_STYLE_SRC`,
  `CSP_SCRIPT_SRC`, `CSP_MEDIA_SRC`, `CSP_FRAME_SRC`, `CSP_WORKER_SRC`,
  `CSP_FRAME_ANCESTORS` or `csp_extra=`; turn parts off with
  `CSP_ENABLED=false` or `HSTS_MAX_AGE=0`. Not on a 500 from an unhandled
  exception (Starlette answers those outside every middleware).
- **Retiring an account** (`foundation_backend.accounts`): `users.disabled_at`.
  A disabled account's sign-in gets the same 401 as a wrong password
  (counted by the sign-in limits), its sessions, pending TOTP sign-in and
  AI chats' codes and connections are deleted, `get_current_user` and
  bearer tokens refuse it, OAuth code exchange and refresh refuse it, the
  reminders job passes over its reminders (`RemindersRun.disabled`) and
  `push.send_push` sends it nothing. The production check for the seeded
  default password skips a disabled account.
- **Scripts:** `python -m foundation_backend.scripts.disable_user <email>`,
  `enable_user <email>` and `remove_user <email> [--import MODULE]`, in
  `set_password`'s style (`.env`'s `DATABASE_URL`, exit 1 when no account
  has that email). `remove_user` deletes the package's per-account rows,
  runs the app's `accounts.register_user_removal` handlers in the same
  transaction, and refuses, changing nothing, while any foreign key without
  `ON DELETE CASCADE`/`SET NULL` still points at the account, listing the
  tables. It imports `app.main` first so the app's handlers are found.
- **The template:** `app/main.py` adds the middleware; migration `0020`
  adds the column; `src/lib/zod-jitless.ts`, imported first in `main.tsx`,
  sets `z.config({ jitless: true })`, since zod 4's one-time `Function('')`
  check is a CSP violation under `script-src 'self'`.
- **Tests:** the package's `test_security_headers.py` (each header on the
  SPA, an API response and an error response; a response's own headers
  kept; HSTS only in production; extra hosts in the policy) and
  `test_accounts.py` (a disabled login gets the wrong-password 401 and is
  counted; an open session gets a 401; enabling restores sign-in; AI
  chats' tokens refused; reminders and push skipped; `remove_user` refuses
  while a row references the account and succeeds once a handler clears
  it; the three scripts from the command line). The template's
  `e2e/csp.spec.ts` loads its screens under the backend's policy and fails
  on any violation; `backend/tests/test_security_headers.py` pins that
  policy (`e2e/content-security-policy.txt`) to what the backend sends.

To take it:

1. Update both packages.
2. **The migration (every app):** add `users.disabled_at` (`timestamptz`,
   null) with its `COMMENT ON COLUMN`. Copy the backend package's reference
   `foundation_backend/migrations/0017_user_disabled_at.py` into the app's
   own chain and renumber it (the template's is `0020`), then `alembic
   upgrade head`. **Run it before the new version serves**: the `User`
   model reads the column, so sign-in fails on a database without it.
3. **Security headers:** add `app.add_middleware(SecurityHeadersMiddleware)`
   (from `foundation_backend.security_headers`) after
   `register_error_handlers(app)` in `main.py`. Then what an app may have
   to allow: pictures, fonts, styles or API calls from **another origin**
   (an image host, a CDN font, a browser-side call to an outside API) go
   in `CSP_IMG_SRC`, `CSP_FONT_SRC`, `CSP_STYLE_SRC`, `CSP_CONNECT_SRC`
   and so on; an **inline `<script>`** in `index.html` or a library that
   uses `eval`/`new Function` is blocked (move the script to a file); an
   app **meant to be framed** sets `CSP_FRAME_ANCESTORS`. A blocked load
   shows in the browser console as a Content Security Policy violation
   naming the directive. An app on zod 4 copies the template's
   `src/lib/zod-jitless.ts` and imports it first in `main.tsx`. An app
   whose proxy already sets a CSP can set `CSP_ENABLED=false`, and one whose
   proxy sends HSTS `HSTS_MAX_AGE=0`. The template's `e2e/csp.spec.ts` and
   `e2e/content-security-policy.txt` check an app's screens under its
   policy; copy them with `backend/tests/test_security_headers.py`.
4. **Retiring accounts** needs nothing more: `disable_user` works at once.
   An app whose tables reference `users.id` and that wants `remove_user`
   registers a handler (`accounts.register_user_removal`) or gives those
   foreign keys an `ON DELETE` rule in its own migration
   (docs/deploy.md "Retiring an account").

## 6.2.0 — Change Password

npm package and `ui-foundation-backend` 6.2.0. Nothing to change in an
app that doesn't want it: bump the version. An app that does follows
docs/consuming.md "Adding Change Password to an app" (six steps: the
contract's path and schema, `password_router`, the route, the menu
entry).

- **Contract** (`openapi/foundation.yaml`): new optional path
  `POST /auth/password` (`changePassword`) with `ChangePasswordRequest`
  (`currentPassword`, `newPassword`, the register rule on the new one):
  204, 401, 422, 429, 500. An app that leaves the path out leaves the
  schema out with it and still passes `check-contract`.
- **Backend** (`foundation_backend.routers.auth.password_router`, a
  router of its own like `register_router`): checks the current
  password; a wrong one is a 422 field error on `currentPassword`, never
  a 401 (the client signs out on any 401), and counts against the
  sign-in limits for the IP and the account, so it can't be used to
  guess and gets the same 429. On success it stores the new hash, ends
  every other session of the account and any sign-in waiting for its
  TOTP code, and keeps the session that asked. TOTP stays on.
- **Package:**
  - `useAuth().changePassword(current, next)`, through the gateway's
    `changePassword`. Optional in the `AuthContextValue` type only, so a
    stand-in an app's test builds still compiles; `AuthProvider` always
    sets it.
  - `ChangePasswordForm` (the card: Current Password, New Password,
    Confirm New Password, each a `PasswordInput`; the new two compared
    before any request; the server's field errors on their fields;
    anything else under them; the button held while it saves; a toast and
    cleared fields on success; `onChanged`) and `ChangePasswordRoute`
    (the page around it).
  - The mocks' `authHandlers` answer `/auth/password` as the backend
    does, and a mock sign-in takes the changed password.
- **Template:** `/account/password` inside `AppShell`, an Account section
  at the sidebar's foot with Change Password (`src/nav.ts` is
  `NavEntry[]` now), `password_router` in `main.py`, the path in
  `openapi.yaml`, and `e2e/change-password.spec.ts`.
- **Tests:** the backend's `tests/test_change_password.py` (other sessions
  end and this one stays, wrong current password, too-short new one,
  signed out, the limits, a pending TOTP sign-in ended with TOTP kept
  on); the package's `tests/change-password.test.tsx`; the form's
  fixture in the axe checks (both themes, every palette).

## 6.1.2 — FilterDate's default words, and no script-tag warning

npm package and `ui-foundation-backend` 6.1.2. Nothing to change in an
app: bump the version. An app that passed its own `anyLabel` to
`FilterDate` only to fix its words can drop it.

- **`FilterDate`'s default `anyLabel`** (#473) keeps the label's own case
  and adds "Date" only when the label doesn't end in it: "Due" reads
  "Any Due Date" (was "Any due date"), "Release Date" reads "Any Release
  Date" (was "Any release date date"). A test that finds the filter by
  its old words while off needs the new ones; one that finds it by its
  label (`{ name: /^Due/ }`) is unchanged.
- **No "Encountered a script tag" warning** (#474). React 19 logged it in
  development on every page, from next-themes' inline theme script inside
  `FoundationProviders`. The package's `ThemeProvider` now gives that
  script a data-block type (`application/json`) in the browser. Nothing
  else changes: a script React renders on the client never ran, and the
  theme is applied as before. A server render keeps the executable
  script, and an app's own `scriptProps` still win.
  `e2e/dev-console.spec.ts` checks it in React's development build.

## 6.1.1 — MultiLineChart's stories are checked

npm package and `ui-foundation-backend` 6.1.1. Nothing to change in an
app: bump the version. No component, token or export changes.

- **Tests:** `e2e/fixtures-visual.spec.ts` runs MultiLineChart's Default
  and Projections stories through axe (light, dark, every palette), the
  token-colour check (light, dark) and the 3:1 glyph check (light, dark,
  every palette). All pass.

## 6.1.0 — A calendar item's end time

npm package and `ui-foundation-backend` 6.1.0. Nothing to change in an
app: bump the version. Pass `endTime` to show when a thing ends.

- **`MonthCalendarItem`'s `endTime`** (`'HH:MM'`, optional): the picked
  day's list reads the span, "6:30–8:00 PM · Event" (the start keeps its
  AM or PM when the two differ). Without it, and in the month's cells,
  nothing changes.

## 6.0.0 — Graphite and Silver replaces Graphite and Sky

npm package and `ui-foundation-backend` 6.0.0. A major: an app that names
`graphite-sky` must change it (docs/consuming.md "Moving a 5.x app to
6.0"). Nothing else changes, and the contract and the backend are
untouched.

- **Graphite and Silver (`graphite-silver`):** the neutral graphite
  palette, in Sky's place in `PALETTES` and the picker. Accent
  `#c9c9c9` with near-black text on it (10.8), links and picked words
  `#f5f5f5` (16.4 on bg), second colour `#959595` (5.31 on cards). It
  leaves colour to an app's own content, coloured module icons say.
- **The template starts on it:** `FoundationProviders palette` and
  `pwa({ palette })` name `graphite-silver`, so a new app is dark
  graphite and silver until it picks its own colour. An existing app
  is unchanged.
- **Known gaps under Silver**, filed: links and states marked by colour
  alone (a hover-only underline, today's day heading) don't stand out
  (#466); chart series are all greys (#467).

## 5.2.0 — A bare shell: no sidebar, no header

npm package and `ui-foundation-backend` 5.2.0. Nothing to change in an
app: bump the version. An app whose own page is the way around (a strip
of tabs, say) can now drop the shell's sidebar and header.

- **`AppShell`'s `frame`:** `'full'` (the default, unchanged) or `'bare'`,
  no sidebar (not even the icon rail) and no header: the page fills the
  window inside `<main>`. Still the shell's: the sign-in redirect, the
  browser tab's title from `nav`, the offline notice and the toasts.
  Gone: Log Out, the version, the search palette and Ctrl K, the look
  menu, the light/dark toggle, the page trail (`usePageTrail` returns
  false) and the phone's back arrow and bottom bar; the props for them
  are ignored. design-language.md "A bare shell".
- **`useLogOut()`:** logs out as the shell's own Log Out does, a clean
  /login and the recent records forgotten, for an app's own button (a
  bare shell's page, a settings page). Works inside `<AppShell>`, either
  frame.
- **`AppVersion`:** the sidebar footer's version ("Version abc1234 ·
  PR #12", linking to the PR or commit), for an app to place itself.
- **Tests:** `e2e/app-shell-bare.spec.ts` (no sidebar, header or nav;
  `<main>` across the shell; the tab title; no trail bar; the version;
  Log Out to a clean /login; a phone with nothing sideways), and the Bare
  story in `fixtures-visual.spec.ts`'s axe runs.

## 5.1.0 — A picture's description in the rich-text editor

npm package and `ui-foundation-backend` 5.1.0. Nothing to change in an
app: bump the version, and a `RichTextEditor`'s pictures can be described.

- **A selected image gets an Add Description button** (Edit Description
  once it has one), on the image's corner, or under a small one. A click
  or a tap selects an image, as do the arrow keys onto it. The button,
  Enter on the image, or Alt+F10 then Enter opens a box with the
  image's description, its alt text: Enter or Apply saves it as
  `![description](url)`, in one undo step, the image still selected; Esc
  closes it unchanged. An empty description stays `![](url)`, so an
  undescribed picture is still decorative to a screen reader. A
  description already in the text is kept as written, and so is the
  image's title. On a touch screen the button is at least a 40px tap.
- **Enter on a selected image** opens its box; it no longer replaces the
  image with a new line.
- Not in a read-only editor, and only for images in the text (an upload
  still in progress is a placeholder, not an image yet).

## 5.0.1 — Find in page opens a folded section

npm package and `ui-foundation-backend` 5.0.1. Nothing for an app to do.

- **Find in page reaches folded text** in `<Markdown>` and
  `RichTextEditor` (`foldKey`), in Chromium and Firefox (139 on; only
  Chromium is tested here). A folded section's blocks are
  `hidden="until-found"` instead of `hidden`. When the browser's find (or
  a `#:~:text=` link) reaches one, its `beforematch` opens every heading
  folding it, in the shared fold store, so the fold buttons, NotesOutline
  and what's remembered on the device follow. In the editor the fold opens
  before the browser shows the block. Safari doesn't support
  `until-found` and treats it as `hidden`, so its find still skips folded
  text.
- **Layout unchanged:** a folded block keeps a box under `until-found`, so
  `styles/index.css` draws it as nothing and takes back its gap in the
  text's column.
- **Tests:** `e2e/folding.spec.ts` checks, for both renderers, that folded
  text is reachable by `window.find()`, that a text fragment opens its
  section (twice-folded text opens both headings, and only those), that a
  folded section takes no room, and that the editor's Markdown is
  unchanged.

## 5.0.0 — Four graphite palettes

npm package and `ui-foundation-backend` 5.0.0. **Breaking:** the dark
palettes are now four graphite ones. Indigo and Cyan, Indigo and Rose,
and Violet are gone. Upgrade steps: [`docs/consuming.md`](docs/consuming.md)
"Moving a 4.x app to 5.0".

- **The four dark palettes** are Graphite and Periwinkle
  (`graphite-periwinkle`, unchanged), Graphite and Amber
  (`graphite-amber`), Graphite and Sky (`graphite-sky`) and Graphite and
  Green (`graphite-green`), in that order in the picker and on
  `PaletteSetting`'s tiles. They share Graphite's greys. Each new main
  colour has Periwinkle's lightness and strength at its own hue, and
  passes the same bars: accent 4.43 or more on cards, the text on it 5.4
  or more, links 9.2 or more on cards, the second colour 5.07 or more.
- **Removed:** `indigo-cyan`, `indigo-rose` and `violet` from `PALETTES`,
  `PaletteName`, `PALETTE_LABELS` and `pwa({ palette })`. A device that
  saved one of them starts on the app's default palette.
- **theme.css:** the greys are one set, `--palette-graphite-*`. Each
  palette's main colour is five primitives, `--palette-<name>-accent`,
  `-accent-light`, `-accent-deep`, `-on-accent` and `-second`. One block,
  `.dark[data-palette^="graphite-"]`, maps them onto the tokens. The
  `--palette-indigo-cyan-*`, `--palette-indigo-rose-*`, `--palette-violet-*`
  primitives are gone, and so are Graphite and Periwinkle's own greys
  (`--palette-graphite-periwinkle-background` and the other six): they are
  `--palette-graphite-*` now.
- **`paletteColour(name, part)`** (in `src/lib/palettes.ts`) names the
  primitive for one part of a palette. The header's swatches and the
  settings tiles read it. It isn't exported.
- **Tests:** the same number of runs per palette as before (four dark,
  plus Palm LCD).

### How an app adopts it

Follow [`docs/consuming.md`](docs/consuming.md) "Moving a 4.x app to 5.0".
An app on `graphite-periwinkle` or `palm-lcd`, or with no palette, changes
nothing except the two pins.

## 4.157.0 — NotesOutline lists the editor's own headings

npm package and `ui-foundation-backend` 4.157.0. Beside a long note in
`RichTextEditor`, the outline no longer parses the note's Markdown on
every save (about 0.24 s of main-thread work per pause on a 157,000
character note).

- **A `RichTextEditor` with a `foldKey` publishes its headings** under
  that key, as its fold plugin builds them: once when it's up, then a
  frame after an edit that changes a heading (added, removed, renamed,
  re-levelled, toggled, or moved by a block added above it), never for
  typing in a paragraph. They go when the editor unmounts. Not with
  `foldable={false}`.
- **`NotesOutline`'s `markdown` is optional.** With an editor mounted
  under its `foldKey` it lists that editor's headings and parses
  nothing, `markdown` or not; with none, it reads `markdown` as before;
  with neither, it shows nothing. A heading typed in the editor shows in
  the outline before the edit is saved.
- **`useFoldHeadings(foldKey)`** returns those headings, or `null` with
  no editor under the key, for an app that draws its own list. The
  `FoldHeading` type is exported.
- **Docs:** cell pattern 18's outline beside a long note.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Beside a
`RichTextEditor`, drop `markdown` from `NotesOutline` (or keep it, to
list the headings while the editor loads). Nothing changes beside
`<Markdown>`.

## 4.156.0 — Notification devices: this device, a test, and the account's devices

npm package and `ui-foundation-backend` 4.156.0. A settings page can now
show which devices get notifications, rename or remove them, and send a
test to this one.

- **Three rows for a settings page**: `ThisDeviceSetting` (a switch that
  asks the browser only from its click), `TestNotificationSetting` (Send a
  Test, its answer on its own line: sent, "Wait N seconds", or can't be
  reached) and `NotificationDevices` (the account's devices, this one
  first and marked This Device, each renamed in place, "Added <date>",
  Remove with a hard delete's confirm; loading, empty, error and
  unavailable). `usePushDevices(push)` is their data; `hashEndpoint` and
  the `PushDevice` type are exported. `docs/foundation/reminders.md` "A
  settings page: this device, a test and the devices".
- **`PushStatus` gains `unavailable`**: the backend has push off (`GET
  /push/subscriptions` answers 404). `AllowReminders` says so. An app's
  own `switch` over `PushStatus` needs a case for it.
- **A device removed elsewhere turns itself off**: `usePushPermission`'s
  status check reads the account's devices, and a browser still
  subscribed but no longer listed unsubscribes quietly and reads `off`.
  A failed list (offline, a 500) reads the browser alone, as before.
- **The contract** (`openapi/foundation.yaml`, all `x-optional`):
  `GET /push/subscriptions` (`listPushDevices`: `PushDevice[]`, newest
  first, `id`, `name`, `createdAt`, `endpointHash`; never an endpoint or
  a key), `PATCH /push/subscriptions/{id}` (`renamePushDevice`,
  `PushDeviceRename`, 1 to 60 characters) and
  `POST /push/subscriptions/{id}/test` (`sendTestPush`,
  `PushTestRequest`; 204, 404 for another user's or a gone device, 429
  with `Retry-After` after 5 a minute per user, 502 when the push service
  refuses).
- **The backend**: the three routes; `push.device_name(user_agent)`
  names a new device ("iPhone, Home Screen app", "Windows, Chrome");
  `push.send_to_subscription(session, row, ...)` sends to one device
  (`send_push` uses it per row); `push.endpoint_hash`. Subscribing again
  no longer moves `created_at`: it keeps the name and the date, and names
  a device that had none.
- **Mocks**: `pushHandlers` serve the list, the rename and the test;
  `seedMockPushDevices` puts devices in the list.

To take it:

1. Update both packages.
2. **The migration (every app with `push_subscriptions`)**: add
   `push_subscriptions.name` (`varchar(60)`, null) with its `COMMENT ON
   COLUMN`, and rewrite `created_at`'s comment to "When the device was
   first added (timestamptz, UTC). Subscribing again keeps it." Copy the
   backend package's reference
   `foundation_backend/migrations/0016_push_device_names.py` into the
   app's own chain and renumber it (the template's is `0019`). Existing
   devices read "Unknown device" until they subscribe again or are
   renamed.
3. **The contract**: copy `listPushDevices`, `renamePushDevice`,
   `sendTestPush`, `PushDevice`, `PushDeviceRename` and `PushTestRequest`
   from `openapi/foundation.yaml` into `openapi.yaml` beside the existing
   `/push/*`, then `npm run gen:api`. An app without them still passes
   `check-contract` (they're optional), but its status check then reads
   the browser alone.
4. Put the three rows on a settings page where wanted
   (`docs/foundation/reminders.md`).
## 4.155.2 — A spoken line plays to its end on an iPhone

npm package and `ui-foundation-backend` 4.155.2 (the backend is unchanged
apart from its version). Found by an interval timer on an iPhone.

- **`say()`'s line is no longer cut off partway.** On iOS a line starting
  to speak interrupts the Web Audio context, and since 4.30.0 the package
  resumed an interrupted context at once, which took the audio back from
  the speech and cut the line short. While a line from `say()` is being
  spoken, the resume now waits for its end (`onend` or `onerror`), for
  `hush()`, or for a fallback a few seconds past the line's length; then
  the context is resumed and `onCuesRecovered()` fires as before. A chime
  due while the line speaks stays silent, as it already did while the
  context stood still. Chimes, sequences and `cancelCues()` never stop a
  line; only the next `say()` and `hush()` do. `createAudioCues` takes an
  optional `setTimeout` for the fallback. `tests/audio-cues.test.ts`
  "a line being spoken" covers it; `timed-screens.md` "Interruptions" says so.

Nothing to change in an app: update the package.

## 4.155.1 — No double-tap zoom on the editor's keyboard bar

npm package and `ui-foundation-backend` 4.155.1 (the backend is unchanged
apart from its version). Found by the Quick Jot app on an iPhone.

- **Two quick presses on the rich-text editor's keyboard bar no longer
  zoom the page.** Safari took a button pressed twice fast (Indent, say)
  for a double-tap and zoomed in: buttons at the row's end went out of
  sight (Image), the page's right edge was cut off, and while the zoom
  ran the row sat behind the keyboard's own bar. The row and the Aa
  panel are `touch-action: manipulation` now; pinch zoom still works.
  `e2e/rich-text-phone.spec.ts` checks both.

Nothing to change in an app: update the package.

## 4.155.0 — Held keys inside the page's landmarks; a paste held with them

npm package and `ui-foundation-backend` 4.155.0 (the backend is unchanged
apart from its version). Two things the Quick Jot app found in
`holdKeysForNextEditor()` on 4.154.0.

- **The held textarea is inside the page's landmarks.** It used to stay
  at the end of `<body>` after the editor took it over, so axe reported
  `region` while the editor's code loaded, in both themes and on the
  phone. Now it sits in the page's `<main>` while it waits (on the body
  only before the app has rendered one, as at its start, when a `<main>`
  arriving takes it in), and the editor that takes it over moves it into
  its own field, where its own held textarea sits. Each move keeps focus,
  the caret and what's typed, within the task that caused it: in place
  with `moveBefore` where the browser has it, else focused again at once
  with the move's focus and blur events stopped before the page hears
  them, so neither an editable value's blur save nor the hold's own
  let-go sees one. The editor's own held textarea (its code loading with
  no hold before it) was already in its field, and is now checked too.
- **A paste during the hold is held with the keys.** A paste into either
  held textarea used to be lost (a paste event the browser doesn't act
  on) or, at best, typed in as its plain characters, its HTML dropped and
  its Markdown left unread. Its text and HTML are now kept, and once the editor is up it goes in after the
  text it opened with is read, in order with the keys typed around it,
  through the editor's own paste handling: plain text read as Markdown,
  HTML by the editor's rules (no markup or script of its own). A paste
  deleted before the editor is up (Backspace over where it went) is
  dropped. A paste of files alone is still not held.
- **Coverage:** `e2e/rich-text-editor.spec.ts` "keys before the editor"
  checks where the textarea is, its focus and that no focus event reaches
  the page (with and without `moveBefore`), axe in both themes while the
  editor's code is held, a hold from the app's start, and pastes of plain
  text and HTML with keys around them, for both held textareas. The
  `app/RichTextEditor` NextEditor story is in a `<main>`, with an Open
  Note button and an `&start` mode.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Nothing else changes.
An app whose axe checks skipped `region` around a held note can drop
that exception.

## 4.154.0 — Keys held before the editor mounts; typed callouts, tight lists, a line after an image

npm package and `ui-foundation-backend` 4.154.0 (the backend is unchanged
apart from its version). What the Quick Jot notes app found using the
editor like Notepad on 4.153.0.

- **`holdKeysForNextEditor()`** holds the keys typed before any editor is
  on the page: call it on the press that leads to a note (New Note,
  before its request) or as the app starts. A hidden textarea takes them,
  an IME's composition included, so they aren't delivered to the page
  (Enter doesn't press New Note again), and the next `autoFocus`
  `RichTextEditor` to mount types them in, in order, once it has read
  its text, through the same path as the keys held while its code loads.
  It never takes focus from an input, and lets go, dropping what it held,
  when focus moves to another control, on a click elsewhere, on Esc, or
  after `timeout` (5 s by default); focus goes back where it was on Esc
  and the timeout. It returns a function that lets go, and starts loading
  the editor's code.
- **A typed callout:** `> [!NOTE]` (or tip, important, warning, caution,
  any case) and Enter makes the quote a callout, its marker kept as
  typed. It used to stay a quote and save as `> \[!NOTE]`.
- **A callout pasted as Markdown text** no longer gains a `\` hard break
  after its marker.
- **Typed lists stay tight:** a list item made by typing (`- `, Enter,
  Tab, Shift+Tab) is tight unless its list was loose as written, so
  `- a`, `- b`, a nested `- c` and `- d` save without a blank line before
  the nested list.
- **A line after an image:** a pasted or uploaded image that lands at the
  end of its line, the caret after it, leaves the caret on a new line
  under it, so what's typed next is a paragraph of its own rather than
  words on the image's baseline.
- **The phone's keyboard bar:** its buttons are 44px (they were 40), and
  the row still fits a 360px phone.
- **Docs:** cell pattern 18 describes `holdKeysForNextEditor`,
  `NotesOutline` beside a long note (one outline, for the note in front:
  it parses the note on every change), and that a router's `flushSync`
  tab switch needs `RouterProvider` from `react-router/dom`.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. An app that opens on a
note calls `holdKeysForNextEditor()` beside `preloadRichTextEditor()` in
`main.tsx`, and in its New Note handler before the request that makes the
note. An app with tabs switched through `navigate(..., { flushSync: true })`
imports `RouterProvider` from `react-router/dom`. Nothing else changes.

## 4.153.0 — Named save and upload statuses, the lost edit's own title, SQLite URLs kept

npm package and `ui-foundation-backend` 4.153.0. Three rough edges the
Quick Jot app hit; everything is additive.

- **Each live region in an editing field has a name.** EditableValue's
  save line ("Saving…", "Saved", and the "✓ Saved" beside a value at
  rest) is `role="status"` named **"Save Status"**, and the rich-text
  editor's upload status (with `upload`) is named **"Uploads"**. The
  upload status is still there and empty while nothing uploads, so the
  first upload is heard. A field whose editor takes uploads had two
  unnamed statuses; now each is found by name:
  `field.getByRole('status', { name: 'Save Status' })`.
  - **For an app's tests:** an unfiltered `field.getByRole('status')` in
    such a field still matches both, so swap a filter such as
    `.filter({ hasText: /^(?!Uploading)\S/ })` for the name. A test that
    matched either region by `{ name: … }` before matched nothing (they
    had no name), so none breaks; text matching is unchanged.
- **The lost-edit toast has its own title.** A value that left the page
  (a closed tab, an unmounted pane) and whose last save then failed
  toasts **"*Label* wasn't saved and is no longer on the page"**, not a
  refusal's "Couldn't save *label*", which is still on the page to retry.
  The description is the reason, then "Copy what you typed to keep it."
  for text, with **Copy Text** as before. A test that found the toast by
  "Couldn't save *label*" finds it by the new title.
- **`foundation_backend.config.normalize_database_url` keeps a SQLite
  URL as given.** Only a Postgres URL is rewritten (asyncpg's scheme, the
  libpq-only params dropped); any other passes through, stripped of
  surrounding whitespace. Rebuilding `sqlite+aiosqlite:///./app.db` from
  its parts had dropped the empty host's `//`, leaving a URL SQLAlchemy
  can't parse.
- **Coverage:** `e2e/rich-text-editor.spec.ts` "image upload" (the named
  region, empty before an upload), `e2e/rich-text-inline.spec.ts` (the
  save line by name), `e2e/edit-in-place-scope.spec.ts` (the lost edit's
  title, never "Couldn't save"), the template's
  `e2e/widget-edit-in-place.spec.ts` (both regions in Description, by
  name), and `tests/test_config.py` in the backend package (relative,
  absolute, Windows and in-memory SQLite URLs, a Postgres URL unchanged).

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. A test that picks the
save line out of a field with an editor that takes uploads can use
`getByRole('status', { name: 'Save Status' })`; one that reads the lost
edit's toast reads its new title. An app on SQLite can drop any
workaround for `normalize_database_url`. Nothing else changes.

## 4.152.0 — The editor's behaviour: no key lost as it starts, the caret at the end, Tab that stays, Ctrl/Cmd+S

npm package and `ui-foundation-backend` 4.152.0 (the backend is unchanged
apart from its version). Everything here is additive: new optional props
on `RichTextEditor` and fixes to what it already did.

- **No key lost while the editor starts.** An `autoFocus` editor whose
  code is still loading puts a hidden textarea, named as the field is,
  beside the loading view; it takes focus and holds what's typed, and the
  editor types it in once it's up (each character as typed, so `# ` makes
  a heading; a newline as Enter), after it has read the text it opened
  with, so the typing is saved. Focus passes from one to the other in one
  task, so editing in place never sees it leave.
- **A load that failed is tried again.** `rich-text-load.ts` keeps the
  loaded module: an editor mounted once it's here is drawn at once, with
  no loading view. A failed load is forgotten, so the next editor to
  mount (an app's Try Again) loads it, rather than every editor failing
  until a reload.
- **The editor is built in a layout effect**, so it's built and focused
  in the task that puts it in the page.
- **`autoFocus?: boolean | 'end'`.** `true` is as before. `'end'` puts the
  caret after the last words (past a divider or an image that ends the
  note), scrolled into view, and saves nothing. A note whose last section
  is folded gets the caret at the end of that section's heading, and the
  section stays folded.
- **`focusKey?: string | number`.** Each change after the editor mounts
  focuses it again with its caret put back in the same task: for an editor
  kept mounted while hidden (a tab behind another) that comes back to the
  front. Focusing the editable element through the DOM leaves the caret at
  the text's start for about 20 ms, where a key typed at once would land.
- **`tabStaysInText?: boolean`**, for an editor that is the page. Tab and
  Shift+Tab on a plain line stay in the text and change nothing (in a list
  or code they indent as before); Esc, then Tab, moves on (Shift+Tab
  back), and Alt+F10 still reaches the toolbar. The way out is told
  through the field's `aria-describedby` and shown under the text the
  first time a Tab stays. Default `false`.
- **Ctrl/Cmd+S in an autosaving value saves now** and stays open, in place
  of the browser's Save Page dialog (`EditInPlaceStore.saveNow(key)` is
  new).
- **Spaces at a line's start aren't saved**, as spaces at its end already
  weren't: a paragraph's, a heading's (both ends), and a line's either side
  of a hard break, never inside inline code. They were saved as `&#x20;`.
  A note that already holds one still saves, and keeps it where it isn't
  edited. Blank lines typed for spacing aren't saved either; cell pattern
  18 now says both.
- **Coverage:** `e2e/rich-text-editor.spec.ts` "starting" (the chunk held
  with `page.route`, and failed then let through), "caret at the end",
  "focus again", "Tab stays in the text", "spaces" and a refused edit
  holding a later one; `e2e/entity-view.spec.ts` Ctrl/Cmd+S (the key
  dispatched, `defaultPrevented` asserted); `tests/rich-text-load-retry.test.ts`,
  `tests/rich-text-typing.test.ts` and `tests/markdown-merge.test.ts` in
  node. New stories: `app/RichTextEditor` Starting, AutoFocusEnd,
  AutoFocusFoldedEnd, FocusAgain, TabStays and Spaces.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Nothing changes unless
you pass the new props. A notes app whose editor is the page gives it
`autoFocus="end"` and `tabStaysInText`, and, keeping one editor per tab,
bumps `focusKey` as a tab comes to the front instead of focusing the
editable element itself.

## 4.151.0 — The app's own icon in every size and shape; the phone's back arrow a finger's target

npm package and `ui-foundation-backend` 4.151.0 (the backend is unchanged
apart from its version).

- **`pwa()` takes the rest of an app's own icon.** Beside `icon` (the
  app's PNG), three new optional options, each a path from the Vite root:
  `smallIcon` (a 192×192 PNG: a second `any` entry, which Windows and
  the install prompt use instead of scaling the large one down, and a
  push's icon), `maskableIcon` (a PNG with the mark in the safe zone: the
  manifest's `maskable` entry, which Android crops to its launcher's
  shape) and `iconSvg` (an SVG: an `any` entry with `sizes: "any"`). Each
  needs `icon`, since iOS's Home Screen takes a PNG only; `icon` alone
  gives the manifest one entry, as before.
- **Each PNG's `sizes` is read from its own header**, for `icon`, the new
  ones and a shortcut's `icon`: a 1024×1024 icon was written as
  `512x512`, a shortcut's always as `192x192`. A file named `.png` that
  isn't one is now refused, and an SVG passed as `icon` says to pass it
  as `iconSvg`.
- **AppShell's back arrow on a phone** ("‹ Accounts", `data-slot="app-shell-back"`)
  is 44px tall on a touch screen (`pointer-coarse`), up from 32px, inside
  the same 56px bar. With a mouse it keeps the 32px button.
- **Coverage:** `tests/vite-pwa.test.ts` covers the four entries, each
  option alone, the sizes read from the header and every refusal;
  `e2e/app-shell-phone-back.spec.ts` (chromium and phone) measures the
  arrow and the bar, with axe in both themes. reminders.md has a new
  section, "The app's own icon".

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. An app passing `icon`
can add `smallIcon`, `maskableIcon` and `iconSvg` as it has them
(reminders.md "The app's own icon" says how to make each). Nothing else
changes; an app whose `icon` isn't 512×512 gets its real size in the
manifest.

## 4.150.0 — Editing in place: tabs that are URLs, and text a closed value couldn't save

npm package and `ui-foundation-backend` 4.150.0 (the backend is unchanged
apart from its version).

- **`EditInPlaceScope`'s `staysOnPage`** (optional,
  `(next: Location, current: Location) => boolean`) says which moves to
  another path stay on the page: a notes app whose tabs are URLs
  (`/notes/1`, `/notes/2`), all kept mounted. A move that stays is never
  held for a save and never asks "Discard your changes?", even with a
  refused save open, so Discard can no longer throw away a tab that
  wasn't going anywhere. A real leave (to `/notes`, closing the window)
  saves first and asks as before. Without it, nothing changes.
- **A value that leaves the page and then can't save says so.** A value
  unmounted holding unsaved text (a tab closed) sends it at once, as
  before, and now also when its last save had been refused (once more).
  If that save fails, or the text can't be sent (a conflict, a problem
  the editor reported), a toast says "Couldn't save *label*" with the
  reason and stays until dismissed, with **Copy Text** for what was
  typed. Before, it failed silently and the text was gone. The same holds
  in a record's view and a table, which share the path.
- **`EditInPlaceScope`'s `onLostEdit`** (optional,
  `(lost: LostEdit) => void`, `LostEdit = { label, value, reason }`,
  exported) is called beside that toast, for the app to do more, such as
  reopen the note.
- **Coverage:** `e2e/edit-in-place-scope.spec.ts` has a new story,
  `note-tabs` (URL tabs with `staysOnPage`), and specs for a tab move
  mid-typing, a refused save across tab moves, a tab closed on a refused
  save and the toast's copy; `tests/edit-in-place-store.test.ts` covers
  the store's `onLost`. cell-patterns.md "On a page of the app's own"
  says both.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. An app whose
`EditInPlaceScope` panes are routes passes
`staysOnPage={(next) => matchPath('/notes/:id', next.pathname) !== null}`;
`onLostEdit` is optional. Nothing else changes.

## 4.149.0 — Picture uploads: the template's reference, shrinkImage and foundation_backend.uploads

npm package and `ui-foundation-backend` 4.149.0. Both are additive: an
app changes nothing until it takes the reference.

- **The template stores pictures** (`/files` in `template/openapi.yaml`):
  `POST /files` takes the picture itself as the request body (no
  multipart form, so no parser), reads its type from its first bytes
  (JPEG, PNG or WebP; never SVG, HTML or GIF; the name and the browser's
  type are not trusted), refuses over 10 MB with a 413 and anything else
  with a 422 on `file`, and answers a `File` (`id`, `contentType`,
  `byteSize`, `sha256`, `createdAt`). `GET /files/{id}` reads the record
  and `GET /files/{id}/content` the bytes, taking and ignoring
  `?size=large|thumb` so the addresses match an app that keeps
  thumbnails. Another user's file is a 404. The bytes are in Postgres
  (`files` and `file_contents`, migration `0018`, every column
  commented), so the database backup covers them and the deploy needs no
  volume. Nothing deletes a file.
  - **The gateway** (`src/api/gateway/files.ts`): `uploadFile(file)`,
    `getFile(id)`, `fileContentUrl(id, size?)` and `uploadImage(file)`,
    the foundation's `ImageUpload`, which shrinks first and resolves to
    `{ id, thumbUrl, url }` with the 422's reason as its message.
    `tests/gateway/files.test.ts` is derived from the contract.
  - **The mocks** (`src/mocks/files.ts`) sniff the bytes as the backend
    does and serve the same headers; `resetMockData()` clears them. The
    conformance test checks the binary content response against the
    types it declares (`validateBinary`), which the JSON validator can't.
  - **A widget's description takes pictures**: `WidgetDescriptionEditor`
    passes `upload` (`useUploadImage`, a mutation over `uploadImage`), so
    the Image tool, a paste or a drop stores the picture and writes
    `![](/api/files/{id}/content)`. `e2e/widget-description-images.spec.ts`
    covers it and a refusal.
  - **The backend's tests** (`backend/tests/test_files.py`): the type from
    the bytes, a lying Content-Type, GIF, SVG, PDF and an empty body
    refused, a 413 one byte over, another owner's 404, each serving
    header, `size` ignored. `scripts/check-backend-postgres.sh` uploads a
    picture and reads it back byte for byte from a real Postgres.
- **`shrinkImage(file, { maxEdge?, type?, quality? })`** (npm package,
  exported from the root with `ShrinkImageOptions`): the picture redrawn
  on a canvas, upright from its EXIF orientation, at most 2560 px on its
  long edge (never enlarged), as WebP at 0.85, with no EXIF and so no
  location. A phone photo of several megabytes becomes a few hundred
  kilobytes. It resolves to the original file, untouched, when the
  browser can't read it as a picture or can't write the type. A
  courtesy, not a defence: the server's checks are the same either way.
  `e2e/image-shrink.spec.ts` covers it on the `app/ImageField` "Shrunk
  Before Upload" story.
- **`foundation_backend.uploads`** (backend package, standard library
  only): `image_type(data)`, `read_upload(request, max_bytes)` (a 413
  before reading a body declared too big, or as soon as one runs past the
  limit) and `image_response(data, content_type, file_id)`, which serves
  with `X-Content-Type-Options: nosniff`, `Content-Disposition: inline`
  under `{id}.{ext}`, `Content-Security-Policy: default-src 'none';
  sandbox`, `Cross-Origin-Resource-Policy: same-origin` and `Cache-Control:
  private, max-age=31536000, immutable`. It refuses to serve any type but
  JPEG, PNG and WebP.
- **Docs:** add-an-entity.md "An image on a record" is rewritten around
  the reference (it showed a multipart upload the template didn't
  have); the template's `docs/deploy.md` has "Pictures" (a proxy must let
  10 MB through; nginx's default is 1 MB). `docs/DEFERRED.md` keeps
  orphaned pictures, and server-side thumbnails, re-encoding and HEIC as
  an optional extra of the backend package, as rows.

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Nothing else changes.
To store pictures, copy the reference as `docs/consuming.md` "Adding
picture uploads to an app (4.149)" lists: the contract, gateway, mocks,
router, models and a migration, and let a 10 MB body through the proxy.
An app with its own file storage keeps it, and can call `shrinkImage` in
its own upload.

## 4.148.0 — Editing in place on a page of the app's own; the editor loaded ahead

npm package and `ui-foundation-backend` 4.148.0 (the backend is unchanged
apart from its version).

- **`EditInPlaceScope`** runs editing in place on a page that is neither
  a record's view nor a table, such as a notes screen that is nothing but
  its text. `<EditableValue>`s inside it follow cell pattern 18 exactly as
  on an `EntityView`: one value open at a time, autosave a pause after
  typing, "Saving…" and "Saved", a refusal kept with its reason, Keep
  Mine or Show Saved when the value changed elsewhere, and leaving the
  page saves first, asking only when a save fails. It needs a data
  router (its leave prompt uses the router's blocker).
  - **One scope per page**, not one per value: each renders a leave
    guard and a router holds one blocker at a time. One scope holds any
    number of always-editable values, such as a notes app's tabs kept
    mounted with only the one in front shown; a hidden one still saves.
  - **A value that leaves mid-typing** (a tab closed, a pane unmounted)
    still saves what was typed, at once.
  - `<EditableValue>` outside every host now throws naming `EntityView`
    and `EditInPlaceScope` (a `DataTable` hosts its rows' cells too).
  - **Coverage:** the `app/EditInPlaceScope` stories (one note, and two
    in one scope), `e2e/edit-in-place-scope.spec.ts`, axe in both
    themes, and `tests/edit-in-place-scope.test.tsx`.
- **`preloadRichTextEditor()`** starts loading the rich-text editor's
  code before an editor is on screen, for an app whose first screen is
  one. It returns nothing, never throws, is safe to call more than once,
  and a failed load is left for the editor to meet when one mounts.
  `RichTextEditor` loads through the same module, so the two share one
  download (`tests/rich-text-load.test.ts`).
- **cell-patterns.md** section 18 has "On a page of the app's own:
  `EditInPlaceScope`".

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Nothing changes for an
app that doesn't use them. A page that edits in place outside an
`EntityView` or a `DataTable` wraps its values in one `EditInPlaceScope`;
an app that opens on an editor calls `preloadRichTextEditor()` in
`main.tsx`.

## 4.147.0 — Calendar day names, the sidebar's page helpers, a hub row's line

npm package and `ui-foundation-backend` 4.147.0 (the backend is unchanged
apart from its version).

- **A date calendar's days are named "Monday, September 14, 2026"**, the
  locale's long date, where react-day-picker said "Monday, September 14th,
  2026". axe's `label-content-name-mismatch` didn't find the "14" a day
  shows as a word of "14th", so every day of an open `Calendar` (DateField,
  DateChoices, a date filter) was a violation; the package's e2e specs now
  scan the open calendar with that rule on, in both themes.
  "Today, " and ", selected" stay as they were, and a caller's own
  `labels` still win.
  - **DateChoices' and DateField's quick-pick rows** had the same
    violation, hidden by the same rule being off: their text ran its two
    parts together ("Tomorrow" then "Thu, Nov 26" read "TomorrowThu, Nov
    26"). A space now sits between them in the text, laid out as nothing.
    Their names ("Tomorrow, Thu, Nov 26") are unchanged; a test reading a
    row's text gets the space.
  - **What an app must do:** a test that picks a day by its name with an
    ordinal (`{ name: /September 14th, 2026/ }`) changes to the new name
    (`/September 14, 2026/`). Nothing else changes.
- **`navItems(nav)` and `navPathname(to)`** are exported from the root:
  every page in a sidebar's nav (sections' items and children flattened,
  in order), and a link's path without its query or hash. They're the
  ones AppShell uses, so an app listing its pages (a start page picker)
  needn't flatten its nav itself.
- **`WidgetListItem`'s `line`:** a muted line under the row's text ("Every
  day · 4 steps"). Unlike the text it isn't cut: it wraps on a narrow row,
  and the row keeps room under it at every density, so a wrapped line
  doesn't sit against the divider. It's outside the link, so not part of
  the row's name; `note` stays beside the text. The `app/WidgetCard`
  stories' Routines rows show it.

## 4.146.0 — DateChoices: a few choices, then the month

npm package and `ui-foundation-backend` 4.146.0 (the backend is unchanged
apart from its version).

- **`DateChoices`** is a row's "move to" picker in DateField's look,
  opened from the app's own `trigger`. It shows the app's `choices`, each
  a label with its value muted on the right ("Tomorrow, Thu, Nov 26"),
  optionally `disabled`, under a `choicesLabel` heading, then the month on
  the day the thing is on (`value`), with `today` ringed. A choice runs its
  `onSelect`, and a day picked runs `onPick` with its `'YYYY-MM-DD'`.
  Either closes the popup first. It's a dialog named `label`, not a menu,
  because a calendar's grid can't sit inside `role="menu"` (axe's
  `aria-required-children`), and a menu's arrows never reach the grid.
  - **The keyboard:** it opens on the first choice that can be pressed.
    Tab goes through the choices to the month, where the arrows move the
    day. Escape closes, and focus returns to the trigger.
  - **Coverage:** `e2e/date-choices.spec.ts` covers the look, a choice, a
    pick, the keyboard, Escape, a picker with no choices, the week start,
    and axe in both themes.
- **DateField's popup is built from the same parts:** its quick picks
  are `DateChoices`' rows, and its month is the same calendar. It looks
  and behaves as before.
- **design-language.md** has a new section, "A few choices, then the
  month".

### How an app adopts it

Bump both pins and run `npx ui-foundation sync`. Then use `DateChoices`
wherever a `DropdownMenu` would have needed a calendar. Nothing else
changes.

## 4.145.0 — Emoji in the rail, a hub row and the month; the facts rail at Large text

npm package and `ui-foundation-backend` 4.145.0 (the backend is unchanged
apart from its version).

- **Three parts draw an emoji as Noto's picture** (`<Emoji>`, 4.144.0),
  where they took only words:
  - a facts rail's **`kind: 'emoji'`** fact (`emoji: string | null`): a
    `size-5` picture named by the emoji, `emptyLabel` when there's none,
    edited in place through `edit`, the same in Details, printed as the
    character;
  - **`WidgetListItem`'s `lead`**: drawn before the row's text inside its
    link, decorative; `children` is still the string that names the row
    and its tooltip;
  - **`MonthCalendarItem`'s `emoji`**: a `size-3.5` picture before the
    title in the month's cell and in the day's list; the day's summary line
    keeps the titles' words.
- **The facts rail grows with Text Size**: `--facts-rail-width` is 300px,
  375px at `data-density="large"` and 420px at `"extra-large"` (was 300px,
  300px, 336px), the text's own scale. The record page grows by the same
  amount, and the room the view needs before it draws the rail beside the
  body is read from the variable: 960px at the default, about 1,040px at
  Large and 1,090px at Extra Large. A change of Text Size measures again.
- **Nothing in the rail is ever cut**, at any size: text, badges, links,
  record links and list items wrap onto another line where they don't fit,
  a badge too long for the rail wraps inside its badge, and unbroken text
  breaks anywhere. The same in Details where the rail folds. The `title`
  tooltip that gave a cut value's whole text is gone, since nothing is
  cut. (A badge edited in place was cut with room beside it: its row keeps
  a hidden pencil's room, which left it about 90px on a 300px rail at
  Large.)
- **A record's title no longer wraps narrow at Large and Extra Large.** The
  title edited in place capped its width at its column plus a fixed
  0.75rem, the room its negative margins give back; those margins are
  spacing steps, which grow at the large densities, so the cap came out
  3-5px short and the title wrapped ("Fix the leaking / tap"). The cap is
  now in spacing steps too.
- **The rail in a record dialog** follows the same widths and rule: it
  stays beside the body in the 70rem dialog at every size. Whether there is
  room is now measured on the dialog's layout width, not its box on screen:
  the dialog scales in as it opens, and a rail that only just fits was left
  folded when the scale ended.
- A fixture, **Facts rail, long values** (and in a dialog), draws a
  task-like record at all three densities; `e2e/facts-rail-long.spec.ts`
  checks nothing in the rail is wider than its box or past its edge, in
  Details on a phone and in the dialog, and that the title is one line at
  1920. Axe runs it in both themes, and at both large densities.

### How an app adopts it

Bump both pins. Nothing else is needed: the rail widens and wraps by
itself at Large and Extra Large. To draw an emoji where these parts showed
the device's character:

- the rail's Emoji fact: `{ label: 'Emoji', kind: 'emoji', emoji: record.emoji }`
  in place of `kind: 'text'`;
- a hub row: `<WidgetListItem lead={record.emoji && <Emoji emoji={record.emoji} className="size-4" />}>{record.name}</WidgetListItem>`,
  the name alone as its children;
- a calendar entry: `emoji: entry.emoji` on its `MonthCalendarItem`.

A spec that read a cut rail value's whole text from its `title` reads the
value itself.

## 4.144.1 — `inPlace.date({ typing: false })`: a pick saves

npm package and `ui-foundation-backend` 4.144.1 (the backend is unchanged
apart from its version).

- **A date edited in place with `typing: false` saves its pick.** The
  preset gave its `DateField` no `typing={false}`, so the typed box showed
  in place of the date button. Its calendar still opened with the field,
  but a pick closed the calendar first, closing gave the edit up, and the
  pick then found nothing open to save: the value stayed as it was, with no
  request sent. The preset now draws the date button alone, whose pick
  saves before the calendar closes. A spec in `e2e/date-field.spec.ts`
  picks a day and sees it saved.

### How an app adopts it

Nothing to change: bump both pins. A value set with `inPlace.date({
typing: false })` opens its calendar in one click, and a pick saves.

## 4.144.0 — Every emoji, drawn as Noto's; IconField; EmojiTile; PillFilter lead

npm package and `ui-foundation-backend` 4.144.0 (the backend is unchanged
apart from its version).

- **`EmojiField` offers every emoji:** all 1,923 fully-qualified Unicode
  18.0 emoji with a Noto picture, without skin tones, in place of the 101
  it had. A search, a row of tabs (Recent, Suggested and Unicode's nine
  groups) that scroll to their group and light up as you scroll, an
  8-across grid, and Clear. Below 768px it opens as a sheet from the bottom
  with bigger emoji. Recent is the device's last 16 picks
  (`localStorage`, `ui-foundation:emoji-recent`); Suggested is the 101 it
  had, whose keywords still find their emoji ("meds" finds 💊). The data
  (`emoji-data.generated.ts`, from Unicode's `emoji-test.txt` and CLDR
  release-49's names and keywords) loads only when a picker opens. Same
  props as before.
- **`<Emoji emoji label? className?>`** draws an emoji as Noto's SVG from
  `/assets/emoji-18.0/<code points>.svg`, the same on every device, and
  falls back to the character where there is no picture.
  **`<EmojiTile emoji>`** is a row's emoji on a 26px tile, or a dashed
  empty one for none. `emojiImageName` and `EMOJI_ASSET_PATH` are exported
  too.
- **`emoji()` from `@tristan2828/ui-foundation/vite`** serves the pictures
  in dev and copies them into the build under `assets/emoji-18.0/`, which
  the reference backend serves immutable. The package carries them in its
  new `emoji/` folder (about 21 MB unpacked: Noto's SVGs under Apache-2.0,
  with their `LICENSE`); a browser downloads only the ones a page shows.
- **`IconField`** picks one icon of an app's set from a 6-across grid: a
  popup on a laptop, a sheet on a phone, with a line naming the icon under
  the pointer or focus. `renderIcon` draws the trigger's icon (a tinted
  glyph).
- **`PillFilter` options take `lead`**, drawn before the label inside the
  pill and hidden from screen readers.
- The package's `npm run gen:emoji` (`scripts/gen-emoji.mjs`) regenerates
  the data and the pictures, on Node's own `fetch`; a new Emoji version is
  its three pinned tags bumped and a rerun.

### How an app adopts it

design-language.md "Emoji" says which to use where.

1. Add `emoji()` to `vite.config.ts`'s plugins:
   `import buildInfo, { emoji } from '@tristan2828/ui-foundation/vite'`,
   then `plugins: [react(), tailwindcss(), buildInfo(), emoji()]`. Without
   it, `<Emoji>` and the picker show the device's own characters instead
   of Noto's pictures.
2. An app served behind its own server copies `dist/assets/emoji-18.0/`
   with the rest of `dist/`; the reference backend already serves it
   immutable.
3. Draw a stored emoji with `<Emoji emoji={value} />` beside its words, or
   `<EmojiTile emoji={value} />` in a list's rows, instead of the
   character.
4. A Playwright test that picked an emoji by name in the open picker may
   now find it twice (in Suggested and in its group): scope it to the
   section, `getByRole('tabpanel', { name: 'Suggested' })`. Tab from the
   search box reaches the tab row first, then the grid.

## 4.143.0 — Quick picks on a date field

npm package and `ui-foundation-backend` 4.143.0 (the backend is unchanged
apart from its version). `DateField` takes `quickPicks`: a column of days
over the calendar, each set in one press. `true` is Today, Tomorrow, This
Weekend (the coming Saturday, today on a Saturday) and Next Week (the
coming week start, by `weekStart`; a week on when today is one), or an app
passes its own list of `{ label, day: (today, weekStart) => day }`. Each
pick is a button named for its words and the day it sets ("This Weekend,
Sat, Nov 28"), sets the day and closes, as a day picked in the calendar
does. `inPlace.date` passes `quickPicks` through. New exports:
`DATE_QUICK_PICKS`, `TODAY_PICK`, `TOMORROW_PICK`, `THIS_WEEKEND_PICK`,
`NEXT_WEEK_PICK`, the `DateQuickPick` type, and the day sums under them,
`addPlainDays` and `comingWeekday`. Off unless asked for: nothing on screen
changes for an app that doesn't pass it.

### How an app adopts it

design-language.md "A date field's quick picks" has the look.

1. On a due or start day, add `quickPicks` to its `DateField`
   (`<DateField quickPicks … />`) and to its `inPlace.date({ quickPicks:
   true, … })`. Give the same `weekStart` the app gives its calendars, so
   Next Week is its week's first day.
2. For other picks, pass a list: `quickPicks={[TODAY_PICK, { label: 'In a
   Month', day: (today) => addPlainDays(today, 30) }]}`.
3. A Playwright test of a pick fixes today first
   (`page.clock.setFixedTime(...)` before `goto`), then presses the pick by
   its name within the group named Quick Picks.

## 4.142.1 — A job's schedule survives a deploy

npm package and `ui-foundation-backend` 4.142.1 (the npm package is
unchanged apart from its version). A daily or weekly job no longer waits a
full period after every deploy. A job without `run_at_start` used to count
its first wait from the process's start, so on an app redeployed more often
than its `every`, it never ran. Now the first wait comes from the job's last
run in `job_runs`:

- **Due, or no run kept** (never run, or its rows past
  `JOB_RUNS_KEEP_DAYS`): it runs within its jitter of startup (up to a
  tenth of `every`, at most a minute). Each job runs once; a fresh install's
  jobs run once each in their first minute, not repeatedly.
- **Ran recently:** it waits out the rest of `every` from that run's start,
  plus the jitter.
- **Which run counts:** the last that started, `ok`, `failed` or by hand
  (so a failing job isn't retried at every start). A `skipped` tick isn't a
  run, and a run cut off by the restart left no row.
- **If `job_runs` can't be read at startup,** the wait is a whole `every`,
  as before.

Unchanged: `run_at_start` jobs (within the jitter, whatever the history),
the skip check that stops a second process running a job that just ran,
Run Now, timeouts, and `JOBS_ENABLED` (off outside production, so a dev
server and the tests still run nothing on their own).

### How an app adopts it

Nothing to change: bump both pins. After the deploy, a job that's overdue
runs within a minute of startup and shows in `GET /api/jobs`.

## 4.142.0 — A settings page

npm package and `ui-foundation-backend` 4.142.0 (the backend is unchanged
apart from its version). An app with several device choices wants one page
for them: `SettingsPage` lists its groups down the side, `SettingsCard` and
`SettingsRow` are a group's card of rows, `PaletteSetting` and `RowsSetting`
are the look menu's two choices as rows, and `AppShell lookMenu={false}`
takes the look menu out of the header. Nothing on screen changes for an app
that doesn't use them.

### How an app adopts it

design-language.md "A settings page" has the whole of it.

1. Make the page's route a layout, with a route per group and the first
   group its index:
   `<SettingsPage title="Settings" groups={GROUPS}><Outlet /></SettingsPage>`,
   `GROUPS` being `{ to, label }` each.
2. Put each group's settings in a `SettingsCard` of `SettingsRow`s. A row's
   `control` can be a function: spread what it is handed on the control, and
   the row's label and help name it.
3. An app with `palettePicker` or `rowsPicker` renders `PaletteSetting` and
   `RowsSetting` in a card. **Only then** set `lookMenu={false}` on
   `AppShell`, and keep `palettePicker` and `rowsPicker` on: with the menu
   off and neither setting on a page, a device that picked has no way to
   change back.

### What to know

- The two settings keep the choice where the look menu did
  (`ui-foundation:palette`, `ui-foundation:rows`), so what a device picked
  before carries over. Each draws nothing where the app doesn't let a device
  pick, or under a light palette.
- `lookMenu` takes away the menu only. The light/dark toggle of an app
  without a palette stays.
- The card stops at 832px (and grows with the density); a framed
  `DataTable` after it can be wider.
- The groups wrap in a row above by the page's own width (under 40rem), not
  the window's.

## 4.141.0 — Date calendars start their weeks on Monday

npm package and `ui-foundation-backend` 4.141.0 (the backend is unchanged
apart from its version). **This changes what every app shows**: the
calendar a date opens started its weeks on Sunday and now starts them on
Monday, the default `MonthCalendar`, `RecurrenceField` and `byDay` already
have. Nothing is removed or renamed.

### How an app adopts it

An app whose weeks start on Monday does nothing. It sees Monday first in
`DateField` on a form, `inPlace.date`, `FilterDate`'s From and To,
`FillInField` and `FillInInput`'s dates, and any `Calendar` of its own.

**An app whose weeks start on Sunday** keeps it by saying so, with the
`weekStart` it gives `MonthCalendar` and `RecurrenceField`:

- `weekStart="SU"` on `DateField`, `FilterDate`, `FillInField` and
  `FillInInput`
- `inPlace.date({ weekStart: 'SU', … })`, and on a date part of
  `inPlace.fields`
- `weekStartsOn={0}` on a `Calendar` of its own

`DateField` takes any weekday (`'SA'` too). Any app's own test that picks a
day by its place in the grid, and not by its name, needs a look.

### What to know

- Home and End go to the week's ends, the weekday row starts on the same
  day, and each day's name for a screen reader, its weekday first, is as
  before.
- `Calendar`'s default is Monday whatever its `locale` is: a `locale` that
  starts weeks on Sunday (`enUS`) used to decide, and now `weekStartsOn`
  does.
- `DateField`'s popup is named Calendar to a screen reader; it had no
  name.
- A month that starts on a Sunday now takes six rows where it took five
  (30 or 31 days), so its calendar is a row taller. **An app with a picker
  of its own, copied from the template's widget form,** closes it on a
  pick, as `DateField` does: left open, the last row can cover the field
  below, and a press meant for that field picks another day. The
  template's form now does (and picking the chosen day again keeps it).

## 4.140.0 — Search on the phone's bottom bar

npm package and `ui-foundation-backend` 4.140.0 (the backend is unchanged
apart from its version). `AppShell`'s `bottomBar` takes a third kind of
item, Search: a button that opens the palette the header's search opens.
Nothing on screen changes for an app that doesn't use it.

### How an app adopts it

Put it among the bar's items, which are still five at most, with lucide's
`SearchIcon` (the header's):
`{ search: true, icon: SearchIcon }`. The app needs `search` on its
`AppShell`; without it the item isn't drawn.

### What to know

- It is a button named Search, never the current item and never counted.
  Focus goes back to it when the palette closes.
- On a phone it takes the place of the header's search button, so there is
  one Search. A bar that doesn't draw Search (none on it, or past the fifth
  item) leaves the header's button where it was, and from md up nothing
  changes.
- In any app with `search`, focus now goes back to the search control that
  was pressed even where a tap didn't focus it, and resizing the window
  across md while the palette is open no longer loses it: it goes to the
  search control shown at the new width.
- `BottomBarItem` is a union with one more member. Passing items is
  unchanged, and every member has an `icon`; code of an app's own that
  reads items by telling two kinds apart (`'to' in item`, else a section)
  has a third to tell apart.

## 4.139.0 — An extra-large density

npm package and `ui-foundation-backend` 4.139.0 (the backend is unchanged
apart from its version). `data-density="extra-large"` is the step after
`large`, for a screen read from further back, such as a couch: body text is
20px where `large` has 18px, captions 17px where it has 15px, spacing 5.6px
where it has 5px, and every other size `large` sets is scaled in proportion.
Nothing changes for an app that doesn't set it: the default, `compact`,
`comfortable` and `large` are as they were.

### How an app adopts it

Set it on `<html>`, as `large` is, so popups follow it:
`document.documentElement.dataset.density = 'extra-large'`. An app with its
own Text Size setting adds the value to it. CSS of the app's own that names
`[data-density="large"]` needs the new value beside it (design-language.md
"Density").

### What to know

- Containers and breakpoints keep their widths, as at `large`. The one
  exception is a record's facts rail, 336px instead of 300px (the new
  `--facts-rail-width` token), so a label still sits beside its value.
- A table with many columns scrolls sideways in its box sooner than at
  `large`.

## 4.138.0 — A month calendar's items open in a record dialog

npm package and `ui-foundation-backend` 4.138.0 (the backend is unchanged
apart from its version). `MonthCalendar` takes `opens`, DataTable's kinds:
`dialog` (or `dialog-only`) opens an item's `to` in a dialog over the
month, with Open Full Page, as any list's records open. Left out
(`page`), an item links straight to its page as before, so nothing
changes for an app that doesn't pass it.

### How an app adopts it

1. Make the calendar's route a `RecordDialogRoute` with the calendar's
   page as its `list` and the record's view as its child (`/events` and
   `/events/:id`), as for a table (add-an-entity.md "How a list opens a
   record").
2. Pass `opens="dialog"` to `MonthCalendar`, and give each item a `to`
   under that route.
3. A dialog-only route kept only to get a dialog from the calendar (one
   with `fullPage={false}` the record doesn't otherwise need) can go: the
   record's own route now opens over the calendar, Open Full Page and all.

## 4.137.2 — The last sentence-case labels in Title Case

npm package and `ui-foundation-backend` 4.137.2 (the backend is unchanged
apart from its version). Roadmap-style upkeep: the Title Case rule of 4.97
had missed a few accessible names. Nothing for an app to change unless a
test names one of them by exact case (Playwright's string `name` matches
case-insensitively, so most do not).

### Strings changed

| Where | Old | New |
| --- | --- | --- |
| `EmojiField` search box | Search emoji | Search Emoji |
| Rich text floating toolbar | Format selection | Format Selection |
| Rich text tools strip | Editor tools | Editor Tools |
| `MonthCalendar` month buttons | Previous month / Next month | Previous Month / Next Month |
| App shell bottom bar landmark | Bottom bar | Bottom Bar |
| `ImageViewer` spinner | Loading image | Loading Image |
| `ColorField` hex box | Custom colour | Custom Colour |

Left as written because they are sentences or data: the "You are here"
trail landmark, "Put the words back in the title", "Read from the line",
the star and "Not done" screen reader names, and values such as "All day".
Show Deleted, Columns, Try Again and the rest were already Title Case.

## 4.137.1 — A chart's hidden table no longer widens a phone's page

npm package and `ui-foundation-backend` 4.137.1 (the backend is unchanged
apart from its version). A fix: nothing for an app to change.

### How an app adopts it

- Bump both packages to 4.137.1 and run `npx ui-foundation sync`.
- An app that wrapped a `LineChart` or `MultiLineChart` in
  `relative overflow-hidden` to stop a phone's page scrolling sideways
  can drop the wrapper.

### What changed

- **`LineChart` and `MultiLineChart` keep their screen reader table
  inside a hidden box** (#324). The table carried `sr-only` itself, but a
  table ignores a width narrower than its rows, so with long dates or
  several series it stayed its full width (787px in one app) and pushed
  a phone's page sideways unless an ancestor clipped it. It now sits in
  a `<div className="sr-only">`, as `StackedAreaChart`'s already did.
  What a screen reader gets is unchanged.
- `e2e/line-chart.spec.ts`: at 375px, with every ancestor's clipping
  taken away and a header cell 800px wide, the line, multi-line and
  stacked charts add no width to the page.
- Also in this release: comments that carried release and review tags
  say the same without them, and `design-language.md`'s heading "Order,
  groups and the header" loses its "(4.131)" (`sync` writes it). One of
  the package's own specs builds axe from `e2e/axe.ts`.
- **`minimatch` 11 everywhere** (GHSA-g3hv-75wg-m249, a crafted glob
  pattern could spend unbounded CPU and memory). `typescript-eslint` moves
  to `^8.73.0` in the package and the template, and the template's
  `overrides` send `minimatch@>=7 <11.0.1` to `^11.0.1` for shadcn's
  `ts-morph`. Only tools run on an app's own patterns used it, so this is
  optional for an existing app: to take it, set `typescript-eslint` to
  `^8.73.0` and copy that override into the app's `package.json`.

## 4.137.0 — MonthCalendar: a month of days with the app's items

npm package and `ui-foundation-backend` 4.137.0 (the backend is unchanged
apart from its version). Additive.

### How an app adopts it

- Bump both packages to 4.137.0 and run `npx ui-foundation sync`.
- Nothing else is needed. To use it, see `design-language.md` "A month
  calendar".

### What changed

- **`MonthCalendar`** (new, with `MonthCalendarProps`, `MonthCalendarItem`
  and `MonthCalendarTone`): a month of day cells holding the app's items
  (a title, a time, a tone, a link, a detail). On a laptop each day shows
  two titles by time and folds the rest to "+N more"; on a phone each day
  shows a dot per item in its tone. The picked day's list is under the
  month, with the app's `dayActions` beside its heading. Previous and next
  month, Today, and picking a day by mouse or keys (a grid with one tab
  stop: arrows, Home, End, Page Up, Page Down, past the edge into the next
  month); `weekStart="SU"` starts weeks on Sunday. Loading, error (with
  retry), empty and success states.
- Stories `app/MonthCalendar` Default, WeeksFromSunday and States are in
  the axe and token checks in both themes and every palette.
  `e2e/month-calendar.spec.ts` checks the titles and count, the day's list
  and action, months, Today and the keys, Sunday weeks, the phone's dots,
  the states, and axe at laptop and phone widths.
- `design-language.md`: new "A month calendar".
- The shipped conventions were corrected and trimmed; no rule, step or
  pattern was removed. Two numbers moved: in `cell-patterns.md` the list
  rows pattern ("A list's rows: hover, lines, rows per page") is now 28,
  since two patterns were numbered 24 ("A stored colour beside its name"
  keeps 24); in `add-an-entity.md` step 6's detail on each field type is
  under "Step 6 in detail", and steps 1 to 10 keep their numbers. An app
  whose own notes cite "cell pattern 24" for list rows means 28.

## 4.136.1 — The slash menu is never cut off by a card

npm package and `ui-foundation-backend` 4.136.1 (the backend is unchanged
apart from its version). A fix: nothing for an app to change.

### How an app adopts it

- Bump both packages to 4.136.1 and run `npx ui-foundation sync`.

### What changed

- **The rich-text editor's slash menu fits inside what clips it.** It was
  placed by the window's height, but an editor in an `EntityView`
  section sits in a card with `overflow-hidden`: a menu opened on a
  note's last line was cut off at the card's edge, so "/toggle" showed
  only Toggle Heading 1 and levels 2 and 3 looked missing. The room it
  is placed in is now also bounded by every ancestor that clips
  overflow. On a laptop it opens below when it fits there, else above
  when it fits there, else on the roomier side, capped to that room
  (it scrolls) as it already was on a touch screen.
- `e2e/rich-text-inline.spec.ts`: on a note's last line every item of
  "/toggle" shows, none covered, and Toggle Heading 2 makes a toggle
  `##`, at laptop and phone widths.
- Folding at each level: `e2e/folding.spec.ts` types a toggle heading 1,
  2 and 3 in the editor and folds and opens each;
  `tests/markdown-fold-render.test.tsx` checks `<Markdown>` gives each
  level its fold button. Folding itself had no level-specific bug.

## 4.136.0 — A quick add line: parseQuickAdd and QuickAddInput

npm package and `ui-foundation-backend` 4.136.0 (the backend is unchanged
apart from its version). Additive.

### How an app adopts it

- Bump both packages to 4.136.0 and run `npx ui-foundation sync`.
- Nothing else is needed. To use it, see `design-language.md` "A quick add
  line".

### What changed

- **`parseQuickAdd(text, options)`** (new, with `QuickAddOptions`,
  `QuickAddResult`, `QuickAddToken`, `QuickAddTokenRead`, `QuickAddRead`,
  `QuickAddReadKind` and `QuickAddSpan`): one line read into the title
  left over, a day, a time, a `Recurrence` and the app's own tokens, each
  with the span of the line it came from. Days in words (today, tomorrow,
  weekday names, next <weekday>, in N days or weeks, Mar 14, 14 Mar, 3/14
  in the locale's order; a day with no year is the next one), times (3pm,
  3:30 pm, at 15:00, at noon), repeats through `parseRecurrencePhrase`
  (`every!` from completion), and tokens as a symbol and a few letters of
  a name. A time with no day is today; a repeat with no day is first due
  on its first day; a day typed beside a repeat is its start. Spans in
  `ignore` are never read. Unit tested (`tests/quick-add.test.ts`).
- **`QuickAddInput`** (new, with `QuickAddInputProps`) and
  **`QuickAddChip`**: the line with what was read marked in the box as you
  type and shown as chips (Due, Repeats, one per token); ✕ on a read chip
  gives its words back to the title; the app passes its own chips; Enter
  submits the reading. No menu opens on a symbol.
- Stories `app/QuickAddInput` Default, Lines, GivenBack and Empty are in
  the axe and token checks in both themes and every palette.
  `e2e/quick-add-input.spec.ts` checks the marks sit under their words,
  reading as you type, ✕, Enter, and axe at laptop and phone widths.
- `design-language.md`: new "A quick add line".

## 4.135.0 — Home-screen shortcuts in pwa()

npm package and `ui-foundation-backend` 4.135.0 (the backend is unchanged
apart from its version). Additive: a `pwa()` without `shortcuts` writes the
manifest it did before.

### How an app adopts it

- Bump both packages to 4.135.0 and run `npx ui-foundation sync`.
- To offer an action on the installed icon, pass
  `pwa({ name, shortcuts: [{ name: 'Add To-Do', url: '/todo/add' }] })`
  (`shortName` and a square PNG `icon` optional). Android and desktop
  Chrome/Edge show them; iPhone and iPad ignore them. See
  `docs/foundation/reminders.md` "Home-screen shortcuts".

## 4.134.0 — A control at the start of a phone's row

npm package and `ui-foundation-backend` 4.134.0 (the backend is unchanged
apart from its version). Additive: a `phoneRow` without `lead` is as
before.

### How an app adopts it

- Bump both packages to 4.134.0 and run `npx ui-foundation sync`.
- To tick a row from a phone's row list: give `phoneRow` a `lead` that
  renders the same control as the table's tick column, with its own
  `aria-label`.

### What changed

- **`DataTablePhoneRow.lead`**: one control drawn at the row's start, in a
  44px-wide column outside the row's link or button, so a tap on it never
  opens the record. `cell-patterns.md` §25 says how; the fixtures'
  PhoneRowLead story and `e2e/data-table-tools.spec.ts` cover it.

## 4.133.0 — A record page can fill a wide screen

npm package and `ui-foundation-backend` 4.133.0 (the backend is unchanged
apart from its version). Additive: without the attribute every page is as
before.

### How an app adopts it

- Bump both packages to 4.133.0 and run `npx ui-foundation sync`.
- To offer it: a Page Width setting of the app's own (Regular or Wide),
  kept per browser and applied before first paint, that sets
  `data-width="wide"` on `<html>` for Wide. See `design-language.md`
  "Page width (a record on a wide screen)".

### What changed

- **`EntityView` honours `data-width="wide"`** on an ancestor (`<html>`):
  the record's reading cap (`max-w-4xl`, or that plus the 300px facts
  rail) is lifted, so the column fills the page and the rail stays 300px.
  Inside `role="dialog"` the cap stays, so a record over its list keeps
  the dialog's size; a phone is unchanged. The loading skeleton follows
  it too.
- **A `page-wide:` variant** in the package's CSS (`styles/index.css`),
  with the same dialog rule, for anything else that should follow it.
- Stories `app/EntityView` "Page width wide", "…, column" and "…, in a
  dialog"; `e2e/entity-view-width.spec.ts` measures the column at 1920px
  against Regular, the rail, a dialog and a phone, with no sideways
  scroll; axe and the token check in both themes.

## 4.132.0 — StackedAreaChart: parts of a whole over time

npm package and `ui-foundation-backend` 4.132.0 (the backend is unchanged
apart from its version). Additive.

### How an app adopts it

- Bump both packages to 4.132.0 and run `npx ui-foundation sync`.
- Nothing else is needed. To use it, see `design-language.md` "Parts of a
  whole over time".

### What changed

- **`StackedAreaChart`** (new, with `StackedAreaChartProps`,
  `StackedSeries` and `StackedLayout`): several amounts over one shared
  `xs`, each band a categorical slot stacked from zero so the top edge is
  the total, with a 1px card line between neighbouring bands. A missing
  or negative value counts as 0. Its legend lists the top band first with
  its latest value and share, then the total. A single snapshot draws as
  one stacked column mid-plot. A screen reader gets a summary and a table
  with a column per band and a Total column. It has loading, empty and
  success states, as MultiLineChart has.
- **`stackedLayout`** in `line-chart-layout.ts`: the stack's edges, the
  totals and x placed as `seriesLayout` places it. It is unit tested.
- Stories `app/StackedAreaChart` Default and AllStates are in the axe, token
  and glyph checks in both themes and every palette.
  `e2e/stacked-area-chart.spec.ts` checks the bands, the states, the
  summary and table, and a 393px phone.
- `design-language.md`: new "Parts of a whole over time"; "Several values
  over time" now says stacked areas are this component (bars are still a
  request).

## 4.131.0 — Board orders cards in a column, and groups a column

npm package and `ui-foundation-backend` 4.131.0 (the backend is unchanged
apart from its version). Additive: a board that uses none of the new props
renders exactly as 4.130 did.

### How an app adopts it

- Bump both packages to 4.131.0 and run `npx ui-foundation sync`.
- Nothing else is needed. To use the new parts, see `design-language.md`
  "A list as a board" › "Order, groups and the header (4.131)".

### What changed

- **`Board` orders cards** (`ordered`): cards keep `items`' order within a
  column; a drag within a column reorders them, with a 3px line in the
  text colour where the card will land, and the card's menu gains Move Up,
  Move Down and Move to Top (disabled where they can't apply). A column
  with `ordered: false` keeps today's behaviour.
- **`onMove(item, value, place)`** gains a third argument, `BoardPlace`:
  the card's `group` and its new neighbours `beforeId` and `afterId`,
  among all of `items` in that column (and group), not only those shown.
  Existing two-argument handlers keep working. A drop that leaves a card
  where it was calls nothing.
- **Groups** (`BoardColumn.groups`, `getGroup`, new type `BoardGroup`): a
  column's cards under headings in small capitals with a chevron and a
  count, each folding its cards (`defaultOpen`). A drop on a folded
  group's heading lands at its end.
- **Paging** (`pageSize`, `pageKey`): each column or group shows its first
  cards, then "Show N More".
- **The header's slots**: `description` (a caption), `note`, `action` (a
  +), `lead` (the outlined column) and `shortName`.
- **`phone="counts"`**: below `lg`, a row of the columns' counts that picks
  the one column shown.
- **`menu(item)`**: the app's own items in the card's menu, whose button
  becomes ⋯ ("Actions for <name>").
- A card is dragged whole, from its title link too (the drag image is the
  card).
- Stories `app/Board` Ordered, Grouped and Slots (axe and the token check
  in both themes); `board.spec.ts` and `board.test.tsx` cover the drag,
  the line, the Order items and focus, groups, paging and the counts row,
  and a snapshot keeps the old markup.

## 4.130.3 — The backend's dependencies take patch releases

npm package and `ui-foundation-backend` 4.130.3 (the npm package is
unchanged apart from its version). No API changes.

### How an app adopts it

- Bump both packages to 4.130.3. Nothing else changes.

### What changed

- **Backend dependency ranges:** `ui-foundation-backend`'s runtime
  dependencies (`fastapi`, `pydantic`, `python-dotenv`, `email-validator`,
  `python-dateutil`) and the `push` extra's `cryptography` now take patch
  releases from the version CI tested (`fastapi>=0.163.0,<0.164`, and so
  on), so an app can take a dependency's bug or security fix with no
  foundation release. A new minor still waits for one. `sqlmodel` stays
  `==`: its releases are `0.0.N`, so a patch range would be the pin itself.
  An app's own `==` pins still resolve, as long as they fall in these ranges.
- **Template e2e:** "quick action: In stock flips on the page and saves"
  waits for the mock store with `expect.poll`, which fixes an occasional
  failure under load.
- `docs/BLOCKERS.md` now lists only the Print Notes phone check.

## 4.130.2 — The backend's `touch()` never repeats a version

npm package and `ui-foundation-backend` 4.130.2 (the npm package is
unchanged apart from its version). A fix: no API changes.

### How an app adopts it

- Bump both packages to 4.130.2. Nothing else changes.

### Backend: `versions.touch()` is strictly increasing

- **What was wrong:** `touch()` returned `datetime.now(timezone.utc)`. On
  Windows with Python 3.11 that clock moves only about every 1.6 ms, so two
  writes in quick succession got the same version: a record's new
  `updated_at` equalled the old one. Tests asserting a write sets a new
  version failed now and then, and a stale save could slip past the 409
  version check.
- **Now** `touch()` keeps the last value it returned (guarded by a lock) and
  returns the later of now and that value plus one microsecond. Signature and
  return type are unchanged. New test in `tests/test_versions.py`.

## 4.130.1 — A pinned save line that holds still; prosemirror-view 1.43

npm package and `ui-foundation-backend` 4.130.1 (the backend is unchanged
apart from its version). A fix: no API changes.

### How an app adopts it

- Bump both packages to 4.130.1.
- **If your Playwright specs type at the end of a rich-text paragraph**
  with `locator('p').click()` then `End` (the template's
  `widget-edit-in-place.spec.ts` did, and an entity copied from it may),
  they can fail on prosemirror-view 1.43.0, which `@milkdown/kit` ^7.23
  resolves to in any install made since 2026-11-19: the typing lands mid
  sentence (`USB  Mine.receiver.`). Click the paragraph's last line's end
  instead, as the template's `clickParagraphEnd` now does:
  `paragraph.click({ position: { x: box.width - 2, y: box.height - 2 } })`.

### The save line no longer hops when a field ends near the screen's bottom

- **What was wrong:** an edited-in-place field's status line (Saving…,
  Saved, a refusal, a conflict's Keep Mine and Show Saved) is pinned to the
  screen's bottom while the field runs past it (F5). It was judged by the
  field's box, which includes the line in place and not when pinned, so a
  field ending within a line of the screen's bottom pinned, shrank,
  unpinned, grew and pinned again every frame. On a phone the conflict's
  buttons hopped 128px and Playwright could never click Keep Mine (the
  template's "Keep Mine" spec timed out in about half its runs).
- **Now** `EditableValue` judges by where the field ends with its line in
  place, pinned or not, so the line stays put. New harness test in
  `e2e/rich-text-inline.spec.ts` ("the line holds still…"); negative
  control: on the old hook its top alternates 837/881 frame by frame.

### prosemirror-view 1.43.0

- Released 2026-11-19 and reached through `@milkdown/kit`; it handles
  mouse selection itself instead of leaving it to the browser. A click at
  a wrapped paragraph's exact middle (the edge between two lines, which is
  where Playwright's plain `click()` lands) now puts the caret on the upper
  line where the browser chose the lower, so `End` stops at that line's
  end. Nothing in the package depended on it; the template's spec did, and
  is fixed as above.
- Two more effects, both seen in the package's own harness and neither a
  change to how the package behaves:
  - **A toolbar button reached with Alt+F10 after a click in the text is
    now `:focus-visible`**, so its tooltip opens, and the first Esc closes
    the tooltip and the second goes back to the text. That was already
    the design for the toolbars ("Esc or Tab on it goes back to the text"),
    and what a keyboard-only user got before; the tools strip's spec now
    says so.
  - **ProseMirror now counts double clicks itself:** two clicks on the
    same spot within 500 ms are a double click even with keys pressed in
    between, and select a word. A spec that clicks one spot twice in quick
    succession should wait out the half second.
- **A drag over a link no longer opens it on a phone.** `followLink`
  told a drag from a click only by the words it selected; on a phone, 1.43
  leaves a mouse drag's caret where it ended with nothing selected, so the
  click that ends the drag opened the link. It now also refuses a click
  whose pointer moved more than 4px from where it went down. Negative
  control: the existing phone spec ("a link opens only on a plain
  click…") failed in 3 of 4 runs before the fix. The repo's lock moves to prosemirror-view 1.43.0,
  prosemirror-transform 1.12.7, prosemirror-inputrules 1.7.0,
  prosemirror-history 1.5.2 and prosemirror-schema-list 1.6.1, the
  versions a new app resolves, so the repo's own `verify` tests them.

## 4.130.0 — Icons on MultiChoice's options

npm package and `ui-foundation-backend` 4.130.0 (the backend is unchanged
apart from its version). Additive: nothing changes for an app that
doesn't take it.

### How an app adopts it

- Bump both packages to 4.130.0 and run `npx ui-foundation sync`.
- **`MultiChoice` with icons:** a multi-value filter or field over a
  status (or anything whose single-value control is an `OptionSelect` or
  `ChoiceButtons` with `kind` or `icon`) passes that same options list:
  `options={STATUS_OPTIONS}` in place of bare values. Drop its `getLabel`
  if it only repeated the options' labels.

### MultiChoice draws its options' icons

- **`options` takes `OptionSelect`'s options** (new types
  `MultiChoiceOption`, the same shape as `OptionSelectOption`, and
  `MultiChoiceProps`): `{ value, label, kind?, icon? }` as well as bare
  values. A `kind` draws its status icon in its colour, an `icon` draws
  that icon (in the kind's colour with a `kind`, uncoloured without), by
  the same `OptionIcon` that `OptionSelect` and `ChoiceButtons` use: the
  same size, colour and place before the words. Decorative
  (`aria-hidden`); the words name the option.
- **Where:** on each option in the list, on each pick's chip, and on a
  filter's summary before its first pick ("Stage: ● Drafting +1"; the
  label and icon stay whole, the rest truncates on one line). Bare values,
  and options with no `kind` or `icon`, render exactly as before.
- **The option's `label` names it** (chip, list, typing); `getLabel`,
  when given, still wins.
- **`ComboboxChip` takes `removeLabel`** (`/ui/combobox`, optional): the
  words its remove button is named by ("Remove Stuck") when its children
  aren't plain text.
- The harness's `app/FormControls` "Status multi choices" story (on the
  page and a card, kinds and plain icons, chips and a summary), driven in
  `e2e/form-controls.spec.ts`, with axe, tokens and glyphs at 3:1 in both
  themes and every palette (`fixtures-visual.spec.ts`), and markup checks
  in `tests/form-controls.test.tsx`. Docs: add-an-entity.md "Forms" (a
  status picked several at once) and cell-patterns.md 25 "The filters".
## 4.129.2 — axe scans that don't open a page

npm package and `ui-foundation-backend` 4.129.2 (the backend is unchanged
apart from its version). No action for an app: bump both packages and run
`npx ui-foundation sync`.

### `expectNoAxeViolations` scans in axe's legacy mode

`@axe-core/playwright`'s default mode finishes every scan in a fresh blank
page (`context.newPage()`). When several browsers start at once (a run's
first wave of workers, or the fresh workers Playwright starts after a
failure), starting that page's renderer can stall for many seconds in every
browser together, and single-scan a11y tests timed out at 30 s, then passed
on retry. `expectNoAxeViolations`, and so `defineA11ySuite`, now builds
`new AxeBuilder({ page }).setLegacyMode(true)`: axe runs inside the page
and opens no other, so a scan no longer stalls at a run's start, and is
faster cold or warm.

What it costs: axe no longer reaches into cross-origin frames (a video
player's embed, say). Same-origin frames are still scanned. An app that
needs a cross-origin frame of its own checked builds its own `AxeBuilder`
for that test.

`e2e/a11y-suite.spec.ts` checks that a scan opens no page; it fails on the
old helper.

## 4.129.1 — The synced rules say when a task is done once

### The synced rules say when a task is done once, with its exceptions

The synced block of `AGENTS.md` had two sections that both said a task is
done when `npm run verify` passes ("Scope and Stopping" and "Before You
Finish"). They are one section now, "Scope and Stopping", and its three
rules each say what they cover:

- **The task** includes its tests, its docs and anything it breaks. A
  refactor or a feature nobody asked for is still out.
- **Done** is the app's gate passing: `npm run verify`, unless the app's own
  section names its gate (an app whose gate runs verify's checks for what a
  branch can break).
- **Stopping** on a rule that can't be kept: in a chat with the developer,
  ask them; working alone, write `docs/BLOCKERS.md`, as before.

Newer Claude models follow an instruction closely, so a rule that states its
scope and its exception is followed as meant, where "nothing beyond it" and
an unconditional "run verify" were not. No rule a check enforces changed.
Additive: run `npx ui-foundation sync` to take it. An app whose own notes
point at "Before You Finish" should point at "Scope and Stopping".

### Synced subagents set their own model

The synced `spec-tester` agent now names `model: sonnet` in its frontmatter.
With no `model`, a subagent runs on the parent session's model, so in an
Opus or Fable session it was billed at that model's price for work that
needs no judgment (it writes gateway tests from `openapi.yaml` alone).
Additive: run `npx ui-foundation sync` to take it. An app that wants a
different model for it changes the `model:` line in its own
`.claude/agents/spec-tester.md` after sync, or sets it through Claude Code's
subagent settings. Allowed values are `sonnet`, `opus`, `haiku`, `fable`, a
full model ID, or `inherit`.

## 4.129.0 — A full-screen image viewer

npm package and `ui-foundation-backend` 4.129.0 (the backend is unchanged
apart from its version). One change, additive: nothing changes for an app
that doesn't take it.

### How an app adopts it

- Bump both packages to 4.129.0 and run `npx ui-foundation sync`.
- **`ImageViewer`:** an app with a grid of covers or a record's photos
  makes each picture a button that sets the index shown, and renders one
  `ImageViewer` with the list (design-language.md "Images full screen").
  An app with its own lightbox moves onto it and deletes its own.

### What's in it

- **`ImageViewer`: images full screen** (new export, with `ImageViewerImage`
  and `ImageViewerProps`). An ordered list of images (`src`, `alt`, an
  optional `caption` node) shown one at a time over the whole viewport,
  on the dark stage whatever the app's theme. Controlled by one value:
  `index`, null while closed, and `onIndexChange`. Previous and next by
  round buttons at the frame's sides, ←/→ with Home and End, one image
  per wheel gesture and a sideways swipe on a touch screen; Esc and Close
  leave, and focus goes back to what opened it (the package's modal
  `Dialog`, Base UI's popup, as `SessionView`). A counter ("3 of 7"), the
  caption, and `actions(image, index)` beside it for the app's own
  buttons ("Read From Here"). Each step announces "3 of 7: <alt>". A
  spinner while an image loads, and a message with Try Again in the frame
  when one can't; the neighbours are fetched ahead. The list doesn't
  wrap, and an end's button stays focusable, `aria-disabled`. The
  harness's `app/ImageViewer` stories (open, failed, one image), driven
  in `e2e/image-viewer.spec.ts` at laptop and phone widths, with axe,
  tokens and glyphs in both themes and every palette.

## 4.128.0 — Forms that don't overwrite, a read-only step track, and an Open link on the done toast

npm package and `ui-foundation-backend` 4.128.0 (the backend is unchanged
apart from its version). Four changes, all additive: nothing changes for
an app that doesn't take them.

### How an app adopts it

- Bump both packages to 4.128.0 and run `npx ui-foundation sync`.
- **Forms that don't overwrite:** an entity already on 4.127.0's version
  check sends its version from its edit form too; see add-an-entity.md
  "Saves that don't overwrite".
- **`StepTrack`:** an app drawing its own read-only row of steps (a list
  card showing a sequence) moves onto it and deletes its own.
- **`notify.done(verb, name, { open })`:** an app with its own "Added X,
  Open" toast moves onto it.
- **The editor split** is internal: nothing to do.

### What's in it

- **Saves that don't overwrite, for forms** (the rest of 4.127.0's version
  check). An edit form can send the version of the record it opened with,
  as editing in place does, so a form left open while another tab, phone
  or chat saved the record is refused (a 409) instead of replacing their
  save. All additive: a form that doesn't ask sends no version and
  behaves as before.
  - **`useFormVersion({ record, withVersion, refetch })`** (new export,
    with `FormVersion`, `FormVersionOptions` and `FormConflict`): keeps the
    record the form opened with (`record`, for the form's `values`, so a
    background refetch never resets what's typed), adds its version to the
    save (`send`), takes a 409 in the save's `onError` (`refused`: true for
    a conflict, which it then shows and fetches the newer version for),
    and `saved` for a form that stays open after a save.
  - **`EntityForm` and `FormDialog` take `conflict`** (optional): a warning
    Notice in the bar, "Changed elsewhere", saying nothing was saved and
    what's typed is still there, with **Keep Mine** (saves the form as it
    is over theirs) and **Show Saved** (the form takes their record).
    Without it, nothing changes.
  - **Template:** the Widgets edit form uses it (`widget-form.tsx`;
    `withVersion` is exported from `use-widgets.ts`), with "two writers"
    specs in `e2e/widget-form.spec.ts`. The package's harness covers both
    components at a laptop's and a phone's width, with axe in both themes
    (`e2e/form-conflict.spec.ts`).

  Nothing to do to upgrade; to take it, for an entity that already has a
  version (add-an-entity.md "Saves that don't overwrite"), call
  `useFormVersion` in its form, feed `values` from `version.record`, send
  `version.send(update)`, start the save's `onError` with
  `if (version.refused(error)) return`, and pass
  `conflict={version.conflict}` to `EntityForm` or `FormDialog`.
- **`StepTrack`: the stepper's steps, read only** (new export, additive).
  The row of numbered steps `EqualItems look="stepper"` draws, on its own
  with no panels and nothing to pick, for a display such as a list card
  showing a program's phases: the current step ringed, `caption` under it
  ("Day 12") in place of "Current". A named list, not a tablist; on a
  phone it scrolls sideways in its own box with the current step in view.
  The stepper now draws its steps from the same parts, so the marks are
  one; its markup is unchanged. An app that draws its own row of steps
  moves onto it (design-language.md "A few equal things"): pass the
  stepper's items as they are.

- **An Open link on the done toast.** `notify.done(verb, name, { open })`
  adds an **Open** link to the toast, for a record made where the person
  stays (a dialog over a page of tiles): "Added The Long Walk" · Open.
  `open` is a path (anything `Link`'s `to` takes) or `{ to, label }`. A
  real link named "Open <name>", reached from the keyboard, that closes
  the toast as it goes; the toast keeps its 4 seconds. With `undo` too,
  both show. New export: the `NotifyOpen` type. Additive: every call
  without `open` behaves as before. To adopt: replace a hand-built sonner
  toast with an Open action by `notify.done('Added', name, { open })`
  (add-an-entity.md "Toasts and feedback").
- **The rich-text editor split into its parts** (the RichTextEditor
  review's F26). Internal only: `milkdown-editor.tsx` keeps the wiring,
  and the link box, the page box, the heading and task-item node views
  and the link helpers each have a file beside it. The editor no longer
  imports from editing in place: `messageOf` moved to `src/lib/refusal.ts`,
  and a lint rule keeps it that way. Nothing to do to upgrade.

## 4.127.0 — Saves that don't overwrite, a stepper look, star ratings, and counts on view pills

npm package and `ui-foundation-backend` 4.127.0 (the backend gains
`foundation_backend.versions`, the server half of the RichTextEditor
review's F4). Six changes, all additive: nothing changes for an app that
doesn't take them.

### How an app adopts it

- Bump both packages to 4.127.0 and run `npx ui-foundation sync`.
- **Saves that don't overwrite:** for each entity edited in more than one
  place, follow add-an-entity.md "Saves that don't overwrite" (a version
  column, the 409 in its contract, `useRecordUpdate({ withVersion })`).
- **`EqualItems look="stepper"`:** an app with its own stepper over
  `EqualItems`'s items moves onto it and deletes its own.
- **`RatingInput` / `inPlace.rating`:** a score picked from stars, on a
  form or edited in place.
- **A view's `count`**, **toned flag badges** and **the floating
  toolbar's Image button:** take them where they fit; see each entry.

### What's in it

- **A saved view's count on its pill** (Roadmap 376, question 4). A
  `DataTable` view (`DataTableView`) takes `count?: number | null`, shown
  after its label as "Needs a Look · 3" and part of the pill's name
  ("Needs a Look, 3"). The app supplies it from its own query; the table
  computes nothing. null, undefined and 0 show no count (as the sidebar's
  counts and EntityView's tab counts), past 99 "99+". A view that has the
  key, even `undefined` while it loads, keeps room for a two-digit count,
  so no pill moves when it arrives, on a phone's scrolling row too.
  Additive: views without `count` render as before. cell-patterns.md "A
  view can carry a count".
- **`RatingInput`: a score set by clicking a star** (Homebase review,
  2026-11-18). The package had only the read-only `RatingScore`. All
  additive; nothing to change in an app that doesn't use it.
  - **`RatingInput`** (new export, with `RatingInputProps` and
    `RatingInputSource`): `{ value, max = 5, glyph, onChange, label,
    disabled }`. RatingScore's glyphs and tokens as a radio group named by
    `label`: the arrow keys move and set it, a click or Space sets a star,
    pressing the set star again clears it to `null`, a mouse's hover
    previews it. 24px targets on a laptop, 44px on a touch screen.
    `onChange`'s second argument says `pointer` or `keyboard`.
  - **`inPlace.rating({ value, save, max?, glyph?, required? })`** (new
    preset, with `InPlaceRatingConfig`): the stars are the value, always
    there (no click to open), and a click on one saves it at once; an
    arrow's value saves a pause after the last; a second press saves
    `null` unless `required`. Use it as a `rating` fact's `edit` in the
    facts rail, or in an `EditableValue` in a table's cell.
    **To move a rating fact off `inPlace.select`**, swap its `edit` for
    `inPlace.rating({ value, save })` (cell-patterns.md "Presets").
  - **Editing in place:** a field that's always editable and one pick
    (the stars) says "Saving…" and "Saved" as an icon beside it, the words
    for a screen reader, and "Saved" goes after two seconds, so a rail's
    row never grows. Long text is unchanged.
  - **`EntityView`:** on a touch screen a field row holding a
    `RatingInput` puts its label above the stars: five 44px targets don't
    fit a narrow value column.

- **A record's flags in their tone in the facts rail** (Roadmap 378): a
  set flag reads at a glance, "Blocked" in the destructive tone and
  "Needs you" in the warning tone. No new API: a `badges` fact's item
  already takes `tone` (4.123: `success`, `warning`, `info`,
  `destructive`), and now it's covered where flags are used: edited in
  place (a pick saves, its badge comes in its tone), holding still under
  the mouse and the pencil, folded into Details on a phone with its tone,
  and axe in light and dark at both widths (story
  `app/Fact Badge Tones`, `e2e/fact-badge-tones.spec.ts`). Untoned badges
  are unchanged. `add-an-entity.md` shows the flags example. Nothing to
  do to upgrade; an app tones its flags with `{ label, tone }` items.
- **`EqualItems look="stepper"`**: a fifth look for a few equal things
  (record standard R10, design-language.md "A few equal things"). The
  items in order as a row of numbered steps joined by a line, each `done`
  (filled, a check), `current` (ringed, "Current" under it) or `upcoming`
  (an item's new `step`), picking the one item whose panel shows under
  it, with its title line, fields and `content` as `featured` draws them.
  It opens on `featuredId`, else the current step, else the first. The
  steps are a tablist: arrow keys, Home and End move and pick. An app that
  keeps the shown step (in the URL) passes `selectedId` and
  `onSelectedChange`; an item's `attention` ("needs an answer") puts a
  warning dot on its step and the words in its name. On a phone the row
  scrolls sideways in its own box, the shown step in view, never folding
  into a select. New type `EqualItemStep`. Additive: the other looks
  ignore `step` and `attention`.
  - **An app with its own stepper over `EqualItems`'s items** (a
    program's phases picking a panel) moves onto `look="stepper"` and
    deletes its own; the standard's exception for it goes.

- **Saves that don't overwrite: a record's version and a 409** (the
  RichTextEditor review's F4, server half; #374 was the client half). A
  stale tab, a phone or an AI chat could replace what another writer
  saved. Now a record can carry its `updatedAt`, each save sends the one it
  was built on, and the server refuses a save built on an old one with a
  409; nothing is written, and the person is asked. All additive: an app
  that sends no version works as before.
  - **`AppError` kind `conflict`**: `toAppError` makes a 409 one (until
    now it was `server`). `ErrorState` titles it "Changed elsewhere".
    **An app with its own exhaustive map over `AppError['kind']`**
    (`Record<AppError['kind'], …>`) adds a `conflict` entry; a 409 an app
    already had (a job already running) now arrives as `conflict`.
  - **Contract (`openapi/foundation.yaml`): `components.responses.ConflictError`**,
    a 409 with `HTTPErrorBody`, marked `x-optional`: `check-contract` asks
    no app for it, and checks its shape where an app has one (the
    template's already matched). `/auth/*`, `/environment` and the other
    envelopes are unchanged.
  - **`useRecordUpdate({ withVersion })`**: `(update, record) => ({
    ...update, baseUpdatedAt: record.updatedAt })` adds the version to every
    save, from the server's latest record (a burst chains through each
    answer, so a save never conflicts with the tab's own). On a 409 it
    refetches the record's detail.
  - **Editing in place:** a save refused with a 409 is the "changed
    elsewhere" conflict (Keep Mine / Show Saved), never a plain failure
    that saving again pushes through. **Keep Mine on long text now keeps
    both**, block by block (new export `rebaseMarkdown`); when both
    changed the same paragraph it says so, and a second Keep Mine replaces
    theirs. `editInPlace({ rebase })` sets a field's own, `rebase: false`
    turns long text's off. Other kinds' Keep Mine saves over theirs, as before.
  - **Backend (`ui-foundation-backend`):** `foundation_backend.versions`
    (`check_version`, `touch`, `VersionConflict`),
    `openapi_responses.VERSIONED_UPDATE_RESPONSES`. MCP's `update` tool tells
    a chat to send the `updatedAt` it read as `baseUpdatedAt` (only where an
    entity's update takes one), turns the 409 into a refusal that says to
    fetch again, and no longer lists `updatedAt` among what it changed.
  - **Template:** Widgets has the whole pattern (`updated_at`, migration
    0017; `baseUpdatedAt`; the PATCH's 409 in `openapi.yaml`, the mocks and
    the backend; `withVersion` in `use-widgets.ts`; "two writers" specs).
  - **To take it, for each entity edited in more than one place:** follow
    `docs/foundation/add-an-entity.md` "Saves that don't overwrite": an
    `updated_at` every write sets (`touch()`), `updatedAt` on the record,
    `baseUpdatedAt` on its update, `check_version` in the router and the
    409 in `openapi.yaml`, the mock's check, and `withVersion` on its
    `useRecordUpdate` calls. Nothing changes for an entity that skips it.
- **An Image button with `toolbar="floating"`** (forms' notes, Roadmap
  379 question 8). Additive: a `RichTextEditor` with `toolbar="floating"`
  and `upload` now has the fixed toolbar's Image button on its "Editor
  tools" strip (shown while the field has focus), and on a phone in the
  row pinned to the keyboard (40px, beside Insert; until now it was only
  in the Aa panel). Same file picker, accept list, `imageMaxSize`, upload
  and `![](url)`, focus back in the text after; a refused or failed file
  says why in the editor's toast, as everywhere else. No `upload`, no
  button.
  - **The form standard:** notes on a form use `toolbar="floating"` too
    (`docs/foundation/add-an-entity.md` "Forms"), and the template's
    Widget Description does. **To take it:** pass `toolbar="floating"`
    (not `props.inline ? 'floating' : true`) to a notes field's
    `RichTextEditor`, with the app's `upload` where pictures belong.

## 4.126.0 — The RichTextEditor review: no quiet losses, typing that keeps up, and a phone toolbar

npm package and `ui-foundation-backend` 4.126.0 (the backend is unchanged
apart from its version). The fixes from a full review of the
RichTextEditor and editing in place (findings F1–F3, F5–F25; F4's
server half, a version check with a 409, follows in its own release),
plus two `/testing` changes. Three changes in behaviour are marked
**(behaviour)**: Esc on a changed `long-text` draft asks, the template's
notes are inline, and `goto()`/`reload()` wait for a page's API
requests to settle.

### How an app adopts it

1. Bump `@tristan2828/ui-foundation` to `^4.126.0` (and
   `ui-foundation-backend==4.126.0`) and run `ui-foundation sync`.
2. Every form with a `RichTextEditor` passes `onProblem` and sets a field
   error from it, so a refused edit blocks Save (the template's
   `widget-form.tsx`). Without it the editor now shows the refusal in the
   field itself, but the form still submits.
3. Optional: make a record's notes inline (`inline: true`, the new
   default in the docs), as the template's Widget Description is.
4. Optional: an app fixture that waits for `/api/` requests to settle
   before `goto()`/`reload()` can drop its copy; loading-state tests can
   move from `delayMs` to `forceMswOverride(..., { hold: true })` and
   `release()`.
5. `<Toaster />` must be mounted (the shell already does): the first
   refused or failed autosave of a run toasts.

### The rest of this release, as merged

- **RichTextEditor on a phone** (the RichTextEditor review's F11, the
  looks picked as 1A, 2A, 3A and 4A). On a touch screen only (`pointer:
  coarse`); a laptop, a narrow window included, is unchanged. Nothing an
  app must change.
  - The toolbar is one row pinned to the top of the keyboard while the
    field has focus, in place of the rows above the text that scrolled
    away: Aa, Task list, Bulleted list, Outdent, Indent, Insert (the slash
    menu on a new line), Undo and Hide keyboard. Aa swaps the keyboard for
    a panel of every format, by kind and named; the keyboard button brings
    it back, the caret kept. `toolbar="floating"` fields get the same row
    in place of their Editor tools strip. It shows once the tap that
    focused the text is over, so a tap on the screen's bottom line (a link
    there) isn't released onto it.
  - With words selected the row shows Bold, Italic, Strikethrough, Code,
    Highlight and Link first, and the floating toolbar no longer shows:
    it landed under the system's Cut/Copy/Paste bar.
  - The task checkbox, a table's grips, a heading's fold button and a
    callout's icon each take a tap in an invisible 40px square, drawn as
    before; task rows and table rows are 40px tall so two squares never
    overlap. The row's buttons are 40px.
  - The slash menu fits the space above the keyboard: capped to the room
    on the caret's side, above the line when there's more room there, its
    items 44px tall. It's now a tab stop (axe's
    scrollable-region-focusable), never reached while it's open.
  - The harness runs the editor specs on a phone too (a second Playwright
    project, Pixel 7), with the hit sizes checked and axe in both themes.
- **RichTextEditor: no typing lag on long notes** (the RichTextEditor
  review's F6). Each key used to turn the whole note back into Markdown
  and re-render the toolbar and every table's grips: about 0.2 s a key
  at 5,500 words on a laptop, 0.9 s on a phone. Now a key on a
  5,000-word note with 13 tables is under 50 ms at 4× CPU throttling
  (`e2e/rich-text-perf.spec.ts`; `origin/main` before this measured
  670–820 ms a key in the same test).
  - **Behaviour change to a documented prop: `onChange` now fires a
    short pause after typing stops (300 ms), not on every key.** It always
    fires first, synchronously, when the text loses focus, on Esc and
    Ctrl/Cmd+Enter, when the page is hidden, when the editor unmounts,
    and whenever anything calls the new `flushPendingEdits()`. EntityForm's
    submit, the edit-in-place store (every save, commit, cancel, refresh,
    discard and a field leaving) and both leave guards call it, so
    nothing in the package saves a value from before the last key.
    **An app with its own form or save path around a RichTextEditor**
    (not EntityForm or editing in place) calls `flushPendingEdits()`
    before it reads the field's value to save it. `hasPendingEdits()`
    says whether any editor holds typing back. A refusal (`onProblem`)
    and the length count follow the same pause.
  - The toolbar, the table grips and the page links re-render only when
    something they draw changes (the formats on, the selection, the
    caret's table cell, the slash menu, uploads), not on each key.
    `TableGrips` takes the caret's `caret` cell in place of `state` and
    `focused` (internal).
  - `mergeMarkdown` parses a note's original and baseline once per
    editor, not on every merge (`tests/markdown-merge-budget.test.ts`).
  - A test that reads what a RichTextEditor reported straight after
    typing now waits for the pause (or blurs the field first); the
    package's own specs do (`afterPause`).
  - Still to do: the merge after each pause is one task of about 0.5 s
    on a phone-speed CPU for a 5,000-word note (two parses and the
    serialisation); a key pressed during it waits.

- **RichTextEditor: typing behaves as in Notion and Obsidian** (the
  RichTextEditor review's F10, F15, F16, F17, F18, F21, F22, F24 and its
  Tab row). Nothing an app must change; a note's untouched text is still
  saved as written.
  - A code block, table, quote, callout or divider at a note's end can be
    left: ArrowDown at its end, or a click under it, puts a line under it
    (ArrowUp, or a click above, a line above one that starts the note).
    On a phone, where there's no Ctrl+Enter, a click under it was the
    only way and did nothing.
  - Typed `---` makes a divider with a line under it and the caret there;
    the next key no longer replaces the divider.
  - `5 * 3 * 2` stays as typed: `*words*` and `**words**` need a non-space
    against the marks, as CommonMark does. `==words==` (and
    `=={green}words==`) highlights as typed, not only after a reload.
  - A paragraph's trailing spaces are no longer saved (Markdown drops them
    on reading; some were written as `&#x20;`).
  - Backspace at the start of a list item takes it out of the list (a
    nested one up a level, where it was fused into the item above); a
    second Backspace joins it to the line above. Tab and Shift+Tab move a list item and stay in the
    text, and indent or outdent a code block's lines; on a plain line Tab
    still leaves the editor.
  - The slash menu opens at the start of any line of text (a list item, a
    quote, a callout, a heading, a table cell), listing only what can be
    made there. In a list item a heading, quote or code block takes the
    line out of the list.
  - Redo pressed more times than there are steps to redo now does
    nothing. It undid a step (ProseMirror's keymap fell back to Mod+Z),
    which is why a redo after a slash pick seemed to lose words.
  - Ctrl+Shift+5, 4 or 6 turn a heading into a list, and Ctrl+Shift+1 to 3
    and 8 turn a list item into a heading or code block. A new list beside
    one of its kind joins it: two lists side by side read back as one, and
    the edit was refused without a word. Ctrl/Cmd+Shift+H highlights the
    selection (or takes the highlight off). Ticking a task's box keeps
    focus in the text, so Ctrl+Z takes the tick back.
  - `e2e/rich-text-editor.spec.ts` "typing" (on the new RichTextEditor
    Typing story) and `tests/rich-text-typing.test.ts`.

### RichTextEditor: a refused edit is never saved quietly; paste, links and full screen (review F1, F9, F14, F19, F20)

One step for an app with a form that edits rich text; the rest needs
nothing.

- **A form must bind `onProblem` (F1).** When the editor can't save an
  edit without rewriting text nobody touched, it stops calling
  `onChange`, so a form keeps the last text that could be saved. A form
  that passed no `onProblem` showed nothing, and Save sent the old text
  and said it worked. Now the editor marks itself `aria-invalid`, and
  with no `onProblem` says why inside the field. **An app's form** binds
  it as the template's `widget-form.tsx` does (`onDescriptionProblem`):
  the message is the field's error and submit is refused while it
  stands (add-an-entity.md "Copy the reference files", the fields file).
  The message no longer says "edit it in the form": it is "This change
  can't be saved without rewriting parts of the text you didn't edit.
  Undo it to go on saving."
- **Addresses become links (F9).** A web or email address typed and
  ended with a space or Enter, or pasted alone as plain text, is a link
  (through `linkHref`: `www.` gains https://, an email mailto:), saved as
  an address rather than escaped text (`https\://…`). An address pasted
  over selected words links them.
- **Paste can't bring in a link that runs code or an image as data
  (F14).** A pasted link `linkHref` refuses (`javascript:`) keeps its
  words, not the link. A `data:` image in pasted HTML is uploaded through
  `upload`, or, without one, left out with a toast.
- **Paste keeps its shape (F19).** Plain lines stay lines (hard breaks);
  Word's list paragraphs become lists, without their "·" markers; Notion
  and GitHub to-dos become task items with their ticks; `language-*` on
  pasted code is the block's language; a multi-line paste into a table
  cell is one line, not a spread over the row. An image file pasted or
  dropped where there's no `upload` now says "Images can't be added
  here." (it did nothing).
- **Full screen holds focus (F20).** The full-screen field is a
  `role="dialog"` with `aria-modal`; the page behind it is `inert`
  (toasts stay live) and Tab goes round inside it. Everything is
  restored on leaving.

### Rich text: an edit no longer rewrites what nobody touched (RichTextEditor review F2, F12, F23)

Nothing an app must change. All three are in `src/lib/markdown-merge.ts`,
which assembles a rich-text save from the original Markdown.

- **A code fence keeps its info string.** The editor loads only a fence's
  language, so an edit anywhere saved every untouched fence without the
  rest of its info string (` ```js title="app.js" ` came back as
  ` ```js `, `{1,3}` line marks went too). The merge now leaves what the
  editor can't hold out of its comparison, so the untouched fence matches
  and is kept as written. `content()`, which decides that a block the
  editor shows its own way lost nothing, now counts every field
  `meaning()` compares (a heading's level, a list's numbering, a link's
  title, a fence's language and info string), taken from the node's own
  fields rather than a list of its own; a unit test changes each field of
  each fixture's nodes and fails where the two disagree. An edit inside the
  fence itself still saves it without the info string (the editor has
  nowhere to keep it).
- **A Windows (CRLF) note stays CRLF.** One edit rewrote other untouched
  multi-line blocks (callouts, lists) to LF, leaving mixed endings. Blocks
  are compared with line endings normalised, and what the editor writes
  goes back in the document's own ending.
- **Select all and delete saves an empty text.** A link definition
  (`[r]: https://…`) the text used and nothing uses any more (no reference
  to it, no link to its address) goes with the text; it was saved alone,
  invisible, so the field looked empty and wasn't. A definition nothing
  used to begin with is kept.
- Tests: `fenceMeta` and `crlf` fixtures in `MARKDOWN_FIXTURES`, so the
  round trip's "editing the last block keeps every other block as written"
  covers them in the browser; unit tests in `tests/markdown-merge.test.ts`.
  Each fails on the code before this change.

### Editing in place: saves that can't be lost or overwritten unseen (RichTextEditor review F3, F4, F5, F7, F8, F13, F25)

Two changes in behaviour, marked **(behaviour)**; the rest is additive.

- **Text typed during a save survives the field unmounting (F3).** A
  field that leaves the view while its autosave is in flight (a session
  ending on a 401, a parent that stops rendering the view, a changed
  `key`) now sends what was typed after that save started, from its last
  draft, once the save lands. Until it's sent the store still counts as
  dirty.
- **A value saved elsewhere (F4, the client half).** When the record's
  value changes under a field (a refetch after another tab, a phone or an
  AI chat saved it): with nothing typed waiting, the field shows it at
  once, even with the caret in it, and the caret keeps its paragraph.
  Under unsaved typing nothing saves over it: the status line says it
  "changed elsewhere", with **Keep Mine** and **Show Saved**. The store's
  `markConflict(key)` is the seam for a server's 409 (a version check,
  still to come).
- **Refusals stay in view (F5).** On a note longer than the screen, an
  autosaving field's status line (Saving…, Saved, a refusal) is pinned to
  the screen's bottom edge while the note runs past it. The first refusal
  or failed save of a run also toasts ("Couldn't save <label>"), so the
  app needs its `<Toaster />` mounted, as the shell already does. A
  problem the editor reports (`onProblem`) counts as unsaved at once, so
  a link clicked within the pause asks instead of leaving.
- **(behaviour) Esc on a changed `long-text` without `autosave` asks (F7).**
  "Discard your changes?" (Keep Editing / Discard) instead of throwing
  the draft away; unchanged, Esc still closes at once. `autosave` and
  always-editable fields are unchanged (Esc saves).
- **Click-to-open lands where you clicked (F8).** Opening a long text by
  a click puts the caret in the clicked paragraph, at the clicked spot,
  and the page doesn't scroll to the top.
- **Saves as the page goes (F13).** A save started on `beforeunload`,
  `pagehide` or the page going hidden is sent with `keepalive` when its
  body fits (30 KB; a longer note goes as an ordinary request, which the
  leave prompt gives time). While the page is hidden an autosave goes
  without the pause.
- **A trimming backend no longer resets the editor (F25).** The server
  sending back what it was sent, normalised (trimmed, line endings), is
  the field's own echo: no remount, undo kept.
- **(behaviour) The template's notes are inline (F8).** Widget's
  Description is `inline: true` (edited where it's read, no click to
  open), and the docs now make notes inline by default (the developer,
  2026-11-17): cell-patterns.md 18, add-an-entity.md's `long-text`
  wiring. Nothing changes in an app until it moves its own notes.

How an app adopts it: nothing required. To follow the new default, give a
record's notes `inline: true` and pass `inline={props.inline}` and
`toolbar={props.inline ? 'floating' : true}` to its `RichTextEditor`,
without `autoFocus` (Widget's Description in the template).

### e2e: `goto()` and `reload()` let a page's API requests settle first

Nothing an app must change. An app whose own fixture added the same
wait can drop it once it takes the release.

- **(behaviour) `withBootWait`, and so the exported `test`'s page, now
  waits before navigating** until none of the page's own `/api/` requests
  has been in flight for 150 ms, at most 3 s. Reaching the cap ends the
  wait and never fails the test. Since 4.125.0 a test that left a page
  right after a save could fail the MSW bypass check (about 1 run in 20
  in one app): the save's follow-up refresh was sent by the unloading
  page, after MSW had told the worker the page was gone, so it went to the
  network. The refresh now lands on the page that sent it. A navigation
  made without `goto()`/`reload()` (a link click, `location.assign`)
  doesn't wait. `template/e2e/msw-leave-after-save.spec.ts` forces the
  race, with a control that leaves without `goto()` and leaks.
- **Docs:** `docs/consuming.md` "End-to-end tests on the mocks", and
  step 8 of `add-an-entity.md`.

### e2e: a loading test holds the answer; table setters build on the address bar

Nothing an app must change. Move loading-state specs that use
`delayMs` to `hold` (below); an app that patched `useTableUrlState`'s
updates for itself can drop the patch once it takes the release.

- **(new) `forceMswOverride(page, override, { hold: true })`** holds
  every matching request until the test releases it, through the
  returned `release()` or `releaseMswOverride(page)`. Released, the held
  requests answer and later ones answer at once, on this page and any it
  loads next. A loading test asserts the skeleton, releases, then asserts
  the data, waiting on nothing but its own steps. With `delayMs: 1000` the
  answer could come before the page's first render under load (and a
  `Skeleton` shows only after 300 ms), so the skeleton was never seen and
  the test flaked. `delayMs` still works; with `hold` it starts at the
  release. `forceMswOverride` now returns `{ release }` (it returned
  nothing); new types `MswOverrideOptions` and `MswOverrideControl`.
- **(fix) `useTableUrlState`'s setters build on the address bar**
  (`window.location.search`), not on `setSearchParams`' `previous`, which
  react-router hands the params of the last render: two setters before the
  next render (grouping then filtering in one handler, or another part of
  the page writing its own param in the same tick) kept only the last.
  Under a memory router, where the address bar isn't the router's, they
  still build on the rendered params. Unit tests for `paramsToUpdate` in
  `tests/table-url-changes.test.ts` fail on the old behaviour.
- **Template:** the loading tests in `widgets-table`, `widget-form` and
  `widget-view` hold instead of delaying, and `auth.spec.ts`'s cached-data
  test holds its after-load handler on a promise it resolves itself.
- **Docs:** `docs/consuming.md` "Loading states: hold the answer, don't
  delay it", step 8 of `add-an-entity.md`, the package README.

## 4.125.0 — The tab bar holds the page still; mocks rejoin a restarted worker

npm package and `ui-foundation-backend` 4.125.0 (the backend is unchanged
apart from its version). Two fixes and one new default in `/testing`,
marked **(behaviour)**: an app's e2e suite can start failing on it, and
then the failing test was running on data from outside the mocks.

### A record's tab bar no longer moves the page as it sticks (#366)

Nothing an app must change.

- Stuck, the bar shows the record's name above the tabs and grows by that
  line (`--type-label-leading`), its gap and `pt-2`. The bar is in the
  flow, so everything under it moved down by that much (2rem), a frame or
  more after the scroll that stuck it, and a click in progress could land
  on whatever slid under the pointer. It now gives the same height back
  below (a negative bottom margin while stuck), so the content under it
  stays where it was and scrolls beneath the bar's name instead. The name's
  line is fixed at `--type-label-leading`. Nothing for an app to change.
  `e2e/record-tabs.spec.ts` checks the open tab's panel keeps its place
  as the bar sticks, on the page at both widths and in a record dialog
  (32px before).

### Mock mode rejoins a restarted worker; e2e fails on a request past MSW (#367)

Nothing an app must change; one new default to know about.

- **A page rejoins its mock worker after boot.** The browser may stop
  and restart MSW's service worker at any time, and a restarted worker has
  forgotten the page and passes its requests to the network. Until now
  `startMockWorker` handled that only at boot. It now guards `fetch` after
  boot: a request the worker never handed to MSW makes the page join
  again (probing until it's mocked, bounded) and makes the request once
  more. One rejoin is shared by every request caught together; if it fails
  the guard stands down and logs once. Mock builds only.
- **(behaviour) New in `/testing`: `watchMswBypass(page)`, and the
  exported `test` uses it.** A test whose page got an `/api/` response that didn't come
  from the service worker now fails, naming each request. Off against the
  real API (`VITE_API=real`), in a test that routes requests itself
  (`page.route`, `context.route`, `routeFromHAR`), and with
  `test.use({ mswBypass: 'allow' })`. A request the rejoin answered
  doesn't count. If an app's suite starts failing on this, the test was
  passing on data from outside the mocks.
- **Docs:** during e2e, point the preview's `/api` proxy at a port nothing
  listens on (`docs/consuming.md` "End-to-end tests on the mocks"). The
  template does it with `BACKEND_URL` in `vite.config.ts`, set to
  `http://127.0.0.1:9` by `playwright.config.ts` on the mocks. An app
  copies those two lines, or sets its own proxy variable the same way.

How an app adopts it:

1. Bump `@tristan2828/ui-foundation` to `^4.125.0` (and
   `ui-foundation-backend==4.125.0`) and run `ui-foundation sync`.
2. Point the e2e preview's `/api` proxy at a port nothing listens on
   (`docs/consuming.md` "End-to-end tests on the mocks"), if it doesn't
   already.
3. Run the e2e suite. A test that now fails naming requests "without MSW"
   was passing on answers from outside the mocks: fix the test (a missing
   handler, a request after the page closed), or, where a bypass is
   expected, `test.use({ mswBypass: 'allow' })`. An app with its own
   bypass check in its fixture can drop it for this one, which also knows
   a request the rejoin answered.

## 4.124.2 — MCP builds its tool list once

`ui-foundation-backend` and npm package 4.124.2 (the npm package is
unchanged apart from its version). A fix; nothing for an app to change.

- **Every MCP `tools/call` rebuilt the whole tool list** to check the
  tool's name, and every `tools/list` rebuilt it too. Building it
  generates the JSON schema of each registered entity's filters, create
  and update schemas, so with a handful of entities that was dozens of
  Pydantic schema generations per call: a noticeable share of each MCP
  call in production, and most of an app's MCP test time. The definitions
  are now built once and reused until the registry changes;
  `tool_definitions()` returns a copy of that build. A later
  `register_entities`, or a test that changes `ENTITIES` in place, is
  seen on the next call, as before.

## 4.124.1 — Print Notes prints the notes on phones

npm package and `ui-foundation-backend` 4.124.1 (the backend is unchanged
apart from its version). A fix; nothing for an app to change.

- **Print Notes on a phone** printed the whole app page instead of the
  notes. Android Chrome and iOS Safari return from `window.print()` at
  once and fire `afterprint` before the preview is built, so the printed
  copy was already gone when the preview took the page. When `print()`
  returns in under a second, the copy now ignores that early `afterprint`
  and stays until the next pointerdown or key press. On a desktop browser,
  where `print()` blocks until the dialog closes, nothing changes. The
  copy is hidden on screen, so keeping it longer shows nothing; the one
  difference is that the browser's own print (Ctrl+P) before that next
  touch prints the notes copy. This was the behaviour since the button
  shipped, not a recent regression. Fixed from the code's timing, not yet
  confirmed on a real phone.
- A test that stubs `window.print`: if an app's own e2e fires `afterprint`
  to close the copy, stub `print` so it takes about a second (as a desktop's
  does), or press a key or click after it.

## 4.124.0 — A colour field for a stored colour

npm package and `ui-foundation-backend` 4.124.0. Additive; nothing for an
app to change unless it wants the field.

- **`ColorField`**: a stored hex colour on a form, for a react-hook-form
  `Controller` (`value`, `onChange`, `onBlur`, `invalid`, `id`). A grid of
  named swatches as one radio group (one tab stop, the arrow keys move and
  pick, a focus ring, the picked one marked by its radio's dot and a
  primary border), each beside its name, and **Custom**, which opens the
  browser's own colour picker (`<input type="color">`) with the chosen hex
  beside it. A value that's none of the named colours, uppercase or
  3-digit included, shows Custom with its hex; a named colour stored
  another way (`C0392B`, `#FFF`) still shows as its name. The value out is
  always `storedColor`'s form (`#c0392b`).
- **`COLOR_CHOICES`** (and the `ColorChoice` type): the default twelve,
  chosen to read on a card in light, dark and every palette, Palm LCD
  included. Pass `colors` for an app's own `{ name, color }` list.
- **`ui/radio-group`**: shadcn's radio group (Base UI), which `ColorField`
  is built on, now ships as a primitive like the others.
- Docs: cell pattern 24 "Picking one on a form" and the design language's
  "A stored colour".

To swap a text box and a `ColorSwatch` preview for the field:

1. Bump `@tristan2828/ui-foundation` (and `ui-foundation-backend`) to 4.124.0
   and run `npx ui-foundation sync`.
2. In the form, replace the colour's `Input` (and its preview) with
   `<ColorField id="…" aria-labelledby="…-label" value={field.value}
   onChange={field.onChange} onBlur={field.onBlur}
   invalid={fieldState.invalid} />` inside the same `Controller`, and give
   the `FieldLabel` that `id` (cell pattern 24 has the markup).
3. Keep validating with `storedColor`. Stored values don't change: one
   that isn't in the set shows as Custom.
## 4.123.0 — The page standards' gaps: links, keys, tones, names and a bar

npm package and `ui-foundation-backend` 4.123.0 (the backend is unchanged
apart from its version). The gaps apps worked around while putting their
modules on the six page standards. Mostly additive; three changes of
behaviour are marked **(behaviour)** with what a test may need.

- **`IconAction` as a link**: `render={<Link to="/print" />}` or
  `render={<a href=… target="_blank" />}` now draws the icon as that
  link, its tooltip and name kept. Before, the link was drawn through
  `Button`, which marked it `type="button"` and lost a router `Link`'s
  `href` once it mounted. A link takes no Button props. Apps that drew
  Open Site as a `Tooltip` around an `<a>` with `buttonVariants` can use
  `IconAction` again.
- **`IconAction accessibleName`**: an accessible name that says more than
  the tooltip ("Delete The Long Walk" for a tooltip of "Delete").
- **`DeleteAction`'s icon is named for its record** **(behaviour)**:
  "Delete <name>", its tooltip still "Delete", so several on one page (a
  record's and each of its rows') are told apart. A test that found it
  with `getByRole('button', { name: 'Delete', exact: true })` finds it by
  `{ name: 'Delete The Long Walk' }`; one without `exact` still matches.
  The `"button"` trigger (the verb in words) is unchanged.
- **`FilterBar` `search.onKeyDown`**: the search box's keys go to the app
  first (Enter on "#12" opening record 12); `preventDefault()` keeps a
  key from the box.
- **`FilterSelect` and `FilterDate` are named by their label first**
  **(behaviour)**: "Status" while showing "Any status", "Status: Active"
  with a value (as before), and "Status: All reminders" for an `anyLabel`
  that doesn't say the label. Before, the name was always the words
  shown. A test that found one by `{ name: 'Any status' }` finds it by
  `{ name: 'Status' }` (or `/^Status/` for any state).
- **A `badges` fact item takes a `tone`** (`success`, `warning`, `info`,
  `destructive`; type `EntityViewFactBadgeTone`): the outline badge in
  that tone's text colour, its icon too, for a label that is a state
  ("Pinned", "Overdue"). Axe-checked in both themes.
- **The default view's sort stays off the address** **(behaviour)**:
  pressing a list's `defaultView` pill wrote its `sort` into the URL
  (`?sort=due:asc`) while its filters went back to the plain address. Now
  nothing is written, and at the plain address the rows take the default
  view's `sort` (before, it applied only once the pill was pressed).
  Changing a filter by hand from there keeps that sort; un-sorting a
  column there writes `sort=none`.
- **A `ToggleGroup` in a `Field` is a choice**: one that is the field's
  own control pairs with `ChoiceButtons` (two choices to a row, side by
  side on a phone) without `kind="choice"`. One nested deeper (a
  RecurrenceField's weekdays) isn't.
- **The slash menu's Image**: with `upload`, "/image" (or "/photo",
  "/picture") opens the file picker and puts the images where the "/"
  was: the way to pick one in an editor with only the floating toolbar
  (`toolbar="floating"`, `inline` notes), and a quicker one with the
  fixed bar.
- **Notes hold their place while the editor loads**: until the editor's
  code arrives, `RichTextEditor` shows its text as `<Markdown>` draws it
  (the room of a table's add-row bar included) instead of two skeleton
  lines, so nothing under it moves when the editor takes over. This was
  the "a FactList edited in place shifts at phone width" gap: on a phone
  a record's notes are edited in place above the facts, and the facts
  dropped by the notes' height a moment after the page opened. An empty
  editor still shows the skeleton lines.
- **`ListHeader` `more` items take `disabled`**: greyed in ⋯, never
  hidden ("Import" while one is running).
- **`DataTable pageBar`**: a bar between the page header and the list (a
  deals bar, "Allow Reminders", a budget's totals), under `pageHeader`
  and above the views in the same box, so the list standard's C3 holds:
  header, bar and card share the table's width, and the bar wraps in it
  rather than widening it.
- Specs: `e2e/page-gaps.spec.ts` (fixtures `app/Page Gaps`), axe in both
  themes; a unit test for the default view's address. Each check fails
  with its fix taken out. `e2e/data-table-tools.spec.ts` and
  `e2e/date-filter.spec.ts` find their filter selects by label now.

## 4.122.0 — Passwords hashed with scrypt; one phone breakpoint

npm package and `ui-foundation-backend` 4.122.0. Additive; nothing for an
app to change.

- **scrypt for passwords** (`foundation_backend.security`). New hashes are
  scrypt at N=2^15, r=8, p=3: OWASP's next choice after Argon2id, which
  the standard library doesn't have, and one of the equivalent settings
  its Password Storage Cheat Sheet lists. They're stored as
  `scrypt$32768$8$3$<salt>$<digest>`. PBKDF2 hashes from earlier releases
  still verify, and a successful sign-in replaces one with scrypt. That
  includes an account with a second step, at the password step. So
  accounts move over as people sign in, with no reset and no migration.
  `needs_rehash(stored)` is new beside `hash_password` and
  `verify_password`. Each sign-in now takes 32 MiB of memory for its hash.
  An app that needs FIPS-140 algorithms should stay on 4.121.0 and raise
  it here.
- **`useIsMobile` returns `useIsPhone()`**, so the 768px breakpoint is
  written once. Same name, same answer. It no longer reads `window`
  outside a browser, so it renders on a server or in a test without
  `matchMedia`.
- `docs/DEFERRED.md`: Temporal stays deferred. Safari doesn't ship it in
  a stable release (checked 2026-11-15), and a polyfill would be a new
  dependency.

## 4.121.0 — An empty task item saves again; dependencies up to date within their majors

npm package and `ui-foundation-backend` 4.121.0. No API changes. The
package's peer ranges are unchanged, so an app's frontend upgrades as
usual. The backend's pins moved, which an app must match (below).

- **Fix: Enter at the end of a task list lost the edit.** Since
  mdast-util-gfm-task-list-item 2.0.1 (a transitive dependency that
  `^2.0.0` takes on any fresh install), the rich-text editor threw on
  every keystroke after Enter made an empty task item, so nothing typed
  there was saved. One Enter could also make two items. The cause is
  Milkdown, which serializes an empty paragraph without its `children`,
  and 2.0.1 reads their length. The editor now gives an empty paragraph
  `children: []` (`rich-text-empty-paragraph.ts`). Four
  `rich-text-tools.spec.ts` tests caught it, and they pass again. Apps on
  4.120.0 or earlier with a fresh lockfile have this bug, so upgrade.
- **npm**: every dependency is on its newest version within its major.
  Among them: Vite 8.3.8, Vitest 5.1, ESLint 10.15, typescript-eslint
  8.72, Tailwind 4.3.5, Base UI 1.9, TanStack Query 5.107 and Table 9.3,
  React 19.3.1, React Router 7.18.5, react-hook-form 7.92, lucide-react
  1.73, Milkdown 7.23, shadcn 4.23 and Playwright 1.65.1. The lockfile
  was regenerated, so transitive dependencies are current too. The
  template's `tools` pins are now `shadcn` 4.23.0 and `@playwright/test`
  1.65.1. Majors not taken are listed in `docs/DEFERRED.md`.
- **Python**: fastapi 0.163.0, sqlmodel 0.0.50, pydantic 2.14.3,
  python-dotenv 1.2.4, email-validator 2.4.0 (the package's runtime
  pins), and alembic 1.20.1, asyncpg 0.32.0, uvicorn 0.54.0, mypy 2.4.1,
  pytest 9.2.0, pytest-asyncio 1.5.0 and the type stubs in the template.
  sqlmodel 0.0.50 types table models' constructors, so mypy now checks
  their arguments. The package's `_start_session` asserts the user has an
  id. The template's child rows (`WidgetTagLink`, `WidgetChecklistItem`
  and the rest) declare `widget_id: int | None = Field(default=None, …)`
  because the relationship fills it on save. `nullable=False` keeps those
  columns NOT NULL, so there is no migration.
- **SQLAlchemy 2.1.** sqlmodel 0.0.50 allows SQLAlchemy 2.1, and a fresh
  install takes it (2.1.8). 2.1 no longer installs `greenlet`, which the
  async engine needs, so sqlmodel is now pinned with its `asyncio` extra:
  `sqlmodel[asyncio]==0.0.50`. Without it every database call fails with
  "the SQLAlchemy asyncio module requires that the Python 'greenlet'
  library is installed". 2.1 also raises a lazy load after a commit as a
  `StatementError` around the `MissingGreenlet`, not the bare error.
- **Tests and tools**: `PW_WORKERS` sets the worker count in both
  Playwright configs (`PW_WORKERS=1 npm run verify` on a machine short of
  memory). The package's axe specs build axe from `e2e/axe.ts`, which
  waits for transitions before it measures. The `data-table` kept-width
  spec measures once the layout has settled.

**Upgrading an app's backend.** `ui-foundation-backend==4.121.0` pins
its runtime dependencies exactly, so pip refuses it beside the old pins.
In `backend/pyproject.toml`, set `fastapi==0.163.0`, `sqlmodel[asyncio]==0.0.50`
(with the extra),
`pydantic==2.14.3`, `python-dotenv==1.2.4` and `email-validator==2.4.0`
in the same change (the other pins are the app's own choice), then
`pip install -e ".[dev]"` and `npm run verify:backend`. If mypy now
reports a missing named argument for a foreign key that a relationship
fills, or an `int | None` id passed as `int`, fix it the way the template
did (see above). A test that expects `MissingGreenlet` from a lazy load
after a commit now gets a `StatementError` whose `orig` is one.
## 4.120.0 — A switch fact, links on an overview, a list's description, and hints

npm package and `ui-foundation-backend` 4.120.0 (the backend is unchanged
apart from its version). Additive: new optional props and kinds, new
exports. A screen that passes none of them is drawn as before, except
that inline-edited badges in a record header now keep their pencil's
room at rest (below).

- **A yes/no in the facts rail**: `EntityView` facts take
  `kind: 'switch'`, `{ checked, onCheckedChange, on?, off?, disabled? }`.
  A switch on the value's line named by the fact's label, toggled by a
  click, Space or Enter. Return the save's promise from
  `onCheckedChange` and the switch shows the new state, busy, until it
  settles, going back if it rejects. `on`/`off` words after it keep the
  room of the longer one, so toggling or hovering moves nothing. Drawn
  the same in Details where the rail folds on a phone; printed as its
  word (or Yes/No). An `edit` on a switch fact is ignored: the switch is
  its own editor.
- **Links on `OverviewPage`**: `links={[{ label, href, icon? }]}` (type
  `OverviewLink`) draws one section after the parts, under a "Links"
  heading (`linksTitle`). Each link opens in a new tab with the
  external-link mark and says so to a screen reader; in a row from
  48rem, one per 44px line on a phone. None draws nothing.
- **`ListHeader description`**: one short muted line under the title. It
  wraps in the header's width (`contain-inline-size`), so it never
  widens a framed DataTable's shared header width (`pageHeader`); on a
  phone it sits under the title and its buttons.
- **Hints on header buttons**: `ListHeader`'s `secondaryAction` takes
  `hint` ("12 searches left"), a caption line under the button that
  describes it; the buttons stay level. On a phone it's under the words
  of ⋯'s first item. A record header's own buttons take the same line
  with the new **`ActionHint`** export:
  `<ActionHint hint="12 searches left"><Button>Search</Button></ActionHint>`.
  EntityView's header lines its actions up by their tops while one has
  a hint.
- **A tip and an action on a strip value**: `KeyStat` takes `info` (a
  tooltip on an info button after the value, a caption line under it on
  a touch screen, read with the value by a screen reader) and `action`
  (a small button under the value, `KeyStatAction`, the same shape as a
  rail fact's). Named `info`, not `hint`: a stat's `hint` already is its
  caption line ("of 12") and stays so. Both are there at rest, so
  hovering moves nothing.
- **Inline-edited header badges hold still**: an inline `EditableValue`
  in `EntityView`'s `badges` keeps its pencil's room at rest, as a strip
  value has since 4.115, so hovering one no longer moves the badges after
  it or wraps the line. The badges sit a little further apart at rest.
  Nothing to do; a badge that must not keep the room can pass
  `keepPencilRoom={false}`.
- Specs: `e2e/record-extras.spec.ts`, `e2e/list-header-description.spec.ts`,
  `e2e/overview-links.spec.ts`, with axe in both themes at desktop and
  phone widths. The badge and framed-width checks fail with the change
  removed. New fixtures: `app/EntityView` Record extras, `app/ListHeader`
  Description and hint, `app/OverviewPage` Links.

## 4.119.0 — Repeats without times, and the day weeks start on (WKST)

npm package and `ui-foundation-backend` 4.119.0. Additive: new optional
props and options, new exports, and one more rule part both sides
accept. Every rule an app stores today, and every screen that doesn't
pass the new props, behaves exactly as before.

- **`RecurrenceField times={false}`**, for a record whose times are its
  own fields (a calendar event's start and end). The preview lists the
  next five *dates*, from today on ("Sun, Nov 15"; no "at 12:00 AM"); the
  label and the phrase box leave the times out; the placeholder is
  "every 2nd tue"; and "at 9am" typed is refused ("The times are set on
  their own here: leave out “at …”."). The value still carries `times`,
  since the schema needs one: the value's, else `defaultTimes` (09:00
  when not given). `inPlace.recurrence({ times: false })` passes it on,
  and its value at rest has no times either.
- **WKST, the day a week starts on**, in `Recurrence`'s rule, on both
  sides. `parseRule`/`formatRule` and `parse_rule`/`format_rule` read it
  (any of MO to SU; anything else is refused), store it last, and leave
  out `WKST=MO`, the default. The days honour it the way python-dateutil
  and `rrule` do; it moves only an every-N-weeks rule with BYDAY. From
  Wednesday 2026-11-04, `FREQ=WEEKLY;INTERVAL=2;BYDAY=SU,WE;WKST=SU`
  next falls on Sunday the 15th; without WKST on the 8th.
  `weekStartMatters(parts)` / `week_start_matters(parts)` say whether a
  rule's WKST can move a day. `RuleParts` gains an optional `weekStart`
  (Monday 0 to Sunday 6, null for Monday; `week_start` in Python).
- **`RecurrenceField weekStart="SU"`** (any `WeekdayCode`; Monday when
  left out): every weekly rule its presets and box build gets `WKST=SU`
  ("every other week on sun and wed" → `…;BYDAY=WE,SU;WKST=SU`), and a
  stored weekly rule with or without WKST keeps its preset pressed. Typed,
  "weeks start sun" (or "week starts on mon") sets it for one rule. Where
  a rule's week start matters and differs from the field's, the box and
  the label say so ("…, weeks start mon"); a week's days are listed from
  its first ("on Sun and Wed"). `inPlace.recurrence({ weekStart })`,
  `parseRecurrencePhrase`'s `weekStart` and `readTimes`,
  `recurrencePhrase(value, today, { times, weekStart })`, and
  `formatRecurrence`'s `weekStart` are the same options for an app's own
  code; `formatOccurrence(…, { time: false })` is a date alone.
- **Contract**: `Recurrence.rule`'s `pattern` in `openapi/foundation.yaml`
  allows WKST. `check-contract` still accepts an app's copy with the 4.95
  pattern (listed under the new `x-earlier-patterns`, which it ignores
  when comparing), so no app has to touch its spec to upgrade.
- **Tests**: 8 WKST cases in the shared `recurrence-cases.json` (DST, a
  count, `every!`, Saturday and Sunday starts), and a new
  `recurrence-shapes.json`: 174 rule shapes without WKST, with the days
  each gave before this release and the days with `WKST=SU` from
  dateutil. Both suites check every shape: unchanged without WKST, the
  same with `WKST=MO`, the same as dateutil with `WKST=SU`, and moved only
  where `weekStartMatters`. Without WKST the backend now passes Monday to
  dateutil explicitly, whose own default follows `calendar.firstweekday()`.
- A new fixture, `app/RecurrenceField` Dates only, with its spec and
  axe in both themes.
- Docs: reminders.md "Repeating reminders" (week start; a record whose
  times are its own), add-an-entity.md (a `recurrence` field),
  entity-plan-template.md, cell-patterns.md 27.

**App steps:** bump to `^4.119.0` (and `ui-foundation-backend==4.119.0`)
and run `npx ui-foundation sync` (the docs change). Nothing else is
needed; nothing changes until an app opts in:

- *Dates only:* pass `times={false}` to `RecurrenceField` (and
  `times: false` to `inPlace.recurrence`), and `defaultTimes={['00:00']}`
  if the stored time should be midnight. In a list, use
  `formatRecurrence(value, { times: false })` and
  `formatOccurrence(next, zone, { time: false })`.
- *Weeks from Sunday:* pass `weekStart="SU"` to `RecurrenceField` and
  `inPlace.recurrence`, and `{ weekStart: 'SU' }` to `formatRecurrence`
  in a Repeats cell. Copy the new `Recurrence` schema from
  `node_modules/@tristan2828/ui-foundation/openapi/foundation.yaml` into
  `openapi.yaml` (its `rule` pattern now allows WKST, so the app's mocks
  and spec accept the rules it stores), and run `npm run gen:api`. Rules
  already stored without WKST keep counting weeks from Monday; to count
  an existing every-N-weeks rule from Sunday, append `;WKST=SU` to it in
  a migration of the app's own (it can move that rule's days).

## 4.118.0 — A deploy shows on the next launch

`ui-foundation-backend` and npm package 4.118.0 (no npm package change).
`foundation_backend.spa.SPAStaticFiles` now sends `Cache-Control` on
every file it serves. Until now it sent none, so a browser guessed how
long to keep each file. Safari on an iPhone could keep an old
`index.html`, naming the old build's assets, until the site's data was
cleared, so a deploy didn't show on the phone.

- **`index.html` is `no-cache`**, also when it answers a client route
  (`/widgets/3`, `/login`). The browser keeps it but asks the server
  before every use; an unchanged page is a 304 by ETag, so a launch costs
  one small request.
- **Vite's hashed files under `/assets/` are `public, max-age=31536000,
  immutable`.** Their names change whenever their content does, so the
  browser never asks again.
- **Every other file is `no-cache`**: `manifest.webmanifest`,
  `push-sw.js`, the icons, `favicon.svg`, `build-info.json`, anything in
  `public/`. Their names don't change between builds.
- **Never cached as immutable:** a missing file (its 404 has no
  `Cache-Control`, under `/assets/` too) and `index.html` answering a
  path under `/assets/`. API routes and anything else not served by the
  SPA mount are untouched.
- No service worker change was needed: `pwa()`'s `push-sw.js` has no
  fetch handler and caches nothing.

**App step:** bump `ui-foundation-backend==4.118.0` in
`backend/pyproject.toml` (and the npm package with it, as usual). An app
whose `app/spa.py` re-exports the package's `SPAStaticFiles` and whose
`main.py` mounts it (every app since 4.25) needs nothing else. An app
that changed Vite's `build.assetsDir` gets `no-cache` for its hashed
files too (safe, just not kept for a year). If a CDN or proxy sits in
front (Cloudflare, say), make sure it respects the origin's
`Cache-Control` for `/` and the root files rather than caching HTML on
its own rules (`docs/deploy.md` "Caching and a deploy that doesn't
show"). A phone that already holds an old `index.html` with a guessed
lifetime may keep it until that guess runs out, after the first deploy
with this release; from then on every deploy shows on the next launch.

## 4.117.0 — A rating in the facts rail; a second button beside New

npm package and `ui-foundation-backend` 4.117.0 (no backend change).
Additive: a new fact kind, a new optional `ListHeader` prop, and new
exports `RatingScore`, `RatingScoreGlyph`,
`RatingScoreProps`, `EntityViewFactRatingLook` and
`ListHeaderSecondaryAction`. (4.116.0 is held by another open PR.)

**A rating fact** (`EntityView factsRail`, its `facts` sections):
`{ label, kind: 'rating', value, max?, look?, word? }` draws a rating the
way a list's cells do, not as "4 of 5" text: `stars` (the default) or
`hearts` for a score out of `max` (5), and `bar` for a quality level
(`StepBar`, with its `word`). It is one image named "4 of 5" ("High, 4 of
5" with a word); `null` reads its `emptyLabel`. It's edited in place like
any fact (`edit`, usually `inPlace.select` over the scores), drawn the
same in Details where the rail folds on a phone, and its glyphs have a
fixed size, so a hover moves nothing (4.115's rule).

**`RatingScore`**, the score's glyphs for a table cell or a card too
(cell pattern 9): `max` stars or hearts, the first `value` filled in
`foreground`, the rest outlined in `muted-foreground` (3:1 in both
themes).

**`ListHeader secondaryAction`** (and so a framed `DataTable`'s
`pageHeader`): `{ label, icon?, onClick | to, disabled? }`, one outline
button just before New, for a list's second most common action ("Refresh
Now", "Add from Catalog"). New stays the primary. On a phone it folds
into ⋯ as the menu's first item; with nothing else in the menu, ⋯ shows
on a phone for it alone.

`e2e/facts-rail-rating.spec.ts` covers each look's glyphs and names, the
empty state, editing in place, hover at 1440 and 375, the phone's
Details, axe in both themes and the empty glyph's 3:1;
`e2e/list-header-secondary.spec.ts` its place beside New, disabled while
it runs, the fold into ⋯ on a phone, and axe in both themes at both
widths and with the phone's menu open. Both fail with the feature broken.

**Upgrading:** nothing required. A rating shown as text in the rail can
become a `rating` fact; an extra action in ⋯ that a list uses all the
time can become its `secondaryAction`.


## 4.115.0 — The record's status tops the facts rail; the strip holds still

npm package and `ui-foundation-backend` 4.115.0 (no backend change).
Additive: new optional props on `EntityViewFact` and `EditableValue`, and
new type exports `EntityViewFactAction` and `EntityViewFactBadge`.

**The facts rail** (`EntityView factsRail`, its `facts` sections):

- `recordStatus: true` on a fact draws it first, at the top of the rail,
  whatever its place in `facts` and its section's among the rail's (and
  first in Details where the rail folds on a phone). The standard: a
  record's status is the first fact at the top of the right rail, edited
  in place there; a status that changes only through an action stays
  read-only, with the action as a small button under it and a tooltip
  saying why.
- `action: { label, icon?, onClick? | render? }`: a small button under the
  fact's value. `render` is given that button, so an app's own action (one
  that opens its dialog) can use it as the trigger:
  `render: (button) => <CloseRecord trigger={button} />`. 44px tall on a
  touch screen; drawn in the rail and in Details alike.
- `hint`: a few words on the value (why it can't be edited here), in a
  tooltip on an info button after it, on hover and keyboard focus, and
  read with the button by a screen reader. On a touch screen the words
  are a caption line under the value instead.
- `badges` items may be `{ label, icon }`: the icon (a component or a
  node) before the label, in the muted tone. Plain strings still work.

**`KeyStats` no longer moves on hover.** An inline `EditableValue` took
its pencil's 28px only on hover or focus (4.102), so in the strip's
wrapping row the values after it moved along and a nearly full row
wrapped: the hovered value slid out from under the mouse, and on a phone
a click on one value opened the next. Inside a `KeyStats` an inline value
now keeps its pencil's room at rest, as table cells and the title do.
`keepPencilRoom` is now a public prop of `EditableValue`, for an app's own
wrapping row of inline values.

`e2e/facts-rail-status.spec.ts` covers the order, the action's dialog, the
hint by keyboard, hover and touch, the badge icons, axe in both themes, and
hovers each strip value then clicks where the mouse rests, at 1440 and
375 (it fails without the fix).

**Upgrading:** nothing required. To follow the status standard, mark the
status fact `recordStatus: true`; for one changed only by an action, drop
its `edit` and give it `hint` and `action` (the app's own action through
`render`). An app that worked around the strip's reflow can remove that.


## 4.114.0 — Mock mode's boot survives a restarted service worker

npm package and `ui-foundation-backend` 4.114.0 (no backend change).
Additive: a new export, `startMockWorker` (and `MOCK_PROBE_PATH`), from
`@tristan2828/ui-foundation/mocks`.

In mock mode an app's first requests could go to the network instead of
the mocks: no `main`, and queries such as `["auth","me"]` with undefined
data, seen as flaky accessibility runs on navigation pages. MSW's service
worker mocks only for the pages in an in-memory list, which a page joins
during `worker.start()`. A worker the browser stops and starts again
(under load, at any time) has forgotten the list and passes every request
through.

`startMockWorker(worker, options?)` is the whole boot: `worker.start()`
(unhandled requests bypassed unless `options` say otherwise), a bounded
wait for the page to be controlled, then a probe request that only a
runtime handler answers. Until it comes back mocked the page joins the
worker's list again (`MOCK_ACTIVATE`), up to 20 tries, with a console
error if it never does. The probe's handler is then cleared and the worker
exposed for Playwright as `exposeMswForE2E` did. The template's
`src/main.tsx` uses it; `e2e/msw-boot.spec.ts` forces the failure by
holding the first fetch and stopping every service worker over CDP (it
fails without the probe).

**Upgrading:** in `src/main.tsx`, replace

```ts
await worker.start({ onUnhandledRequest: 'bypass' })
const { exposeMswForE2E } = await import('@tristan2828/ui-foundation/mocks')
exposeMswForE2E(worker)
```

(and any controller wait of the app's own) with

```ts
const { startMockWorker } = await import('@tristan2828/ui-foundation/mocks')
await startMockWorker(worker)
```

Copying `template/e2e/msw-boot.spec.ts` is optional; its assertion that the
home page shows "Get Started" is the template's, so use one of the app's
own.


## 4.113.0 — Nav counts on a phone

npm package and `ui-foundation-backend` 4.113.0 (no backend change).
Additive: no prop is added, removed or renamed. A nav entry's `count`
already shows in the sidebar and as a dot on the icon rail; it now
shows on a phone too.

- **The bottom bar shows counts.** A bar item gets a small badge on its
  icon, in `--primary`, ringed in the bar's background. A page on the bar
  (`{ to }`) takes its nav entry's `count`. A section (`{ group }`) takes
  the sum of its entries' counts, their pages' included. The badge uses
  their `countLabel` when they all share one; otherwise the number is
  read alone.
- **The phone's sheets show counts.** A tile has its count in the
  corner, as the sidebar's tiles do; the pages under the tiles have
  theirs too. A list sheet's links have theirs at the end, as the
  sidebar's list does.
- **Same rules everywhere.** Nothing shows at 0, below it, or while the
  count is still loading (`undefined`). Past 99 it reads "99+"; the
  screen-reader name keeps the real number. The sidebar and its tiles now
  cap at "99+" too.
- **Named for screen readers.** A counted bar item, tile or sheet link is
  named "News, 7 new" (`countLabel` after the number), and a section's
  bar item "Every day, 7 new". An item with no count keeps its plain
  label.
- Bar items and tiles stay 44px targets at 375 wide. Axe passes in both
  themes and every palette with the bar and a sheet open
  (`e2e/app-shell-phone-counts.spec.ts`).

**App step:** none. Counts an app already passes on its nav entries show
up on the phone. A phone e2e spec that found a bar item or sheet tile by
its exact name (`{ name: 'News', exact: true }`) now needs the count in
it ("News, 7 new"), or a non-exact match.

## 4.112.0 — Beside the facts rail, the cards fill the column

npm package and `ui-foundation-backend` 4.112.0 (no backend change). A
look change only: no prop, export or synced file an app relies on
changes.

- **The record's cards reach the rail.** With `factsRail` drawn (a
  laptop's page), the Details tab kept its 42rem reading width, so its
  cards stopped well short of the rail while the tab bar above them ran
  up to it. Now the open tab's cards fill the column up to the rail's
  gap, the same width as the tab bar. The page as a whole keeps its cap
  (the 56rem column plus the 300px rail), so long text never runs wider
  than the column already allowed.
- **A compact label column beside the rail.** Fields rows in that column
  (Details' cards, and cards before the tabs) give the label a fixed
  10rem instead of up to 12rem of a narrower card, so values that wrapped
  onto two lines read on one. Below `sm`, or in a card under 24rem, the
  label sits above its value as before.
- **Unchanged:** a record without `factsRail`, or where the rail folds
  back into Details (a phone, a narrow dialog), and the `rail` and
  `column` layouts. A tab's own side column of facts keeps its narrow
  rows.

**App steps:** none.

## 4.111.0 — The open tab plainly marked, and fact lists

npm package and `ui-foundation-backend` 4.111.0 (no backend change).
Additive: a new `FactList` and `FactListItem`, and a `list` fact kind;
the open tab's look changes for every app. Nothing is removed or
renamed.

- **The open record tab is plainly marked.** On a record (`EntityView`'s
  3B tabs) the selected tab was only a slightly coloured name over a
  line, hard to pick out under a dark palette. Now its name is bold in
  `--primary-text` over a 3px `primary` line, with a primary tint behind
  it (`bg-primary/12`, as on a picked `ChoiceButtons` option). The others
  stay semibold and muted. Every tab is as wide as its bold name, so
  choosing one moves none. The bold copy that holds the width is hidden
  and isn't part of the tab's text or accessible name. A stuck bar looks
  the same.
- **Line tabs match it.** The open tab in a `TabsList variant="line"`
  (a page's sub-navigation) now has the same 3px line and tint, and its
  name is semibold in `--primary-text`. A closed one is medium weight in
  `--muted-foreground`. This holds in both themes and every palette.
- **Several items in one fact are marked apart: `FactList`.** A fact row
  that listed several linked records with long titles ran them together,
  each wrapped title stacked on the next. The new exported `FactList` and
  `FactListItem` fix that:
  - each item leads with its kind's icon (the record standard's 4I,
    `icon`) or a neutral bullet, in the muted colour;
  - a wrapped line starts after the mark (a hanging indent);
  - the items have 6px between them.

  EntityView facts gain a `list` kind that draws one: `{ label:
  'Related', kind: 'list', items: [{ name, to, icon }] }`. An item with
  `to` links within the app, one with `href` opens outside it in a new
  tab, and one with neither is plain words. An empty list shows the
  fact's empty label. An app's own box of several things (its links box,
  a box of tasks) uses `FactList` directly.
- New harness story: `app/FactList` "Links box". It's a record with a
  Related row of long linked titles with kind icons, a For row with a
  bullet, an empty From row, and a Tasks box drawn with `FactList`.
- Tests:
  - `e2e/record-tabs.spec.ts`: the open record tab is bold on the tint
    over the 3px line; the others are semibold with no tint; a tab is as
    wide open as closed; its accessible name and text hold its name once.
  - `e2e/page-tabs-status.spec.ts`: in light, dark and every palette, the
    open line tab has a 3px line and the tint and is semibold, and the
    closed ones are medium with no tint.
  - `e2e/fact-list.spec.ts`: each item is marked (an icon or a bullet,
    hidden from screen readers); the mark sits on the first line; a
    wrapped title's lines start after it; there's room between items; the
    empty label shows; an app's own list is named by its `aria-label`.
    With the gap and the hanging indent taken out, it fails.
  - `fixtures-visual.spec.ts` gains the Links box: axe and token-only
    colours in both themes and every palette, and its icons in the 3:1
    glyph check.
  - The markup tests that read tab names strip the name's span.
- Docs: design-language.md "A record's tabs, mark and facts" and "The
  theme colour as text" (synced).

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.111.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.111.0` in `backend/`.
2. Nothing to change for the tabs. Look over a record's tabs and a page
   with line tabs. Update specs that check the open tab:
   - the open record tab's weight is now 700, not 600;
   - the open line tab is semibold on the tint.

   A spec that reads a record tab's `textContent` still gets its name
   once.
3. Move every box in a record that lists several things (its links box,
   a box of tasks, notes that came up, records touched) onto `FactList`:
   - draw each item as a `FactListItem` inside a `FactList`;
   - give each item its kind's icon where the box's items have kinds
     (`icon={MessageSquareIcon}`), and leave it out where they don't (a
     bullet);
   - drop the box's own `<ul>` spacing and markers.

   A facts section's row of several records can be a `list` fact instead
   (`{ label: 'Related', kind: 'list', items }`).

## 4.110.0 — Line tabs in the theme colour, done and ended colours, and a date filter a view fills

npm package and `ui-foundation-backend` 4.110.0 (no backend change).
Additive: new tokens, a new `FilterDate` control and date-filter
helpers; two looks change for every app (line tabs, done and ended).
Nothing is removed or renamed.

- **Line tabs open in the theme colour.** `TabsList variant="line"`, a
  page's sub-navigation (a row of tabs under a small section heading),
  drew the open tab's underline in the text colour. Now its line is
  `bg-primary` and its name `--primary-text`, the way `EntityView`'s
  record tabs (4.105) draw theirs, in both themes and every palette
  (under graphite-periwinkle: the periwinkle accent line and its light
  shade for the name); a closed one is `--muted-foreground`, as a
  record's are. The pill look (`TabsList`'s default) keeps its open tab in
  `--foreground`; its closed tabs are the text at 75% (shadcn's 60%
  measured 3.45:1 on Palm LCD's raised surface, found by the new story).
  Inside the package `EntityView` is the only line tab list, and already
  drew this; the template has none.
- **`done` and `ended` have colours of their own.** `STATUS_KIND_TONES`
  drew both in `text-muted-foreground`, so Done, Cancelled, Retired,
  Declined and Stopped looked grey, like something disabled. Now done is
  a teal (`text-status-done-text`), a hue away from active's green, and
  ended a soft rose (`text-status-ended-text`), a hue away from
  attention's red. New tokens `--status-done-text` and
  `--status-ended-text` in light, dark, the four dark palettes and Palm
  LCD, and in the print override; every value clears 4.5:1 as text on
  the page, a card and a raised surface (the ratios are beside them in
  `theme.css`). `StatusMark`, `ChoiceButtons` and `OptionSelect` all pick
  them up from the one map.
- **A date filter a view fills: `FilterDate`.** The filter bar had no
  date control, so a view whose rule is a date ("Upcoming", "Overdue")
  had nothing to fill. `FilterDate` names itself like `FilterSelect`
  ("Any due date", "Due: Before today") and offers Before today, Today,
  From today (`presets` picks which) and Between dates, which shows a
  From and a To day beside it. Its value is one string in the URL
  (`before-today`, `today`, `from-today`, `2026-11-01..2026-11-30`, an
  end left out when open), so it's a plain single-value filter in
  `useTableUrlState` and a view sets it in `filters`; picking a preset by
  hand presses the view it equals. New helpers in the package root:
  `resolveDateFilter(value, today?)` (the inclusive days for the query:
  `{ to: yesterday }`, `{ from: today }`, `{ from, to }`, or null),
  `dateFilterText(value)` (its chip's words, "Before today", "Nov 1, 2026
  – Nov 30, 2026"), `dateFilterKeeps(value, day)` (a mock or a list
  filtered in the browser), `parseDateFilter`, `dateRangeValue`,
  `DATE_FILTER_PRESETS`, `DATE_FILTER_PRESET_LABELS`.
- New harness stories: `ui/Tabs` (the line look under a section heading
  and the pill look), `app/DataTable tools` "Date Views" and "Date Views
  Overdue" (a list whose Upcoming and Overdue views fill the Due filter,
  today fixed at Nov 13, 2026).
- Tests: `tests/date-filter.test.ts` (parsing, ranges, the presets
  against today across a month and a year, the chip's words, a view that
  sets one is on while it holds); `tests/record-standard.test.tsx` (every
  kind's tone a `*-text` token); `e2e/page-tabs-status.spec.ts` (in light,
  dark and every palette: the open line tab's name is `--primary-text`
  and its line `--primary`, the closed ones' line hidden, the pill look's
  open tab `--foreground`; done and ended are their tokens and differ
  from muted, success, destructive, warning and info. Putting the line
  back to `bg-foreground` and done back to muted fails 13 of its 15);
  `e2e/date-filter.spec.ts` (Overdue fills the filter with its chip and
  "Filters, 1 active", removing the chip clears it and lets the pill go,
  Upcoming keeps today on, a shared `?due=before-today` presses Overdue,
  a preset picked by hand presses its view, Between dates writes
  `?due=2026-11-14..2026-11-30` and presses none, axe with the panel and
  range open in light, dark, graphite-periwinkle and Palm LCD);
  `fixtures-visual.spec.ts` gains `ui-tabs` as a primitive and both date
  stories as composites (axe and token-only colours in both themes and
  every palette; the status-mark, choice and select glyphs re-measured at
  3:1 with the new colours).
- Docs: design-language.md "Status marks" and "The theme colour as
  text", cell-patterns.md "A date filter" (synced); consuming.md "A date
  filter a view fills (4.110)".

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.110.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.110.0` in `backend/`.
2. Nothing to change for the tabs or the status colours. Look over a page
   with line tabs (its open tab is now in the theme colour) and a list or
   record with a done or ended status. A spec that expected the open line
   tab in `--foreground`, or a done or ended mark in
   `--muted-foreground`, expects `--primary-text`, or
   `--status-done-text` and `--status-ended-text`.
3. For each list whose view is a date (consuming.md "A date filter a
   view fills (4.110)"): add the date field to the hook's filter names,
   put `FilterDate` in the bar with its chip, set the view's `filters` to
   the preset (`{ due: 'before-today' }`) in place of a `rule`, and build
   the query's bounds with `resolveDateFilter`. Old links with the rule's
   flag (`?overdue=true`) keep working while the server reads it; drop
   the flag from the server once no view writes it.

## 4.109.0 — A narrow filter keeps its height, and status kinds on OptionSelect

npm package and `ui-foundation-backend` 4.109.0 (no backend change).
A fix and an additive option: `OptionSelectOption` gains optional `kind`
and `icon`; nothing is removed or renamed.

- **`MultiChoice` with a summary stays one line.** A toolbar filter with
  `label` and a pick draws "Status: Active +1" and its text box. The box
  kept its `min-w-16` (the rule that shrinks it only saw chips), so in a
  narrow trigger (192px) the box wrapped and the control grew from 36px to
  55px, taller than the inputs beside it. Now, while the summary shows,
  the row doesn't wrap, the text box takes no room until it's focused,
  and a long summary truncates with an ellipsis. Every list filter picks
  it up.
- **`OptionSelect` draws status kinds.** Its options take ChoiceButtons'
  `kind` and `icon` (4.105): `{ value: 'stuck', label: 'Stuck', kind:
  'attention' }` draws the kind's icon in its colour (`STATUS_KIND_TONES`,
  as `StatusMark`) before the words, on the trigger and on each item in
  the list, so a status of five or more reads like one of four drawn as
  buttons. `icon` overrides the kind's icon; an `icon` with no `kind`
  stays uncoloured. `inPlace.select` passes them through, so its select
  look draws them too. A highlighted item takes the list's highlight
  colour, icon and all. ChoiceButtons and OptionSelect share one icon
  component, so the two stay the same.
- Tests: `tests/form-controls.test.tsx` (the trigger's icon, its kind and
  colour class; none without a kind or for "Not set"; the same class as
  ChoiceButtons'); `e2e/form-controls.spec.ts` (the new `app/FormControls`
  "Narrow filters" story: the 192px MultiChoice as tall as the Input
  beside it, unfocused and focused, its summary cut off; it fails on
  4.108.0 at 55px against 36px. The "Status selects" story: each kind's
  icon colour on the trigger and in the open list, and a plain icon in the
  words' colour); both stories in `fixtures-visual.spec.ts`, axe and
  token-only colours in light, dark and every palette, and the select's
  glyphs (closed and its list open) at 3:1 in each.
- Docs: add-an-entity.md "A status" (synced).

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.109.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.109.0` in `backend/`.
2. Nothing to change for the filter fix; check a list's toolbar with a
   multi-choice filter picked stays one line.
3. Optional: give a status `OptionSelect` (or `inPlace.select`) of five or
   more options each option's `kind`, from the same status-to-kind map its
   `StatusMark` and `ChoiceButtons` use. Where its `render` draws a
   `StatusMark`, drop that `render` (or make it the word alone), or the
   option shows two icons.

## 4.108.0 — The facts rail lines up with the body, not the strip

npm package and `ui-foundation-backend` 4.108.0 (no backend change). A
layout fix to 4.106.0's `factsRail`; no prop or export changes.

4.106.0 drew the record's key-number strip (`strip`, a `KeyStats`) inside
the rail's left column, so the rail's top lined up with the strip and the
facts sat beside the record's numbers rather than its content. Now:

- **The strip is above, at full width**, as it is without the rail.
- **The rail starts level with the first content under the strip.** With
  tabs first, that is the open tab's first section: the rail sits beside
  the tab's content, not beside the tab bar, and the bar keeps to the
  column. With cards before the tabs, or no tabs, it's the first card.
- On a phone (or anywhere under 60rem) nothing changes: the facts are in
  Details as before.
- Tests: `e2e/facts-rail.spec.ts` measures the rail's top against the
  open tab's first section (on the first tab and another) and, in the new
  `app/EntityView` "Facts rail, no tabs" story, against the first card,
  each within 2px, with the strip above and as wide as both; axe in light,
  dark and a palette for both stories, and the new story in
  `fixtures-visual.spec.ts`. The alignment checks failed on 4.107.0's
  layout.

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.108.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.108.0` in `backend/`. Nothing to
   change; `factsRail` views pick it up.

## 4.107.0 — Sign In Again when a proxy's sign-in lapses

npm package and `ui-foundation-backend` 4.107.0 (no backend change).
Additive: a new `AppError` kind and a new gateway export; the error
envelopes and `check-contract` are unchanged.

An app behind an identity-aware proxy with its own sign-in (Cloudflare
Access is the usual one) can outlive that sign-in: once the proxy's
session lapses, the app's requests get the proxy's login page or a
redirect instead of JSON. That surfaced as a parse failure, a "Connection
problem" or a screen of garbage. Now:

- **`AppError` kind `proxy_auth`** ("Your sign-in has expired. Reload the
  page to sign in again."). `safeFetch` throws it before a gateway module
  sees the response, for a page (`text/html`) on a 2xx, 401 or 403, a 401
  or 403 whose body isn't JSON, a redirect not followed (an opaque
  redirect) and a redirect followed to another origin. The app's own
  answers are what they were: a JSON 401 is still `auth`, and a 404, 422,
  429 or 5xx, JSON or not, is still what `toAppError` makes it.
- **What a request sends.** `safeFetch` adds `Accept: application/json`
  and `X-Requested-With: XMLHttpRequest` unless the module set its own,
  so a proxy that can answers a script with a 401 (Cloudflare Access
  does for `X-Requested-With`). It no longer follows redirects
  (`redirect: "manual"`), so a proxy's redirect to a login page on
  another origin is named rather than failing as a network error; a
  module that relies on a redirect passes `redirect: "follow"`. No
  endpoint in the foundation's or the template's contract redirects.
- **The screens.** `ErrorState` (so every `DataTable`, `EntityView`,
  `WidgetCard`, `Board`, `FillInQueue`, and the shell's own session
  check) and `ModuleCard` show "Sign-in expired" with **Sign In Again**,
  which reloads the whole page so the proxy's sign-in runs, in place of
  any retry. The query client doesn't retry it and error reporting
  doesn't send it.
- `GET /environment` (the data banner) reads a page there as "not
  served", as it did: a dev server's `index.html` looks the same.
- **Fix:** the full-size `ErrorState`'s icon is `--destructive-text`, as
  the compact one's already was. Plain `--destructive` measured 2.74:1 in
  four palettes once the glyph check first covered it.
- New export: `proxyAuthError()` from `@tristan2828/ui-foundation/gateway`,
  the error itself, for an app's mocks and screen tests.
- Tests: gateway tests for HTML on a 200, 401 and 403, a bare 401/403, a
  redirect to another origin and an opaque redirect, and every JSON error
  kind unchanged (`tests/gateway/proxy-auth.test.ts`); `ErrorState` by
  kind; `e2e/error-state.spec.ts` presses Sign In Again (full size, in a
  widget, on a module card) and sees the page load again; the new
  `app/ErrorState` "Sign In Again" story under axe in both themes, the
  token check and the glyph check. Each failed with its change taken out.
- Docs: `add-an-entity.md` "Behind a sign-in proxy" (synced), the
  template's `docs/deploy.md` "Behind a sign-in proxy".

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.107.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.107.0` in `backend/`. That is the
   whole adoption: the gateway modules, contract and contract tests stay
   as they are, since the proxy's answers aren't part of the app's
   contract.
2. Code that maps every `AppError['kind']` (a `Record<AppError['kind'],
   …>`, an exhaustive `switch`) gets a `proxy_auth` entry; `tsc` points
   at each. A screen with its own error UI (not `ErrorState`) offers a
   reload for it: `if (error.kind === 'proxy_auth') window.location.reload()`.
3. A gateway module whose endpoint answers with a redirect it meant to be
   followed passes `redirect: "follow"` to `safeFetch`.

## 4.106.0 — A short-facts rail beside a record's tabs, and a list's header as wide as its table

npm package and `ui-foundation-backend` 4.106.0 (no backend change).
Additive: both are opt-in, and a record or list that doesn't ask looks as
it did.

The developer's picks from the record and list layout round: A1 (a rail
of short facts beside the tabs, so a record page on a laptop doesn't end
900px in) and C3 (a list's header only as wide as its framed table).

- **The facts rail (A1)**: `EntityView factsRail`. Where the view has
  60rem (a laptop's page, a record dialog), its sections of short facts
  sit in a 300px column beside the strip and the tabs, top-aligned with
  the strip, rows side by side.
  - A rail section is a new section shape, `facts`, whose entries are
    typed kinds, never free markup: `status` (its StatusMark), `text` (a
    date, a number, a name: one line, cut with its whole text on hover),
    `badges`, `count` (optionally a link), `link` (external), and
    `record`, a link to another record that must say `short: true`.
    Records with long titles (a list of discussions, a log's entries)
    can't go in the rail; they stay a tab. tsc refuses markup, and a
    record link that isn't marked short.
  - What's in the rail isn't repeated in Details; a Details tab left with
    nothing isn't drawn. Under 60rem (a phone) the facts are back in
    Details as rows. The width is measured on the view's parent before
    paint and on resize, so nothing flashes.
  - `factsRailLabel` names its landmark (default "<title> facts").
  - New exports: `EntityViewFact`, `EntityViewFactValue`.
- **A list's header as wide as its table (C3)**: `DataTable pageHeader`.
  Pass the ListHeader there. In the framed look with `width="content"`
  the header, the views and the card are one box as wide as the table
  (CSS `fit-content`, nothing measured), so ⋯ and New end on the card's
  right edge above a short table. `width="full"`, a table as wide as the
  page and the phone's row list look as before. A ListHeader left
  outside spans the page as before.
- Fixtures: `app/EntityView` "Facts rail" and "Facts rail, nothing
  else"; `app/DataTable tools` "Header at the table edge" (and ", wide").
  Specs: `e2e/facts-rail.spec.ts` (beside the strip at 1440 and 1920,
  not repeated in Details, no Details tab when all fits, each kind, the
  phone, a resize, axe in light, dark and graphite-periwinkle),
  `e2e/list-header-width.spec.ts` (New on the card's edge at 1440 and
  1920 on a narrow and a wide table, the phone, axe), and
  `tests/facts-rail.test.tsx` (each kind, empties, Details without a
  measured width, the type rule). The new stories under axe in both
  themes and every palette, the token check and the glyph check. Each
  layout check failed with its fix taken out.

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.106.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.106.0` in `backend/`.
2. **A record with short facts** (consuming.md "A record's facts rail
   (4.106)"): turn its facts section from `fields` into `facts`, one kind
   per fact, and add `factsRail` to the view. A fact that's a sentence
   (a closing condition, a reason) stays a `fields` section placed
   `rail`: it remains in Details. A linked record with a short name (a
   provider) is `{ kind: 'record', name, to, short: true }`; linked
   records with long titles (discussions, care events) stay in their
   tab.
3. **A list page with the framed table**: move its `<ListHeader … />`
   into the table as `pageHeader={<ListHeader … />}`. Nothing else
   changes; on a phone it's where it was.
4. Specs: at a laptop width the facts are in the rail (`getByRole(
   'complementary', { name: '<title> facts' })`) and Details may be gone;
   a spec that opened Details for a fact reads it in the rail instead,
   or sets a phone width.

## 4.105.0 — Review fixes: a clear open tab and pick, status choices, and views that fill the filters

npm package and `ui-foundation-backend` 4.105.0 (no backend change).
Additive: every new prop and option is optional. Looks change for every
app without a code change (the open tab, a picked choice, the column
header row, the ⋯ menu, the card dialog's strip); the views behaviour
changes only for a list that passes the new `defaultView` or `rule`.

The first module reviewed on the new looks (4.98 to 4.104) asked for:

- **The open record tab stands out** (3B). Its name is in the theme
  colour, the new `--primary-text` token (`text-primary-text`), over its
  3px primary line; the other tabs stay muted. `--primary-text` is the
  primary as small text: the primary itself in the light and dark
  themes, each dark palette's accent light, Palm LCD's ink.
- **A picked `ChoiceButtons` option is obvious**: a primary-tinted fill
  (`bg-primary/12`), a primary border and its word in `--primary-text`,
  in place of a grey tint.
- **Options with icons and status kinds.** `ChoiceButtonsOption` (and
  `InPlaceOption`, so `inPlace.choice` too) takes `kind?: StatusKind`,
  which draws the kind's icon in its colour before the word, as
  `StatusMark` does, and `icon?`, a plain icon (or one in place of the
  kind's).
- **`DataTable`'s column header row** wears the muted fill on every
  header cell (pinned and stuck ones too), in the plain and framed looks.
- **A small card dialog leaves out the strip** (`RecordDialogRoute
  look="card"`): the view's `strip` (KeyStats) isn't drawn there.
  `EntityView cardStrip` keeps it; the record's page still shows it.
- **The ⋯ menus never wrap an item**: `ListHeader`'s and a row's are as
  wide as their longest item ("Show Deleted" on one line).
- **Views fill the filters** (`useTableUrlState`):
  - `defaultView` (option): at the list's plain address the bar's
    filters are that view's and its pill is pressed; pressing it goes
    back to the plain address.
  - `TableView.rule`: a part of a view no control shows (a computed
    "overdue"). It's in the URL and counts toward the view, applies while
    the view is on, and the first hand change clears it.
  - A hand change (`setFilter`, `setFilters`, `setMultiFilter`) keeps
    every other filter the bar shows (the default view's too) and the
    pills follow: the view the result equals, usually none. Clearing every
    filter by hand on a list with a `defaultView` writes `?view=none`.
  - `applyView(view, id?)` takes the id DataTable's `onViewChange`
    passes. Everything else (URL state, sort, grouping, page size, the
    remembered columns and the list's last address) is as before.
  - New exports: `TableUrlStateViewOptions`.
- Fixtures: `app/FormControls` "Status choices", `app/DataTable tools`
  "Views Fill Filters", the card dialog's view with a strip. Specs:
  `e2e/review-looks.spec.ts` and `e2e/data-table-views.spec.ts` (each
  failed with its fix taken out), the views helpers in
  `tests/table-url-changes.test.ts`, and the new stories under axe in
  both themes and every palette, and the glyph check (3:1) for the
  status choices' icons.

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.105.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.105.0` in `backend/`. The new
   looks need nothing more. Specs that read the open tab's or a picked
   choice's colour as `--foreground` now read `--primary-text`.
2. **A status choice on a form** (a ChoiceButtons of statuses, such as
   an outcome's Done / Scheduled / Cancelled): give each option its
   status kind, from the same enum-to-kind map the record's `StatusMark`
   uses, so the two can't drift:

   ```tsx
   const OUTCOME_OPTIONS = OUTCOMES.map((value) => ({ value, label: OUTCOME_LABELS[value], kind: OUTCOME_KINDS[value] }))
   <ChoiceButtons options={OUTCOME_OPTIONS} … />   // or inPlace.choice({ options: OUTCOME_OPTIONS })
   ```

   An EntityForm field whose `options` come from the same list picks it
   up as is. Drop a `render` that drew the icon by hand.
3. **A tiny record with a strip in a card dialog**: nothing to do, it's
   gone from the card. Pass `cardStrip` on its EntityView if it should
   stay.
4. **Views that fill the filters**, one list at a time
   (consuming.md "Views that fill the filters (4.105)"):
   - Write each view's whole meaning in its filters. A `current: {
     label: 'Current' }` that leaned on the server's default (every
     status but the stopped ones) becomes `{ label: 'Current',
     multiFilters: { status: [...NOT_STOPPED] } }`.
   - Pass `defaultView: 'current'` in `useTableUrlState`'s options (with
     the list's storage keys), so the plain address is Current with its
     statuses in the bar. The query can then use `multiFilters.status`
     as it is: drop the `status.length ? … : NOT_STOPPED` fallback, and
     the Status filter's "Not stopped" placeholder can say "Any status".
   - Move what no control shows from `filters` to `rule`: `overdue: {
     label: 'Overdue', rule: { overdue: 'true' }, multiFilters: { status:
     [...OPEN] } }`. Keep the filter's name in the hook's filter names.
   - `onViewChange={applyView}` stays as it is. Show deleted's
     `applyView(shown ? { filters: { deleted: 'true' } } : {})` and a
     "Clear filters" link's `applyView({})` go back to the plain address,
     the default view.
   - Specs that expected no pill pressed at the plain address, or a
     view's rule to survive a filter change, change with it.

## 4.104.0 — A Done button on a repeating reminder's notification

npm package and `ui-foundation-backend` 4.104.0. Additive: a push looks
and behaves as before unless the app asks for the new parts.

A repeating reminder could be marked done on its own page or from its
email, but not from the push itself, and a nag re-sent under the same
tag could be replaced on the device without a sound.

- **`foundation_backend.push.PushAction(path, body, title="Done")`**, a
  button on the notification: tapped, the service worker POSTs `body`
  as JSON to `path` on the app's own origin with the session cookie, and
  opens no window. `PushMessage` gains optional `action` and `renotify`,
  and `send_push(..., renotify=..., action=...)` carries them through.
  Only an app path may be posted to: `send_push` refuses a URL, `//host`,
  a backslash or a control character, and the worker checks again and
  drops a button that resolves to any other origin.
- **`/push-sw.js` (`pwa()`)** shows the button where the browser has
  notification buttons (not iOS Safari, which shows the notification
  without one and opens the `url` on a tap). Done, it closes the
  notification; refused or offline, it opens the `url`. With `renotify`
  (and a tag) a replacement sounds again.
- **The reminders job**: `reminders.register(done_action=...)` (and
  `run_due_reminders` / `send_due_reminders`) takes
  `(row, occurrence) -> PushAction | None`, put on every push of a
  repeating reminder; each nag goes out with `renotify`. A weekday-set
  reminder gets no button.
- Docs: `docs/foundation/reminders.md` "A Done button on the
  notification". Tests: the payload and its path checks, `send_push`
  decrypted on a device, the job's nag and action, and the worker run
  against a fake `self.registration`, `clients` and fetch.

**App steps.**

1. `npm install @tristan2828/ui-foundation@4.104.0`, `npx ui-foundation
   sync`, and `ui-foundation-backend==4.104.0` in `backend/`. The new
   `/push-sw.js` is written by the next build; a device picks it up the
   next time the browser checks the worker (or on the next
   `enable()`).
2. Give the app the endpoint the button posts to (an ordinary signed-in
   route): load the user's own row, check that `occurrence` is still the
   pending one, `reminders.mark_done(row)`, commit, and answer 2xx (also
   when it was already done).
3. Name it to the job:

   ```python
   reminders.register(
       model=MyReminder,
       done_action=lambda row, occurrence: push.PushAction(
           f"/api/reminders/{row.id}/done", {"occurrence": occurrence.isoformat()}
       ),
   )
   ```

4. A test fake of `push.send_push` in the app's own tests takes the new
   keyword arguments only when they're used: a reminder with no
   `done_action` and no nag calls it exactly as before.

## 4.103.0 — DataTable's title column capped at every width

npm package. `ui-foundation-backend` moves to 4.103.0 with it, unchanged.

A fix: a list's title column had no width cap above md, so a long
title (a discussion's topic) overran and pushed the other columns off.

- **The title column (DataTable's first) is cut to one line at 24rem**
  at every width, with an ellipsis, never over 60% of the table's area
  (a first column with its own `meta.clip` or `meta.maxWidth` keeps
  their meaning: cut, or wrapped, at that width). A cut title shows whole in a tooltip on
  hover and when its link takes focus. The link stays the row's only tab
  stop (a cut cell with no control of its own takes one, as `meta.clip`
  does), and a screen reader reads the whole title. A short title looks
  as before. Below md a pinned first column (`pinFirstColumn`) is cut
  at 45% of the table's area, where it used to wrap.
- **A column opts out with new optional `meta` (`ColumnMeta`):**
  `wrap: true` wraps the title at the cap (24rem, or its `maxWidth`) instead, for a title worth
  reading whole in the row (a pinned title on a phone wrapped this way
  before); `maxWidth: 'none'` lifts the cap, the look before.
- Stories `app/DataTable` TitleColumn and TitleColumnWrap, with axe in
  both themes; specs at 1920, 1024, 800 and 390px.

**App steps.**

1. Remove any clip of your own around a title cell (a `truncate`,
   `line-clamp-1`, `max-w-*` or `title` attribute on the title link or
   its wrapper, the stopgap on a list like Discussions' Topic): the
   table now does it, with the tooltip. Left in, it cuts the title
   narrower than the cap and adds a second tooltip.
2. A title column that isn't the first: move it first, or give it
   `meta: { clip: true }` (cell pattern 1's long text) for the same cut.
3. A list whose titles should stay whole and wrap (a pinned title on a
   phone, short lists of long names): `meta: { wrap: true }` on that
   column.
4. Specs that measured a long title's width or height, or expected it on
   several lines, now see one line at most 24rem.

## 4.102.0 — An inline pencil that takes no room, and Create in a small set's picker

npm package. `ui-foundation-backend` moves to 4.102.0 with it, unchanged.

- **An inline `EditableValue`'s pencil takes no room at rest**
  (cell-patterns.md "Editable value"). With `layout="inline"` (the
  value look), the hidden pencil used to keep its 24px and the gap
  before it, so a summary line built of values and "·" read "Harbor
  Office   · Tuesdays". Now the separator sits a space after the value.
  The pencil keeps its whole 24px box, out of the flow and hidden just
  past the value (over the separator), so it's still a real target to
  hover, click and Tab to. Hover or focus makes its room under it, eased
  (at once with reduced motion): what follows moves over, the pencil
  stays put. A touch screen keeps the room open. Block values,
  the field rows' `look="row"`, `DataTable`'s cells edited in their rows
  (whose columns would widen on hover) and `EntityView`'s title (which
  ends its line and can fill it) keep the room as before.
- **`MultiPick` takes `onCreate`** (cell-patterns.md "A small set").
  When what's typed names no option (ignoring case), Create "<typed>"
  shows under the chips; Enter in the filter box does the same when
  nothing matches, and Down reaches it when there are no chips.
  `onCreate(name)` opens the app's create form (or saves at once) and
  resolves with the new `{ id, label, icon? }`, which joins the chips
  and is picked: on a form through `onValueChange`, in place saved
  through `onPick` like any pick. `null` changes nothing. While it's out
  the button reads Creating "<typed>"… (`aria-busy`), the box is
  read-only, and an edit in place stays open. A rejection shows
  "Couldn't create "<typed>": <reason>" in the picker, keeps the typed
  name and the caret on Create, so it can be tried again. A screen
  reader hears "<name> created and picked." `ReferenceCombobox` and
  `MultiReference` already had `onCreate` (4.88) and are unchanged.
- New fixture app/EditableValue "Inline in a line", with
  e2e/editable-value.spec.ts (the gaps measured, hover, the keyboard,
  axe in both themes); app/MultiPick's stories gain Create (a form in
  place, a save at once with a refusal on a form), with their specs in
  e2e/multi-pick.spec.ts.

**For an app:** both are additive. `npm install @tristan2828/ui-foundation@4.102.0`,
`npx ui-foundation sync`, and bump `ui-foundation-backend==4.102.0`. Then
drop the two stopgaps:

1. **The zero-width pencil override.** Remove any class or CSS that
   collapsed an inline `EditableValue`'s edit button (a `w-0`, `size-0`
   or `[&_[data-edit]]:…` on the value or its line, or a negative margin
   after it). The package now does it, and a zero-width override left in
   place makes the pencil an empty box no one (and no test) can click.
   Specs that click "Edit <label>" work as before.
2. **"New <thing>" buttons under multi-pickers.** Where a button beside
   a `MultiPick` opened the entity's create form, delete the button and
   pass the same opener as `onCreate`:
   `onCreate={(name) => openNewLabelForm({ name })}`, resolving with
   `{ id, label }` (and `icon`, as the options have) once saved, or
   `null` when the form is cancelled. Don't pick the new record yourself
   any more: the picker picks it (on a form through `onValueChange`, in
   place through `onPick`), and showing it until your query refetches
   is the picker's job too. Specs that clicked "New <thing>" now type the
   name in the "Filter <label>" box and click `Create "<name>"` (a
   button).

## 4.101.0 — Record tabs that stand out, and stick

npm package. `ui-foundation-backend` moves to 4.101.0 with it, unchanged.

- **The record's tab bar is the record standard's 3B.** `EntityView`'s
  tabs are 44px, 16px semibold (14px on a phone), with a 3px primary line
  under the open one and the others muted. A tab can show its count beside
  its name: `tabCounts={{ Updates: 2, Linked: 1 }}`, by tab name, the
  records it holds; a tab at 0 or left out shows none.
- **The bar sticks** to the top of whatever scrolls (the page, or a
  record dialog's body) as the record scrolls under it. Once stuck it
  shows the record's name above the tabs, so the other tabs and the
  record you're on stay in view. `tabsStickyTop` (any CSS length) moves it
  down for a page with a bar of its own pinned to the top. In a record
  dialog the bar meets the body's top edge (`--entity-view-sticky-top`,
  set by `RecordDialogRoute`).
- New fixture app/RecordDialog Tabs, open; app/EntityView Details tab
  gains a count. `e2e/record-tabs.spec.ts` covers the look, sticking on
  the page at desktop and phone width and in a dialog, and axe on the
  stuck bar in both themes.

**For an app:**

1. `npm install @tristan2828/ui-foundation@4.101.0`, `npx ui-foundation
   sync`, and bump `ui-foundation-backend==4.101.0`.
2. Give each record's tabs that hold records their counts:
   `tabCounts={{ Updates: updates.length }}`.
3. A screen with its own bar pinned to the top passes `tabsStickyTop`.
4. Specs: a tab with a count reads with it (`getByRole('tab', { name:
   'Updates 2' })`, or a regex); an exact `toHaveText` on the tab list
   needs the count, or a regex. A spec that measured a tab's height or
   type size changes (44px, 16px).

## 4.100.0 — A framed list, its tools at the table's edge, and sibling lists beside the title

npm package. `ui-foundation-backend` moves to 4.100.0 with it, unchanged.

The list toolbar picked in a list-page review (its options 7A, 7F and
7K). Everything is opt-in: a list that changes nothing looks as before.

- **`DataTable`'s `look="framed"`** (new type `DataTableLook`, `'plain'`
  by default): the list is a card with a border. Its top bar holds the
  `toolbar` (search and Filters keep their words), Fold All while
  grouped, the layout switch, and **one settings button** (a sliders
  icon, "Table Settings") holding the Columns ticks and Group By in one
  menu, in place of the Columns and Group buttons with words. While a
  grouping is on, the button's name says so ("Table Settings, Grouped by
  Status") and a dot marks it, since the bar no longer spells it out. Its
  bottom bar holds the count, rows per page and the pager. Saved views
  stay above the card, outside its bar. Loading, empty and error show
  inside the card.
- **The tools end at the table's own edge.** Framed, the card (tools,
  rows and pager together) is as wide as `width` makes the table (the
  default `content`: the columns' width, at least 36rem, never wider than
  the area), so on a narrow table nothing sits off at the far right of a
  wide page. The plain look keeps its full-width toolbar.
- On a phone (under 48rem) the card holds the row list (`phoneRow`) with
  no border of its own, the settings button stays on the search's line
  and holds Group By alone (a row list has no columns to pick), and the
  page never scrolls sideways.
- **`ListHeader`'s `siblings`** (new type `ListHeaderSibling`): lists
  that are one thing seen several ways (Exercises / Targets / Weak spots)
  as a switch of links beside the title, with optional counts. The one
  showing is the current page (react-router's `NavLink`, `end`), or set
  `current` for siblings told apart by their query string. It's a
  landmark named "<title> Lists" (`siblingsLabel` to change it). On a
  phone it takes its own line under the title, 40px tall, and scrolls
  sideways if it must. The siblings leave ⋯, which keeps what's left
  (Show Deleted, Export).
- `opens`, `requireTableOpens`, `columnsMenu`'s stored pick, `groupings`,
  `views`, `rowActions`, `phoneRow`, `detailPanel`, `limit`/`viewAll` and
  every other prop work the same in both looks.

To take it, for a list page that wants the reviewed toolbar:

1. Pass `look="framed"` to its `DataTable`. Keep `toolbar`,
   `columnsMenu` and `groupings` as they are: the settings button builds
   itself from them.
2. If the page links to sibling lists (from ⋯ `links`, or a hand-made
   row of buttons), move them to `ListHeader`'s `siblings`, this list
   among them, and drop them from `links`.
3. A spec that clicks `Columns` or `Group` on a framed list now opens
   the "Table Settings" button (`getByRole('button', { name: /^Table
   Settings/ })`) and finds the same menu items inside.

## 4.99.0 — The sidebar as icon tiles

npm package. `ui-foundation-backend` moves to 4.99.0 with it, unchanged.

- **`AppShell`'s `navLook="tiles"`** (design-language.md "The sidebar and
  the phone's bar"): each sidebar group a three-column grid of tiles,
  icon over a short label, with no visible headings (a section's label
  still names its grid for screen readers). The tile you're in, or the
  one holding the page, has the tint and a `--primary` ring; a count
  sits in its corner. The pages of the entry you're in list under its
  group's grid, a hairline in place of each heading. The icon rail is
  unchanged, and the sidebar's phone sheet shows the tiles.
- **A section's own `look`** (`'list' | 'tiles'`, type `NavLook`) wins
  over the shell's: `look: 'list'` keeps a Tools section at the foot a
  list under a tiles sidebar, or `look: 'tiles'` draws one section as
  tiles in a list sidebar. A tiles section doesn't fold (`collapsible`
  is ignored).
- **The phone's bar follows the look**: a `bottomBar` item for a tiles
  section that sets no `sheet` opens its sheet as tiles, the current
  entry's pages under them as smaller tiles. An item's own `sheet` still
  wins, and `sheet: 'tiles'` on a list section is unchanged (its pages
  left to the module).
- New fixtures app/AppShell StandardTiles, StandardTilesRail and
  StandardTilesOnHome, with e2e/app-shell-tiles.spec.ts (the grid, the
  marks, the pages under it, the keyboard, the rail, the phone's sheets,
  axe in both themes).

**For an app:** nothing changes until it opts in. To take the tiles,
pass `navLook="tiles"` to `AppShell`, shorten any long entry label to a
word or two, and give a section that should stay a list `look: 'list'`
(a Tools section at the foot, say). Drop `sheet: 'tiles'` from the
`bottomBar` items for tiles sections if you want their sheets to show
the current module's pages too. A test that finds a section's heading
by its visible text (`getByText('Every day')`) now finds a
screen-reader-only label; find the section's list by name instead
(`getByRole('list', { name: 'Every day', exact: true })`).
## 4.98.0 — The record standard's looks: a Details tab, status marks, a small card dialog

npm package. `ui-foundation-backend` moves to 4.98.0 with it, unchanged.

- **No right rail** (record standard 1A). `EntityView`'s new default
  layout, `tabs`: the short facts (sections placed `rail` with no `tab`)
  are the record's last tab, **Details**, beside its other tabs
  (`detailsTab` names it otherwise; a tab of that name of the record's
  own takes them in). A record with no other tab keeps them in the
  column, in their place, labels beside values. A section placed `rail`
  *with* a `tab` is a small box of facts beside that tab's sections
  (under them on a phone): short facts only, never free text.
  `layout="rail"` and `layout="column"` are unchanged; `rail` is kept for
  apps not yet moved (docs/consuming.md "Moving a record off the rail
  (4.98)").
- **The strip is as wide as its numbers** (2A): `KeyStats` hugs them
  (`width="content"`, the new default) and wraps inside the page when
  it's narrow. `width="full"` is the old look.
- **Status marks** (5B): `StatusMark`, a status as an icon, a colour and
  its own word, in one of six kinds: `active`, `planned`, `paused`,
  `done`, `ended`, `attention` ("Needs Attention"). The icons are one map,
  `STATUS_KIND_ICONS`, so they can change in one place; with
  `STATUS_KINDS`, `STATUS_KIND_LABELS`, `STATUS_KIND_TONES` and the
  `StatusKind` type from the package root. Tokens only (`*-text` and the
  muted foreground); axe and the 3:1 glyph check measure every kind on
  the page, a card and a table row in both themes and every palette.
- **A tiny record as a small card** (8A): `RecordDialogRoute
  look="card"`, a 420px dialog (a sheet from the bottom on a phone) with
  no bar: the record's title, its actions (Delete as an `IconAction`),
  Open full page (an icon, when it has a page) and Close on one line,
  and its facts as plain rows with no cards. `RecordDialogContextValue`
  gains optional `look` and `controls`.
- **Choice fields two to a row** (9C): a `Field` holding `ChoiceButtons`
  is found as a choice by itself (`FieldKind` gains `'choice'`; say
  `kind="choice"` for a control of your own) and shares its row only
  with another choice, two to a row, split evenly. On a phone two stay
  side by side while both groups fit their buttons, and go one per row
  when they don't. `FieldRowPlace` gains `phoneFit`.
- The template's widget view drops `layout="rail"` (its Details comes
  first in the one column), and its status is a `StatusMark` in the
  table and the header (`STATUS_KIND` in `widget-format.ts` replaces
  `STATUS_BADGE_VARIANT`). The playbook, the plan template (Placement
  `details`, an optional Tab column; no `Layout` line), the design
  language ("Status marks", "A record's tabs, mark and facts") and cell
  pattern 5 follow.

**For an app:**

1. `npm install @tristan2828/ui-foundation@4.98.0`, `npx ui-foundation
   sync`, and bump `ui-foundation-backend==4.98.0`.
2. **Records:** a view that passes no `layout` and places sections
   `rail` now shows them as a Details tab when it has tabs; check those
   records. A view on `layout="rail"` keeps its rail until you move it:
   drop `layout="rail"` and `mobileOrder` (see docs/consuming.md "Moving a
   record off the rail (4.98)"), and update specs that looked for the
   rail's `complementary` landmark ("<title> details") or for Details
   beside the main column: Details is now a tab (`?tab=details`) or the
   first section in the column.
3. **Strips:** a `KeyStats` is now as wide as its numbers. A spec that
   measured it across the page, or a screen that wants that, passes
   `width="full"`.
4. **Statuses:** map each status enum to a kind (`Record<YourStatus,
   StatusKind>`, by what it means: an idea or a queued item is
   `planned`, "On hold" `paused`, "Retired" `ended`, overdue `attention`)
   and draw it with `<StatusMark kind={…}>{label}</StatusMark>` in its
   cell, the record's header and its select's `render`. Specs that find
   the status by its words keep working.
5. **Tiny records** (a few fields, no notes) opened in a dialog: pass
   `look="card"` to their `RecordDialogRoute` (usually with
   `fullPage={false}`), and give Delete as an `IconAction`.
6. **Forms:** choice fields now pair only with each other. A form that
   put a choice and two dates in one row now has the choice on its own
   row and the dates together; a spec that measured that row changes. A
   `switch` over `FieldKind` gains a `'choice'` case.

## 4.97.0 — Labels in Title Case, and ChoiceButtons that wrap in a narrow box

npm package. `ui-foundation-backend` moves to 4.97.0 with it, unchanged.
#333, #334.

- **Title Case for labels** (design-language.md "Words on screen", the
  rule the form, dialog, list, record and cell docs now point to): page,
  dialog, form, card and section titles, buttons, menu items, tabs and
  pills, column headers, field labels, a list's group headings and a
  control's accessible name are Title Case. Messages, help text, toasts,
  placeholders, an empty or error state's words, a notice's title, a
  question and a sentence read to a screen reader stay sentence case. The
  small words (a, an, the, and, but, or, nor, as, at, by, for, in, of,
  on, per, to, with) stay lowercase unless first or last.
- **The package's own labels follow it**: "Try Again", "Show Deleted",
  "Back to the List", "Rows per Page", "Group By", "View All 12", "Show
  All", "Show Fewer", "Fold All", "Clear Filters", "Open Full Page",
  "Print Notes", "Hide Empty", "Save and Next", "Keep Editing", "Customize
  This Page", "Needs You", "Allow Reminders" / "Turn Off", the rich-text
  editor's menus and table grips ("Insert Row Above", "Delete Table"),
  `byDay`'s headings ("No Date", "Earlier This Week"), the emoji picker's
  groups, the login and register screens ("Sign In", "Create Account",
  "Confirm Password"), `ImageField`'s "Add Photo" (its `noun` through
  `titleCase`), and control names such as "Next Page", "Open Calendar",
  "Show Password", "Toggle Dark Mode", "Log Out". `FilterBar`'s default
  any-option is now `Any ${label}` (it used to lowercase the label):
  "Any Status". Messages are unchanged ("Discard your changes?",
  "Nothing here yet", "Couldn't load", "Not set").
- **`titleCase(text)`** and **`TITLE_CASE_SMALL_WORDS`** from the package
  root, for a label built from a value (`` `Add ${titleCase(noun)}` ``). A
  word that already holds a capital is left as written ("Open in GitHub").
- **`ChoiceButtons` never cuts off** in a narrow box: the buttons wrap
  onto a second line inside it, each keeping its whole border, the first
  line still joined. A record's field rows (EntityView's)
  put the label beside the value only once the list itself is 24rem wide
  as well as at `sm`; in a narrower box on a wide screen (a panel, a
  dialog's column) the label sits above, where before the value column
  could shrink to nothing and cut off the editor's controls. New fixture
  app/FormControls Narrow (a 280px form, a record edited in place, a
  dialog's row of short fields) with a browser test that nothing
  overflows.

**For an app:** its own labels change too. Rewrite page, dialog, form,
card and section titles, buttons, menu items, tabs, column headers and
field labels in Title Case ("Save Changes", "New Book", "Rows per Page");
leave messages, help text, toasts, placeholders and empty states as they
are. A label built from a value goes through `titleCase()`. A test that
finds a package control by its exact name changes with it: Playwright's
`getByRole(..., { name })` matches without case unless `exact: true`;
Testing Library's string `name` is exact, so `'Try again'` becomes
`'Try Again'` (or use a case-insensitive regex). A `FilterBar` given a
lowercase `label` should pass Title Case, or `anyLabel`.

## 4.96.0 — The record's empty value as an export, and a delete that asks a reason

npm package; additive, nothing to change. `ui-foundation-backend` moves
to 4.96.0 with it, unchanged. #329, #330.

- **`EmptyText`** (and `isEmptyValue`) from the package root: the muted
  dash a record draws for an empty value, read by a screen reader as
  "Not set". `label` changes what's read (`label="No reason given"`),
  `text` shows words instead of the dash, `className` replaces the muted
  tone's class, and any other span attribute passes through. EntityView,
  KeyStats and EqualItems already drew through it; ValueList's empty
  list ("None") and ModuleCard's, OverviewPage's and WidgetCard's
  "Couldn't load" dash now do too, with the same markup as before.
- **`DeleteAction reason`**: one optional field between the sentence and
  the buttons, a "Why" box (`label`, `hint`, `placeholder`; the type is
  `DeleteReason`). What's typed, trimmed (`''` for nothing), is
  `onDelete`'s argument, and Try again sends it again. While something's
  typed, closing asks "Discard your changes?" first (the dialog
  standard's `dirty`); a closed confirm opens empty. The width, the
  words, Cancel then the filled destructive button, and the refusal in
  the dialog are unchanged. `onDelete`'s type is now `(reason: string)
  => Promise<unknown>`: a `() => …` handler still fits.

**For an app:** a dash with its own `sr-only` text in a strip, summary
line or columns file becomes `<EmptyText />` (`label` for its own
words). A hand-made confirm worded like DeleteAction that only adds a
reason becomes `<DeleteAction reason={{ label: 'Why remove it?' }}
onDelete={(why) => …} … />`.

## 4.95.0 — Repeating schedules: one rule on both sides, a phrase box, and repeating reminders

Both packages; additive. Two new dependencies, each on its allowlist:
`rrule` 2.8.1 in the npm package and `python-dateutil` 2.9.0.post0 in
`ui-foundation-backend` (with `types-python-dateutil` for mypy, in the
template backend's dev extra). #326.

- **`Recurrence`**, a new optional schema in the foundation's contract
  (`openapi/foundation.yaml`, `x-optional`): `{ rule, start, times,
  timeZone, fromCompletion }`, the rule RFC 5545's RRULE without DTSTART
  (FREQ daily to yearly, INTERVAL, BYDAY with an nth, BYMONTHDAY with -1
  for the last day, BYMONTH, UNTIL or COUNT), one or more times of day
  and an IANA zone. `check-contract` now lets a component marked
  `x-optional` be left out; an app that copies it in is held to its shape.
- **Backend: `foundation_backend.recurrence`**: `Recurrence` (pydantic,
  camelCase, checked and put in one stored form), `next_after`,
  `occurrences` (the next n), `next_after_completion` (`every!`),
  `from_weekdays` / `as_weekdays` (a weekday set and one time, exactly),
  and the pure steps of a repeating reminder (`step`, `done`,
  `OccurrenceState`, `Nagging`). Days come from dateutil's rrule; the
  times go on them in the zone, so a DST change never moves a time (a
  skipped 02:30 is read as 03:30, a repeated 01:30 is the first). A 31st
  falls only in months that have one, Feb 29 only in leap years.
- **Backend: repeating reminders in the `send-reminders` job.** A model
  with `recurrence_models.RecurringReminderFields`' columns can set
  `recurrence` on a row: each occurrence is due inside the grace (several
  a day), one missed past it is skipped and counted ("1 missed"), a sent
  one is nagged every `nag_every_minutes` up to `nag_limit` times until
  `reminders.mark_done(row)`, and a `fromCompletion` rule's next counts
  from the done time. `reminders.schedule_changed(row)` after the rule
  changes. A row without `recurrence` is the weekday set, unchanged.
- **Fix: a weekday-set reminder at a time the clocks skip is sent.**
  `due_on` measured lateness in wall-clock time, so on the spring-forward
  night a 02:30 reminder read an hour late and wasn't sent that day. It's
  measured in UTC now: sent at 03:30, as its comment always said.
- **Frontend: the same rules in the package** (`nextOccurrence`,
  `nextOccurrences`, `nextAfterCompletion`, `normalizeRecurrence`,
  `recurrenceProblem`, `recurrenceFromWeekdays`, `parseRule`,
  `formatRule`, `atLocal`). One JSON fixture
  (`packages/ui-foundation/tests/fixtures/recurrence-cases.json`, 21
  cases: DST both ways and in both hemispheres, month ends, Feb 29,
  COUNT, UNTIL, `every!`) is read by both test suites, so they agree on
  every next occurrence.
- **`parseRecurrencePhrase`**: a task app's phrases into a `Recurrence`,
  live as you type: `every 3 days`, `every weekday`, `every 2nd tue`,
  `every last day of the month`, `every jan 1`, `every other week`,
  `every! 3 days`, `at 9am, 5pm`, `starting dec 1`, `until mar 1`,
  `for 10 times`, and more (`every 2 weeks on mon, fri`, `every 3 months
  on the 15th`). What it can't read is refused with why ("Couldn't read
  “blue moon”"). `recurrencePhrase` is the way back.
- **`formatRecurrence`** ("Every 2nd Tue at 9:00 AM") and
  **`formatOccurrence`** ("Tue, Dec 8, 9:00 AM"), both in the rule's
  zone, for a list's Repeats and Next cells (cell pattern 27).
- **`RecurrenceField`**: presets (Daily, Weekdays, Weekly on Thu,
  Monthly on the 12th, Monthly on the 2nd Thu, Yearly on Nov 12, Custom),
  the phrase box and a preview (the label and the next five), for
  EntityForm (a `Controller`) and in place (**`inPlace.recurrence`**).
- Docs: reminders.md "Repeating reminders", add-an-entity.md (a
  `recurrence` field), entity-plan-template.md, cell-patterns.md 27.

To take it: bump to `^4.95.0` (and `ui-foundation-backend==4.95.0`) and
run `ui-foundation sync` (the docs change). Nothing else is needed. An
app that repeats things copies `Recurrence` into its `openapi.yaml`; one
whose reminders repeat adds the columns (reminders.md lists them) in a
migration of its own, and `types-python-dateutil` to its dev extra for
mypy (the template has it).

## 4.94.0 — A title edited in place stays whole; an equal item's own editor and actions

Both packages; additive, no new dependency. Record page standard R1 and
R10, and #321.

- **Fix: a short value edited in place no longer wraps.** An inline
  `EditableValue` (EntityView's `titleEdit`, a header badge) was capped
  0.75rem narrower than its own text: its hover tint's negative margins
  shrank what its line was sized to, and `max-w-full` then cut it short,
  so "Dr. Example" read "Dr. / Example". The cap now gives those margins
  back; a short title stays on one line and a long one still wraps
  between words within its column, at desktop and 375px.
- **`EqualItem.content`**: anything of the app's (an editor of several
  fields, a note) under the item's fields at its full width, never in the
  label/value grid. In `table`, a row of its own under the item's, as wide
  as the table's box and held in view while a phone scrolls the table.
- **`EqualItem.actions`**: the item's own buttons (Edit, Remove) at the
  end of its title line; beside a featured toggle (never inside its
  button); in `table` a last column, named by the new `actionsColumn`
  prop ("Actions").
- **`EqualItem.wide`**: the item takes the whole row of `cards` or
  `panels`, for an editor open in it.
- **Backend: the MCP read tools hide a table's widths comment** (#321).
  Since 4.79.0 rich text with sized columns stores
  `<!-- table widths: … -->` after the table; `fetch`, `list`, `search`
  and `update`'s answer now show the text without it (and the blank
  lines before it), as every renderer does. What's stored keeps it, so a
  round trip through `edit_text` or `update` never drops the widths.
  `search` leaves out a record whose only match is inside the comment,
  and `edit_text`'s "old wasn't found" says the widths are hidden from
  `fetch`. A comment that isn't straight after a table still shows.
- Docs: design-language.md "A few equal things" ("An item's own content
  and actions") and "Written text (notes)", add-an-entity.md "The
  record view" and "What a chat is told about an entity", cell-patterns.md
  "Editable value".

To take it: bump to `^4.94.0` (and `ui-foundation-backend==4.94.0`) and
run `ui-foundation sync` (the docs change). An item edited on its own in
place moves its editor out of a field's value into `content`, with its
buttons in `actions`.

## 4.93.0 — A few equal things: EqualItems, one data shape in four looks

The UI package only; additive, no new dependency and nothing to change in
an app (the backend package's version moves with it, unchanged). Record
page standard R10.

- **`EqualItems`**: a small set of equal, related things inside a record
  (a plan's phases, a price at each store, a handful of options).
  `<EqualItems label="Phases" items={[{ id, title, state, fields: [{ label, value }] }]} look="cards" />`,
  with `look` one of:
  - `cards` (the default): a row of equal cards that wraps, one column on
    a phone, each its title, its state as a badge and its fields as short
    label/value lines;
  - `table`: one compact row per item, the title as the row header, a
    column per field label, a dash where an item has none;
  - `featured`: the item `featuredId` names in full, the others as
    toggles that open in place (several at once; `defaultOpenIds`), each
    a button in a heading, never navigation;
  - `panels`: a panel per item side by side, every detail labelled,
    stacked on a phone.
  `state` is words (a neutral outline badge) or `{ label, tone }` with
  `info`, `success`, `warning` or `destructive`. Also `headingLevel`,
  `titleColumn`, `stateColumn`, `emptyText` ("Nothing yet") and
  `noFieldsText` ("No details"), and the types `EqualItem`,
  `EqualItemField`, `EqualItemState`, `EqualItemTone`, `EqualItemsLook`
  and `EqualItemsProps`.
- EntityView's label/value row classes moved to `field-rows.ts`, shared
  with `EqualItems`; EntityView looks the same.
- Docs: design-language.md "A few equal things" (when to use each look)
  and add-an-entity.md "The record view".

To take it: bump to `^4.92.0` (and `ui-foundation-backend==4.92.0`), run
`ui-foundation sync` (the docs change), and replace any hand-made cards or
grid of a record's phases, stores or options with `EqualItems`.
## 4.92.0 — Palm LCD, a light palette an app opts into

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). Nothing changes for an app that
doesn't name the new palette, except one thing: glow (`palette:`,
`glow-edge`, the primary button's shine) now needs a *dark* palette,
which every palette was until now.

- **`palette="palm-lcd"`** on `FoundationProviders`: a Palm OS LCD's
  green surfaces, dark ink text, a dimmed text tone and the LCD's line
  colour for the dotted rules between rows, all as semantic tokens
  (design-language.md "Palettes"). It forces the light theme, so the
  shell has no light/dark toggle. It is never in the picker: an app opts
  in by naming it, `palettePicker` is ignored beside it, and so is a dark
  palette a device saved. It has no glow.
- **The dotted rules** are a colour token only: `--rule` (and `--border`)
  is the line colour, and the app writes the style itself:
  `border-b border-dotted border-rule`.
- **Its own glyphs and fills.** The light theme's categorical slots, heat
  steps and depth steps measure 1.5 to 3 on the green, so Palm LCD has
  its own: each clears 3:1 on both greens, at the light theme's floors.
  Its depth ramps follow 4.91's rule: one hue per ramp (its Palm LCD
  slot's), darker at every step. Where the mockup's colours failed, they were darkened: dim text
  (3.82:1 as drawn, #464e39 at 5.50), and the status words, so they read
  on their own washes.
- **New exports:** `LIGHT_PALETTES`, `LIGHT_PALETTE_LABELS`,
  `isLightPaletteName`, `paletteColorScheme`, and the types
  `LightPaletteName` and `AppPaletteName` (any palette an app can name).
  `usePalette()`'s `palette` and `defaultPalette` are now `AppPaletteName`.
  App code that indexes `PALETTE_LABELS` with one should check
  `isPaletteName` first.
- **Checks:** `defineA11ySuite({ palettes: ['palm-lcd'] })` and
  `defineDataEnvironmentBannerSuite`'s `palettes` check it in light.
  `pwa({ palette: 'palm-lcd' })` takes the ink and the green.

To take it: `npm install @tristan2828/ui-foundation@4.92.0`, then
`<FoundationProviders palette="palm-lcd">`, `pwa({ palette: 'palm-lcd' })`
if the app installs, and `palettes: ['palm-lcd']` on its a11y specs.
## 4.91.0 — Depth ramps that hold one hue, and run the right way in dark

The UI package only; no API change, no new dependency (the backend
package's version moves with it, unchanged). 4.77.0's depth ramps had
three faults, and this release changes their values to fix them. The
token, class and foreground names are the same.

- **One hue per slot.** A ramp's five steps now share the slot's own hue
  in both themes, and only lightness and chroma change. Before, hue was
  bent up to 54° across a ramp to push neighbours apart, which read as
  drift: orange to pink, purple to magenta, blue to violet.
- **Dark: a higher step is brighter.** In dark (and every palette, which
  takes dark's) step 1 was the lightest and step 5 the darkest, so a
  higher score looked darker against the page. Now deeper is more
  contrast with the page in both themes: darker in light, brighter in
  dark. A ramp still reads in greyscale.
- **No step is nearly grey.** Dark's step 5 was a barely tinted mid grey
  (oklch chroma 0.025 at lightness 0.58, the charts' own grey nearby). The
  least any step now has is chroma 0.03, and none comes within ΔE 6 of
  `--muted`, `--muted-foreground`, `--rule`, `--border`, `--input` or the
  charts' greys, in light, dark and every palette (8.8 at the least).
- **Measured** (CIEDE2000, from the values in `theme.css`): neighbouring
  steps are ΔE 9.6 to 15.7 apart in light and 8.7 to 12.3 in dark, and
  6.9 or more under simulated deuteranopia and protanopia. They were 17.7
  and 13.9 at the least: a ramp of one hue has only lightness and chroma
  to spread over, so the gaps are smaller, and still more than twice the
  ΔE 4 that tells two steps apart. Every step still clears 3:1 on the
  page and every card, text on a fill 4.65:1 at the least, axe passes in
  both themes and every palette.
- **Text on a fill** in light is now black on step 1 and white on steps
  2 to 5 of every slot (steps 2 of blue, gold and lime were black); dark
  is black on every step. `text-category-N-depth-M-foreground` has it
  right, so an app using the foreground tokens changes nothing.
- **Checks**: `tests/depth-ramps.test.ts` now computes from the token
  values that every step shares its slot's hue, that lightness falls in
  light and rises in dark, that neighbours are at least ΔE 8 apart (6 with
  deuteranopia and protanopia), that no step is within ΔE 6 of a neutral
  grey or under chroma 0.03, 3:1 on every card and text contrast, and that
  the story's text colours are theme.css's. `patterns/DepthRamps` →
  **SideBySide** shows every slot's ramp in light and dark next to the
  muted greys of each, under normal vision and simulated colour
  blindness, and now runs through axe in both themes and every palette
  and the token check.
- design-language.md "Depth ramps", and the comment above the values in
  `theme.css`.

**For apps:** to take it, bump and run `ui-foundation sync` (only docs
change) and `verify`. A screen using a ramp looks different: in dark a
higher step is brighter, and any visual baseline (screenshot test) of one
needs updating. An app that wrote its own text colour on a ramp's fill,
rather than `text-category-N-depth-M-foreground`, should switch to the
foreground token (light's step 2 of blue, gold and lime is now white
text).

## 4.90.0 — Dialogs and feedback: one delete, toasts, an action's error, a job's progress, offline

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). Two looks change with no prop, in
every app: toast icons are in their tone, and on a phone toasts sit at the
bottom, above the shell's bottom bar and a form's stuck bar. Skeletons now
wait 300ms before they show.

- **`DeleteAction`** (D1): the one delete, for a record's header and a
  table's row. `name`, `kind` (`soft` or `hard`), `onDelete`, `onRestore`,
  `onDeleted`. The confirm asks "Delete <name>?" and says "It goes to
  Deleted, and Restore brings it back." or "This can't be undone."; Cancel,
  then the filled destructive button with a spinner while it works. A
  failed delete stays open with the reason and Try again. Done: "Deleted
  <name>", with Undo for a soft one, then "Restored <name>". `verb="Retire"`
  (and `verbDone`) for other words; `trigger` is the icon (default),
  `"button"`, an element, or `null` with `open`/`onOpenChange` for a row's
  menu.
- **The toaster** (D5): icons in `--success-text`, `--destructive-text`,
  `--info-text` and `--warning-text` (3:1 on the popover in both themes and
  all four palettes); top centre from 48rem, bottom centre under it,
  offset by `--toast-bottom-offset` (EntityForm's bar) or the shell's
  bottom bar (`--toast-bottom-base`). 4 seconds, Undo too.
- **`useAction`, `ActionError`, `notify`** (D6): `useAction(mutation)`
  gives `run` (never rejects: `{ ok, value }` or `{ ok: false, error }`),
  `pending`, `error` and `retry`; `<ActionError action={…} />` draws the
  error as a destructive `Notice` with Try again beside the button. If
  the component is gone when it fails, the error is a toast that stays
  until closed (`notify.failed`). `notify.done(verb, name, { undo })`
  writes "Deleted <name>" the same way everywhere.
- **`Skeleton delay`** (D7): nothing for 300ms, then the shape, keeping
  its room meanwhile; `delay={0}` shows it at once. `DataTable`'s loading
  state is made of these, so it waits too.
- **`JobStatus`** (D8): "Checking 3 of 12…" with a spinner beside the
  button, then the result line, which stays. `useAction`'s `doneAway`
  toasts the result only when the page was left before it finished.
- **`OfflineNotice`** (D9): "You're offline. Changes won't save until
  you're back." across the top of `AppShell` while the browser is offline
  or a request got no answer at all; gone when a request gets one
  (`safeFetch` reports each; a cancelled request says nothing).
  `useOffline()` reads the same state.
- **The doc rule for toasts** (D10): add-an-entity.md "Toasts and
  feedback" (a toast only for what happened out of sight, the words, the
  delete) and cell pattern 18 ("No toast, ever" after an edit in place).
- The template's Delete is `DeleteAction` now.

To take it: replace each hand-written delete dialog with `DeleteAction`
(add-an-entity.md "Toasts and feedback"), write toasts with `notify.done`
("Deleted X", not "X deleted"), and move each "Couldn't …" toast from a
screen to `useAction` and `ActionError` beside its button. Drop any toast
after an edit in place. A test that expected "X deleted" now reads
"Deleted X"; one that waits for a skeleton needs a mock delay over 300ms;
a delete refused with a 422 now shows the server's own reason in the
dialog.

## 4.89.0 — An overview page, and one card anatomy for a hub's widgets

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). Nothing changes on a page that doesn't
use the new export or props.

- **`OverviewPage`** (O1): `<OverviewPage title needs parts stats? />`,
  where a part is `{ id, title, icon?, to, value?, line?, freshness?,
  detail?, empty?, isLoading?, error?, onRetry? }`. The title, a
  `KeyStats` strip, `NeedsYou` from `needs`, then from 48rem a grid of
  tiles (at least 170px, as many as fit); a click opens the part's detail
  below the grid, one at a time (`aria-expanded`, Escape closes it), the
  detail headed by its title as a link to `to`. Under 48rem the parts are
  an accordion, one line each with its value. Types `OverviewPart` and
  `OverviewPageProps`.
- **One card anatomy in `WidgetCard`** (O4): new optional `to` (the title
  as a link with a chevron), `value`, `line` and `freshness`, so the hub's
  widgets and an overview's parts read alike. A folded card's summary
  defaults to `value`. Its folding on a phone is unchanged.

To take it: build a module's overview with `OverviewPage`
(`docs/foundation/design-language.md` "An overview page"), and move a
hub's widgets to `to`, `value`, `line` and `freshness` where they have a
headline.

## 4.88.0 — The form standard's controls, on the form and in place

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). Three looks change with no prop:
`DateField` is a box you type in, with the calendar on its button;
`inPlace.date` is the same box (Enter saves; a day picked in the calendar
still saves at once); and an editable field row on `EntityView` is the
target as a whole, with the list's row hover and, on a phone, a chevron.

- **`ChoiceButtons`** (F10): two to four short options as a row of
  joined buttons (Base UI's toggle group, single), with OptionSelect's
  `{ value, label }` options and `render`; `clearable` lets the picked one
  be pressed off. In place: `inPlace.choice({ options, ... })`, or
  `inPlace.select({ look: 'buttons' })`; a press saves.
  `inPlace.select` itself now draws `OptionSelect`.
- **A date you can type** (F12): `DateField` reads "3/14", "3/14/26",
  "Mar 14", "14 Mar", "2026-03-14", "today", "yesterday" and "tomorrow"
  (`parsePlainDate`, the locale's order for 3/4), and shows the day back
  as it's formatted. Something it can't read says "Try a date like 3/14
  or Mar 14" under the box once it's left, and gives `''`, so a form
  never keeps the day it had. `typing={false}` is the button alone, as
  before; `onPick` and `onProblem` serve editing in place. DateField
  marks itself `data-kind="date"`, so its Field needs no `kind="date"`.
- **`MultiPick` for every multi-pick** (F13): its chips wrap at every
  width (a chip longer than the row ends in "…"), under the filter box.
  Past 30 options (`limit`) it shows the picked ones and the first 30,
  then "Show all N"; a filter searches them all. `loading` for options
  that come from the app's query of its records.
- **Create from a reference picker** (F14): `onCreate(name)` on the new
  `ReferenceCombobox` (the single reference on a form, also what
  `inPlace.reference` draws), on `inPlace.reference` and on
  `MultiReference`. Create "name" ends the list when what's typed names
  no record; the app opens its small create form (a `FormDialog`) with
  the name filled in and resolves with the saved record, which is then
  picked (and, in place, saved; the field stays open meanwhile).
- **The rail row's hover** (F15): `EditableValue look="row"` (EntityView's
  field rows use it): the row wears `--table-hover` and the 3px
  `--primary` bar, as a list row does, its label readable on the tint,
  the pencil at its end, and a click anywhere on it opens the value.
  `editRowClass` and `onEditRowClick` give a field list of your own the
  same. The header strip and the title keep the value-sized tint.
- **A brief Saved** (F16): once a save lands, "✓ Saved" shows beside the
  value for two seconds (`role="status"`, `SAVED_FOR_MS`).
- **A phone's edit in place** (F18): under 48rem or on a touch screen a
  row has no pencil but a chevron, is 44px tall at least, and opens the
  control in the row as on a laptop.

To take it: replace hand-made single-reference comboboxes with
`ReferenceCombobox`, a select of two to four short options with
`ChoiceButtons` (or `inPlace.choice`), and drop `kind="date"` from a
DateField's Field. A test that clicked a DateField's button ("Pick a
date") now types in its box (`getByRole('textbox', { name })`), or opens
the calendar with "Open calendar"; a test that read a row's text exactly
right after a save now also meets "Saved". Give `onCreate` where a
missing record stops the form today.

## 4.87.0 — The trail and search in AppShell's bar

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). The record standard's R2 and the
navigation standard's N5 and N6 (design-language.md "The sidebar and the
phone's bar"). Two things change with no prop, in every app: the bar
shows the current page's nav entry ("Finance › Accounts"; "Home" on the
hub), and the bar now sits outside `<main>`, so the page's own links are
the only ones `getByRole('main')` finds (the trail names the same
places).

- **A record's trail** (R2). `EntityView back={{ to, label, trail }}`:
  `trail` is the crumbs above the record (the module, its list); the
  record's title follows them. In `AppShell` it goes up in the bar and
  the page loses its back link; outside the shell it is drawn above the
  title in the link's place; in a dialog, neither. Without `trail` the
  back link stays, as before.
- **The trail in the bar** (N5). `usePageTrail([...crumbs])` puts any
  page's trail between the menu button and the search box, from 48rem
  up; a page with none shows its nav entry's. On a phone the back arrow
  (4.80's N7) now goes to the trail's closest crumb above the page
  ("‹ Everyday checking" on a statement under it), and an entry's own
  page still keeps the menu button. `PageTrail`'s `crumbs` takes a
  readonly array, and its last crumb, the page itself, is now text
  marked `aria-current="page"` rather than shadcn's disabled
  `role="link"`: a test that found it with `getByRole('link')` finds it
  with `locator('[aria-current=page]')`, and a test that clicks a
  sidebar entry by name (`getByRole('link', { name: 'Home' })`) no
  longer meets a second "Home" in the bar.
- **Search in the bar** (N6). `AppShell search={{ placeholder,
  findRecords, recent }}`: a box (a button on a phone) and Ctrl K (⌘K)
  open a palette that finds the nav's pages by name and, with
  `findRecords(query, { signal })`, the app's records
  (`SearchRecord`: `{ title, to, kind?, detail? }`), listed under their
  `kind`; the arrows move, Enter opens. Before typing it lists the
  records opened lately on this device: call
  `useRecentRecord({ title, to, detail })` on a record's view once it
  loads. They're forgotten on logout. `recent: false` lists none.

To take it: in each record's view, swap the back link for `back.trail`
and add `useRecentRecord`; on other inner pages, drop the back link for
`usePageTrail`. Pass `search` to `AppShell` with a `findRecords` that
calls the app's search endpoint through its gateway, mapping each hit
to `{ title, to, kind, detail }`. An app's e2e test that found the
header's buttons inside `getByRole('main')` looks for them on the page
instead (the template has none).
## 4.86.0 — A list's tools in DataTable: views, filters, columns, row actions, a phone's rows; a capped related list

The UI package only; additive, no new dependency, no export removed or
renamed (the backend package's version moves with it, unchanged). Nothing
changes on a list until it opts in. The list page standard's L3, L4, L5,
L9 and L11, and the record page standard's R8 (cell patterns 25 and 26):

- **Saved views as pills** (L3): `<DataTable views={VIEWS}
  activeView={activeView} onViewChange={applyView} />` draws a
  `PillFilter` above the toolbar from useTableUrlState's views, in order,
  the view on pressed. Under 48rem it stays one line that scrolls
  sideways. `TableView` takes a `label` for its pill. A view with
  `columns` shows them while it's on (over `visibleColumns` and the
  Columns menu), so `visibleColumns={activeView ? …}` is no longer needed.
- **`FilterBar`** (L4): `search`, the two `primary` filters and the rest
  behind Filters (`secondary`, `active`, `onClear`; SecondaryFilters
  underneath). Below 48rem search and Filters share a line and every
  filter is in Filters' bottom sheet (`primaryActive` for the primary
  ones' chips, `onClearAll`). **`FilterSelect`**: a single-choice filter
  that names itself, "Any status" off and "Status: Active" on.
  **`MultiChoice label`**: "Rooms: Hall +1" in place of a chip per pick.
  `SecondaryFilters` and `PillFilter` take a `className`.
- **A Columns menu** (L5): `columnsMenu={{ storageKey }}`, a button at the
  end of the toolbar with a tick for every column but the first and the
  actions, remembered on this device as `{ order, hidden }` (every id in
  order, so reordering can come later on the same value; a column added
  since shows). `meta.label` names a column whose header isn't a string.
- **Row actions** (L9): `rowActions={(row) => [{ label, icon, onSelect,
  tone, disabled }]}`, in a column pinned to the right edge with its
  header for screen readers only. One action is its icon (`IconAction`),
  two or more a ⋯ menu. A click on them never opens the row.
- **A phone's row list** (L11): `phoneRow={{ title, status, facts }}`
  draws, under 48rem, a row list in place of the table: the name, the
  status at the line's end, a muted line of the facts. The whole row is
  the target (44px at least), a link to the record `opens` names; row
  actions at its end. Headings, paging and the states hold.
- **A capped related list** (R8): `RelatedTable` (10 rows unless `limit`
  says, no pagination, no sort buttons, `opens` required) and `viewAll={{
  to, total?, label? }}`, a "View all 19" link when there are more. On a
  DataTable of your own: `limit` and `viewAll`.

**Upgrading a list:** replace the hand-written views row with `views`,
the toolbar's captions and Selects with `FilterBar` and `FilterSelect`, a
hand-made Actions column (and `pinLastColumn`) with `rowActions`, and name
the two facts for `phoneRow`. The template's Widgets list is unchanged.

## 4.85.0 — The form standard in EntityForm, Field and FieldLabel

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). Two looks change with no prop, on every
form (anything in a `FieldGroup`: `EntityForm`, `FormDialog`, a login
form): controls are 32px, not 36px (40px under 48rem or on a touch
screen), with 14px between fields, not 20px, and `EntityForm`'s buttons
stick to the bottom of the window on a long form.

- **Short fields share a row** (F1). `<Field size="s" | "m" | "l">`:
  consecutive short fields share a row, up to three, as wide as their
  sizes (1, 1.4 and 2.6 parts); a long one takes one short partner.
  `<Field solo>` keeps one alone, and a Field with no size takes its row,
  as before. Under 48rem each takes its own row but two dates or two
  numbers (`kind="date"` for a date picker of your own). Laid out by
  `FieldGroup` from the order, so a Field in your own component counts.
- **`FormSection`** (F2): a group of fields in a card, as a record's
  section is drawn; only on a form of eight fields or more, never in a
  dialog.
- **`<FieldLabel required>`** (F3): an asterisk in the destructive text
  tone, hidden from screen readers, and `aria-required` on the control
  where its role takes it (not a date picker's button, which axe refuses).
  Drop every "(optional)".
- **Compact forms** (F4): above. Axe in both themes and all four
  palettes covers the new stories.
- **Add finds the problem** (F5): a refused submit moves to the first
  invalid field (opening a fold around it), and the bar says "2 to fix".
  Pass `errors={formState.errors}` to count them; `firstInvalid` picks
  another field to move to.
- **A failed save is a `Notice` with Try again** (F6), in the bar above
  the buttons, instead of `ErrorState`'s dashed box. `onRetry` defaults
  to submitting again.
- **The bar sticks** (F7) to the window's bottom while the form is
  taller than it, above the shell's bottom bar on a phone, with two wide
  buttons there; it sets `--toast-bottom-offset` on `<html>`.
- **`EntityForm dirty`** (F8): with something typed, a link, Back, the
  sidebar or Cancel asks "Discard your changes?" (`DiscardChangesDialog`)
  and a reload asks the browser. The save's own move to the new record
  doesn't ask (it happens while `isSubmitting`). Needs a data router.
  `FormDialog` as a list's `new` route takes the same guard.
- **`OptionSelect`** (F11): one of a fixed list on a form, drawn with
  `render` (a status's badge) on the trigger and in the list, with the
  same `{ value, label }` options as `inPlace.select`.

To take it: in each form, give short fields their `size`, mark required
labels `required`, drop "(optional)", and pass `dirty` and `errors` to
`EntityForm` (add-an-entity.md "Forms"). A test that types and then
leaves a form now meets "Discard your changes?" first.

## 4.84.0 — Six parts for the list, record and overview standards

The UI package only; additive, no new dependency and nothing to change in
an app (the backend package's version moves with it, unchanged). Six
standalone components and one prop; none is wired into `DataTable`,
`EntityView` or `AppShell` yet, so an app adopts them where it wants them.

- **`ValueList`** (list standard L8): several values in a cell, two on
  one line and the rest as `+N` with every one in a tooltip.
  `<ValueList items={[{ label }]} max={2} />`; a value is a chip, or the
  app's own icon through `node`.
- **`ListHeader`** (L12): a list's title with its count, New alone, and
  one ⋯ menu for related links (two or more), the page's own actions and
  "Show deleted", with the notice and "Back to the list" while it's on.
- **`Timeline`** (record standard R7): a record's dated history, dates in
  a column on the left, the first five and "Show all N", the date above
  its entry under 24rem.
- **`NeedsYou`** (overview standard O2): a warning-toned list of what
  waits on the user, each line a link, nothing when empty.
- **`Freshness`** (O3): "Balances entered Aug 2" in the muted caption,
  in the warning tone with an icon once `staleAfter` has passed.
  `isStale` is exported for the same rule.
- **`PartEmpty`** and **`WidgetCard`'s `empty`** (O5): "Nothing here yet"
  and one button, in place of the card's plain `emptyMessage`. `empty` is
  optional; a card without it reads as before.

Design language: `docs/foundation/design-language.md` "Parts of the page
standards".
## 4.83.0 — A list's look: row hover, no stripes, content width, long text, rows per page

The UI package only; no new dependency, no export removed or renamed (the
backend package's version moves with it, unchanged). Two defaults change
how every `DataTable` looks, so an app sees this release without touching
its code: read the first two items.

- **No zebra stripes by default.** Rows are told apart by the line under
  each. `striped` brings the stripes back. Tables in notes keep theirs.
- **`width` defaults to `content`**, and `content` now holds at every
  width, not only from an 80rem table area: the table and its pagination
  are as wide as the columns need (at least 36rem, or the whole width when
  that's less), with empty space at the right, while the toolbar keeps the
  whole width so its controls don't move between lists. A table wider
  than its area scrolls sideways in it, as before. `width="full"` is the
  old default; a card layout always takes the whole width.
- **The whole row lights on hover**: every cell, pinned ones included, in
  the new `--table-hover` token (the muted fill), with a 3px `--primary`
  bar on the first cell. It used to light only a pinned first cell, and a
  table with no pinned column showed nothing. Rows that open a record get
  the hand cursor; rows edited in place (`opens={{ kind: 'rows' }}`) get
  the highlight and keep the arrow. `highlightRow`'s row and the panel's
  picked row keep their own look. Muted text in the hovered row takes the
  darker grey (axe in light and dark).
- **`meta: { clip: true, maxWidth: '24rem' }`** on a column: long text on
  one line, cut with an ellipsis at `maxWidth` (24rem unless set, never
  over 60% of the table's area), the whole text in a tooltip on hover and
  on focus (a cut cell takes a tab stop). `maxWidth` alone wraps the
  column at that width.
- **Rows per page**: `pageSizes` and `onPageSizeChange` on `DataTable`
  draw a menu in the pagination bar. `useTableUrlState` takes
  `pageSizes` (`[25, 50, 100]` unless set), `defaultPageSize` (50) and
  `pageSizeStorageKey`, and returns `pageSize`, `pageSizes` and
  `setPageSize`: the pick is in the URL (`?size=`), remembered on this
  device under the key, and returns to page 1. A size that isn't one of
  the choices is ignored. The list page standard named the storage key as
  a `DataTable` prop; it's the hook's because the app's query needs the
  page size before the table renders.

To keep a list as it was: `striped` and `width="full"` on its
`DataTable`. To adopt rows per page: pass the hook's `pageSize` to the
list's query instead of a constant, and its `pageSizes`/`setPageSize` to
the table (cell pattern 24).
## 4.82.0 — Dialog sizes, a guard on what's typed, and FormDialog

The UI package only; additive, no new dependency (the backend package's
version moves with it, unchanged). One look changes with no prop: a
record opened in a dialog over its list is 1,120px wide, was 896px.

- **Three dialog widths.** `DialogContent size="confirm" | "form" |
  "record"`: 420, 640 and 1,120px. Left out, a dialog is 384px as before.
- **A confirm on a phone is a bottom sheet.** Under 48rem a
  `size="confirm"` dialog sits across the bottom with its
  `DialogFooter`'s buttons full width and 40px, the action above Cancel
  (keep Cancel first in the footer). A `size="form"` dialog is the whole
  screen.
- **A dialog that guards what's typed.** `DialogContent dirty`: while
  it's true, Esc, the close button, a click outside and any `DialogClose`
  ask "Discard your changes?" (Keep editing, Discard) first. Closing from
  code (`open={false}` after a save) never asks. The prompt is its own
  export, `DiscardChangesDialog` (from `/ui/dialog`), for any other way of
  leaving with something unsaved; a value edited in place uses it too.
- **`FormDialog`**: a small form in a dialog, 640px, the title and the
  Cancel and submit buttons pinned while the fields scroll, the whole
  screen on a phone with two wide buttons, a failed save as a destructive
  `Notice` above the buttons with Try again, and `dirty`.
- **A new record over its list.** `RecordDialogRoute newPath="new"`: the
  list's `new` child route is a `FormDialog` over the list (from the list
  or a deep link), closing goes back, and
  `useNewRecordDialog().openRecord(to)` opens the saved record over the
  same list. See add-an-entity.md "How a list opens a record".
- **The record dialog is 1,120px** (`size="record"`), so an `EntityView`
  with `layout="rail"` keeps its rail beside the main column, as on its
  page; under 56rem of room the rail goes under, as before.

To take it: nothing is required. A `RecordDialogRoute` with its own
`className` width (`sm:max-w-5xl`) keeps it; drop it for the standard
1,120px. Hand-made form dialogs can move to `FormDialog`, and dialogs with
a width of their own to `size`.
## 4.81.0 — The record page standard in EntityView

The UI package only; no new dependency (the backend package's version
moves with it, unchanged). New props are additive, but **four defaults
change what every record looks like** with no code change: read "Visible
changes" before upgrading.

New:

- **`IconAction`**: a command as its icon alone, an outline square
  button at the header's 36px (`size="sm"`: 32px), its `label` both the
  tooltip and the accessible name, `tone="destructive"` for Delete. It
  takes every `Button` prop, so it is a dialog's trigger as is:
  `<DialogTrigger render={<IconAction icon={Trash2Icon} label="Delete" tone="destructive" />} />`.
  For the universal actions only (Delete, Print notes, Copy link, Pin, Open
  site, Restore, More); a record's own commands stay in words.
- **`KeyStat.icon`**: the concept's icon (an `IconComponent`) at 13px
  before a strip label's word, in its muted tone, decorative.
- **`EntityView emptyFields="fold"`**: each fields card (rail or main)
  lists its filled fields, then "N empty" opens the rest in their places,
  still edited in place; open, it reads "Hide empty". A value set
  elsewhere moves its field into the card. Default `show`.
- **`EntityView emptyText`**: what an empty value reads as across the
  view (a field's or block's own `emptyLabel` still wins). Default `'—'`.
- **`EntityView printLook`**: `icon` (the default) or `words`, the old
  Print notes button. Also the types `EntityViewEmptyFields` and
  `IconActionProps`.

Visible changes:

- **`badges` move onto the title's line**, after the title, wrapping
  under a title too long for both; `subtitle` is now under them both
  (before: title, subtitle, then badges).
- **Print notes is an icon**, its words the tooltip and name. A test that
  finds it by role and name (`getByRole('button', { name: 'Print notes' })`)
  still does; one reading its text doesn't. `printLook="words"` keeps the
  old button.
- **`railFields` defaults to `beside`** (it was `stacked`): every rail's
  labels sit left of their values, stacked again where the rail's list is
  under 18rem. A test measuring a rail label above its value fails; pass
  `railFields="stacked"` for the old look.
- **An empty value reads as a dash** (it read "Not set"), in the muted
  tone, read by a screen reader as "Not set", in `EntityView` (the
  `inPlace` presets' fields included) and `KeyStats`. A field's own
  `emptyLabel` reads as before. A test expecting the text "Not set" on a
  record now finds "—" (and "Not set" only as hidden text).

How an app adopts it:

1. Bump `@tristan2828/ui-foundation` to `^4.81.0` (and
   `ui-foundation-backend==4.81.0`) and run `ui-foundation sync` (the docs change).
2. Look at a record with badges, a rail and empty fields at a desktop
   and a phone width. Update e2e that measured stacked rail labels or
   read "Not set" or "Print notes" as text, or opt out per view
   (`railFields="stacked"`, `emptyText="Not set"`, `printLook="words"`).
3. Move each record's Delete to `IconAction` (the template's
   `delete-widget-action.tsx` shows it), and add `icon` to the strip's
   stats and `emptyFields="fold"` where the plan says so.

## 4.80.0 — The navigation standard in AppShell

The UI package only; additive (the backend package's version moves with
it, unchanged). Two changes every app sees without setting anything: the
current sidebar entry gets a bar at its start, and on a phone a page
below a nav entry gets a back arrow in the header.

- **Headings among a module's pages.** An entry's `children` take groups
  as well as pages (`{ label: 'Money', items: [...] }`): small headings
  in the sidebar and the phone's list sheet, each group's pages a list
  named by it. The icon rail's tooltip names the headings ("Finance:
  Money, Spending, Taxes"). New types `NavItemGroup` and `NavChild`
  (`NavItem | NavItemGroup`); `NavItem['children']` is now
  `readonly NavChild[]`.
- **The current entry's mark:** the tint it had, and a 3px `--primary`
  bar at its start, the same mark as a selected or hovered table row, in
  the sidebar and on the rail.
- **Counts.** `NavItem.count` draws a plain number at the entry's end in
  the muted tone, a dot on the rail; 0 or none shows nothing.
  `countLabel` says what it counts for screen readers ('unread' reads
  "News 24 unread"). Pass it from a query.
- **A section at the sidebar's foot.** `NavSection.placement: 'bottom'`
  puts it under every other section and `sidebarExtra`, at the foot when
  there's room (a Tools group).
- **A phone's back arrow.** Below the md breakpoint, a page below a nav
  entry (a record under Accounts) shows "‹ Accounts" at the header's
  start, linking to the entry. With a `bottomBar` it takes the menu
  button's place (the bar gets you everywhere else); without one the
  menu button stays beside it. An entry's own page keeps the menu
  button. A later release fills it from the page's trail instead.
- **An area's sheet as tiles.** A `bottomBar` group item with
  `sheet: 'tiles'` opens its sheet as a three-column grid of the
  section's entries, icon over label, like a phone's home screen.

An app reading `NavItem['children']` itself (rather than passing it to
`AppShell`) now gets groups in it too: flatten them with the group's
`items`. Design language: `docs/foundation/design-language.md` "The
sidebar and the phone's bar".

## 4.79.0 — Column widths in rich text tables

The UI package only; additive, no new dependency and no prop to set (the
backend package's version moves with it, unchanged).

- **Drag a column's edge in `RichTextEditor`.** Pointing at a column's
  right edge shows a line; dragging it resizes that column alone, so the
  table grows or shrinks, with the width in a label beside it. The edge
  catches within 10px of 96, 160, 256 and 384 (`M · 160 px`), and 56 is
  the minimum. One drag is one undo step. Double-click the edge to fit
  the column to its words again.
- **The menus** (a column's grip, right-click, Shift+F10) have Narrower,
  Wider, Fit to content and Fit all columns, which is how the keyboard
  resizes.
- **Kept in the Markdown** as one comment after the table, naming its
  columns, and only when a column has a width:
  `<!-- table widths: Item=140, Cost=72 -->`. The table itself stays plain
  GFM. `<Markdown>` and the editor read the comment and never show it;
  GitHub and other renderers hide it as a comment. It's the one piece of
  HTML the editor writes (any other HTML is still shown as its characters).
  A column moved, added or deleted in the editor stays right, as does a
  row added or sorted. Outside the editor, a column moved keeps its width,
  a new column and a renamed one fit their words, and a width for a column
  that's gone is ignored. A blank or repeated header is written by place
  (`#3=72`), and a header that isn't plain words is quoted.
- **Where it shows:** the editor, `<Markdown>` and print, where widths
  scale to the page rather than run off it. Columns adding up to more than
  the text scroll sideways, as wide tables already did. Below 768px columns
  fit their words as before, and a phone has no handle and no width items.

An app that reads notes itself (a search, a plain-text preview, an AI
connector) sees the comment as a line of text after the table: worth
checking it doesn't show up in a preview.

## 4.78.0 — A month and day with no year

The UI package only; additive, no new dependency. Nothing changes for an
app until it uses the new field (the backend package's version moves with
it, unchanged).

- **`MonthDayField`**: a form control for a day that comes round every
  year, with no year. Its value is `'MM-DD'` (`'03-14'`), or `''` for not
  set. A button showing the day ("Mar 14"), like `DateField`'s, opening a
  picker: the twelve months, then the month's days, 1 to its last in rows
  of seven (no weekdays: a yearless day has none). Only real days are
  offered, February running to the 29th. Props: `id`, `value`,
  `onChange`, `placeholder` ("Pick a day"), `clearable`, `invalid`,
  `readOnly`, `defaultOpen`, `modal`, `onOpenChange`, `format`
  (`{ month, day }`, default `{ month: 'short', day: 'numeric' }`),
  `locale`, `className` and the `aria-*` labels. The arrow keys move
  through either grid, Home and End go to its ends, Page Up and Page Down
  change the month (keeping the day where the month has it), Enter picks
  and Esc closes. Every target is at least 36px, and the picker is 300px
  wide, so it fits a 320px phone. A stored value that isn't a day
  (`'02-30'`, older free text) shows on the button as written, nothing
  picked.
- **`inPlace.monthDay({ value, save, required?, format?, locale?, placeholder? })`**:
  the preset for editing one in place. The picker opens with the field
  and a day picked saves; choosing another month doesn't. Clear saves
  `null` unless `required`. It refuses a day the month can't have
  ("February has 29 days") and anything not `'MM-DD'` ("Pick a month and
  day"), before anything is sent, and reads at rest as "Mar 14" (a value
  that isn't a day reads as written). `monthDay` is also a part kind for
  `inPlace.fields`, for a yearly range saved as one; the package adds no
  rule across the two, since a range can run over New Year.
- **`formatMonthDay(value, format?, locale?)`**, **`isMonthDay(value)`**,
  **`monthDayProblem(value, locale?)`** and the type **`MonthDay`**: the
  day in the locale's order, never a year; whether it's a real day; and
  why not, or `null`. New types: `MonthDayFieldProps`,
  `InPlaceMonthDayConfig`.
- **What an app must do to use it:** for a field held as `'MM-DD'`, put
  `type: string` with
  `pattern: '^(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'` in
  `openapi.yaml`, and have the backend refuse a day the month can't have
  (the pattern lets `02-30` through) as a 422 on the field. On the form,
  swap the text box for `MonthDayField` in a `Controller`, with
  `.refine((v) => v === '' || isMonthDay(v), …)` in the schema; in the
  table and the view, show `formatMonthDay(value)`; editing in place,
  `inPlace.monthDay`. Stored text in another shape (`3/14`) needs a
  migration to `'MM-DD'`; until then it shows as written and is refused
  until a day is picked. `add-an-entity.md` step 6 ("A `month-day`") and
  the plan template's `month-day` type say the same.
- **Checks**: `e2e/month-day-field.spec.ts` picks by mouse and keyboard,
  counts February's 29 days and April's 30, shows a stored `02-30` refused
  and replaced, measures the picker and its targets at 320px, edits in
  place (a pick saves, Esc gives up, Clear unsets, a required one has no
  Clear, a pair saves together) and runs axe on the open picker in both
  themes. `tests/month-day.test.ts` holds which values are days and how
  they read; `tests/edit-in-place-presets.test.tsx` the preset's checks.
  The four `app/MonthDayField` stories run through axe and the token check
  in both themes.
- cell-patterns.md pattern 18 "Presets" (the `monthDay` row, and a yearly
  range in "Several fields edited as one"); add-an-entity.md step 6; the
  entity-plan template's `month-day` type.

## 4.77.0 — Markdown on one line, headings pinned below a page's bar, and depth ramps

The UI package only; additive, no new dependency. Nothing changes for an
app until it passes one of the new props or uses the new classes (the
backend package's version moves with it, unchanged).

- **`inline`** on `<Markdown>`: a one-line value's Markdown (a table cell,
  a card's line, a summary) as a `<span>` of one run of words, in the font
  and colour of wherever it sits, with no block margins, so a row it's in
  keeps its height. Bold, italic, code and links keep their marks; every
  other mark is its words. A list or table written in it still reads: a
  list's items joined with " · " (numbers and task states kept), a
  table's rows as `Header: value` pairs, paragraphs with a space. A link
  opens in a new tab, and its click and Enter never reach the row or card
  it sits in.
- **`stickyTop`** on `DataTable`, with `stickyGroupHeadings`: how far from
  the top the pinned header and headings sit, for a page with a bar of its
  own pinned to the top. Any CSS length, resolved at the table, so a
  variable set per breakpoint gives a phone its own offset. A table wider
  than its box gets a box that much shorter than the screen instead, so it
  fits under the bar. Focus moved to a row clears the bar too.
- **Depth ramps**: five steps for each of the twelve categorical slots,
  shallow to deep, `--category-N-depth-1` to `--category-N-depth-5`, as
  `fill-category-N-depth-M` and `bg-category-N-depth-M`, each with
  `--category-N-depth-M-foreground` (`text-category-N-depth-M-foreground`).
  Values for light and dark; every palette takes dark's. Measured:
  each step clears 3:1 against the card and the page in light, dark and
  every palette; text on a fill clears 4.5:1; neighbours are at least
  ΔE 17.7 apart in light and 13.9 in dark (blue; navy 15.3, every other
  slot 17.4 or more), and 10.3 under simulated deuteranopia and
  protanopia; each step is darker than the last. Dark's gaps are smaller
  than the heat scale's because five steps of one hue that each clear 3:1
  on the dark cards have only the lightness band from about oklch 0.58 to
  1 to share.
- **Checks**: `e2e/markdown-inline.spec.ts` measures rows holding inline
  Markdown against a plain one at every density, at a desktop's and a
  phone's width, and clicks and presses Enter on links in a row and in a
  card with its own `onClick`; `tests/markdown-inline.test.tsx` holds what
  each block reads as. `e2e/data-table-grouping.spec.ts` reads the pinned
  bands below a page's bar (3.5rem on a phone, 3rem from md), on the
  page's scroll and in the table's own box. `patterns/DepthRamps` runs
  through axe and the token check in light, dark and every palette, and a
  check measures every step as a fill and a cell on the page and a card;
  `tests/depth-ramps.test.ts` holds the distances and contrasts from the
  values in `theme.css`. The `app/Markdown` Inline and `app/DataTable`
  Sticky groups below a bar stories run through axe and the token check
  in both themes.
- cell-patterns.md pattern 1 ("Markdown in a one-line value") and pattern
  21 (`stickyTop`); design-language.md "Depth ramps" and a line in
  "Written text (notes)".

**For apps:** to take it, bump and run `ui-foundation sync` (only docs
change) and `verify`; no other change. To use them: pass `inline` to a
`<Markdown>` in a cell or a card's line; pass `stickyTop` (a length or
`var(--your-bar-height)`) beside `stickyGroupHeadings` on a page that pins
a bar of its own, and give that bar a `z-index` above the table's
(`z-40`); map a category's levels to its ramp's whole class names, as
design-language.md "Depth ramps" shows.
## 4.76.0 — Tabs in EntityView, a mark beside the title, rail fields beside their labels

The UI package only; additive, no new dependency besides shadcn's `tabs`
primitive (added with the pinned CLI, on Base UI). Nothing changes for an
app until it passes one of the new props: a view with none of them
renders exactly as before.

- **`tab`** on an `EntityViewSection` (#303), main sections only: any
  main section with one adds a tab list to the top of the main column,
  one tab per name in the order the sections first give it, showing only
  the selected tab's sections. Sections with no `tab` stay above the
  list; rail sections ignore it and always show; on a phone with
  `mobileOrder="main-first"` the tabs come before the rail. The selected
  tab is `?tab=<slug>` (the entry replaced, its state kept, so a record
  in a dialog stays one); the first tab is the bare address, and an
  unknown slug opens the first. Arrow keys, Home and End move and select;
  each tab is 44px tall on touch; a long list scrolls sideways on its
  own. Every tab's sections stay mounted, so a field open in place keeps
  what was typed across a switch. Loading, not found and error are as
  they were. `entityViewTabSlug(name)` gives a tab's slug, to link to it.
- **`leading`** on `EntityView`: a mark or avatar left of the title,
  top-aligned, with the title, subtitle and badges beside it at every
  width.
- **`railFields="beside"`** on `EntityView` (`EntityViewRailFields`,
  default `stacked`): in the rail layout, each rail field's label to the
  left of its value, falling back to stacked where the rail's list is
  under 18rem.
- **`ui/tabs`**: shadcn's Tabs, now shipped as
  `@tristan2828/ui-foundation/ui/tabs`.
- **Checks**: `e2e/entity-view-tabs.spec.ts` (tabs at desktop and phone
  widths, in both layouts, by keyboard and by address, a field open in
  place across a switch, 44px on touch; the mark's place; labels beside
  and their fallback at 320px), `tests/entity-view-tabs.test.tsx`; the
  `app/EntityView` Tabs, Tabs column, Leading, Leading a mark and Rail
  fields beside stories run through axe and the token check in both
  themes and every palette.
- add-an-entity.md "The record view" (when tabs are worth it: three or
  more groups of long content; Notes outside them); design-language.md
  "A record's tabs, mark and rail".

**For apps:** to take it, bump and run `sync`; no other change. To use
tabs, add `tab` to the main sections to group. An app that already ships
its own `src/components/ui/tabs.tsx` deletes it and imports
`@tristan2828/ui-foundation/ui/tabs` (lint now rejects importing `@/components/ui/tabs`).
A record view that already uses `?tab=` for something else renames it
before adding tabs.

## 4.75.0 — Group headings pinned while scrolling, and a note on the phone chip

The UI package only; additive, no new dependency. Nothing changes for an
app until it passes one of the new props.

- **`stickyGroupHeadings`** on `DataTable`: while the rows are grouped
  (`groupBy` or a grouping), each heading sticks below the column header
  while its group scrolls, and the column header is pinned above it (with
  `header={false}`, the heading sits at the very top). Where it sticks is
  measured, so a header that wraps and every density work. When the
  columns fit, they stick to the page's scroll. When they're wider than
  their box, the table scrolls both ways in a box no taller than the
  screen and they stick to that. Focus moved to a row clears them. The
  table layout's alone, and an ungrouped table is unchanged.
- **`noteOnChip`** on `ModuleCard`: the card's `note` on its chip in a
  `ModuleStrip mobile="row"`, after the number, on the chip's one line
  and cut off past 96px, so the chips keep one height. It stays while the
  number loads and goes on an error, as on the card.
- **Checks**: `e2e/data-table-grouping.spec.ts` reads the pinned bands
  from the real layout at every density, at a desktop's and a phone's
  width, on the page's scroll and in the table's own box, sideways
  included; `e2e/module-card.spec.ts` measures the chips with notes. The
  `app/DataTable` Sticky groups stories and `app/ModuleCard` Row notes run
  through axe and the token check in both themes.
- cell-patterns.md pattern 21; design-language.md "A row of chips on a
  phone".

**For apps:** to take it, bump and run `sync`; no other change. Pass
`stickyGroupHeadings` to a grouped table, and keep `overflow` off its
ancestors: one with `overflow-hidden` becomes what the headings stick to.

## 4.74.0 — A heat scale for ordered values

The UI package only; additive, no new dependency. Nothing changes for an
app until it uses the new classes. The foundation had categorical slots
(unordered) and greys for charts, but nothing for values with an order.

- **`--heat-1` to `--heat-5`**, five opaque steps from cold (blue) to hot
  (red), as `fill-heat-*` and `bg-heat-*`, each with
  `--heat-*-foreground` (`text-heat-*-foreground`) for text on it. Values
  for light and dark; every palette takes dark's.
- **Measured:** each step clears 3:1 against the card and the page in
  light, dark and every palette; text on a fill clears 4.5:1; neighbours
  are at least ΔE 17.8 apart, and 12.6 under simulated deuteranopia and
  protanopia; each step is darker than the last, in both themes.
- **Rules:** design-language.md "Heat scale": ordered values only, not
  status and not categories; opaque; the value also shown as text or a
  legend; no data is not step 1.
- **Checks:** `patterns/HeatScale` runs through axe and the token check
  in light, dark and every palette; a new check measures every step, as
  a fill and as a cell, on the page and a card. `tests/heat-scale.test.ts`
  holds the distances and contrasts from the values in `theme.css`.

**How an app adopts:** bump, run `ui-foundation sync` (only docs change)
and `verify`. To use it, map your values to the five steps with whole
class names, as design-language.md "Heat scale" shows.

## 4.73.0 — Page links in notes, "/page", and PageTrail

The UI package only; additive, no new dependency besides shadcn's
`breadcrumb` primitive (added with the pinned CLI, on Base UI). Nothing
changes for an app until it passes the new props: notes and every link
in them render and save as before.

Child pages in notes, to any depth, without blocks: a page is an
ordinary Markdown link, `[Getting Started](/notes/12/pages/3)`, so
notes stay Markdown as written and `RichTextEditor` keeps Milkdown and
its block-by-block merge. The app keeps the pages; the package only draws
and makes the links, and never knows where pages live or how deep.

- **`pageLink?: (href) => PageLinkInfo | null`** on `<Markdown>` and
  `RichTextEditor`. For a link the app marks as a page (`{ title?,
  removed?, onRestore? }`), it draws a page link: the page icon and the
  title (the app's title on `<Markdown>`, the words as written in the
  editor), opening in this tab through the router. Alone in a paragraph
  it's a page line, a row of its own. A removed page shows "Page removed"
  and, with `onRestore`, a Restore button (a refusal is a toast in the
  gateway's words). Every other link is unchanged. The editor draws all
  of it with decorations: the Markdown is never touched, and the look
  follows the app's answers as they change.
- **`onCreatePage?: (title) => Promise<href>`** on `RichTextEditor`:
  "/page" in the slash menu, and Turn into page on the floating toolbar
  for selected words, open a title box (the selected words to start
  with), await the app's new page and put in `[title](href)` where the
  "/page" or the words were, as one undo step. A rejection shows in the
  box (`messageOf`) and leaves the text as it was.
- **`PageTrail`** (`crumbs: { label, href? }[]`): the record, every page
  above, and the page itself, on one line. When it doesn't fit, the
  crumbs after the first fold into a "…" menu until it does, the page's
  own name cut short on a phone.
- New exports: `PageTrail`, `PageCrumb`, `PageTrailProps`,
  `PageLinkInfo`, `PageLinkResolver`, `CreatePage`; and
  `@tristan2828/ui-foundation/ui/breadcrumb`.
- **Checks**: unit tests for page links in `<Markdown>`, a page link
  byte for byte after an edit elsewhere (mergeMarkdown, and the
  `pageLinks` fixture through the real editor's round trip), the slash
  menu's Page item and the trail's folding; `e2e/page-links.spec.ts`
  follows, restores and makes pages (a refusal included) and folds the
  trail at desktop and phone widths. The `app/PageLinks` fixtures (read,
  edited, trail) run through axe and the token check in both themes.
- add-an-entity.md "Pages in the notes" (the recipe); design-language.md
  "Written text" (the look).

**For apps:** to link pages from a record's notes, pass the same
`pageLink` to its `<Markdown>` and `RichTextEditor` (built from the
record's pages, already loaded), `onCreatePage` to the editor, and put
`PageTrail` on the page's screen. A page's own notes take the same
props. To take it: bump and run `sync`; no other change.

## 4.72.0 — Edit-in-place presets, a link field, fields edited as one, lists grouped and filtered

The UI package only; additive, no new dependency. Nothing changes for an
app until it uses one of these; every existing `editInPlace` field and
list works as before.

- **`inPlace` presets**, one per kind of control: `inPlace.text`,
  `.number` (`min`, `max`, `integer`, `unit`), `.date`, `.money` (two
  decimals, saved as the API's decimal string `"1234.50"`, shown as
  `$1,234.56`), `.select` (a fixed list, `render` for a badge) and
  `.reference` (another record, searched as you type through the app's
  own `search(text)`). Each carries its control, its check (the message
  under the field, nothing sent) and how the value reads at rest, so a
  field is one line: `{ label: 'Budget', edit: inPlace.money({ value,
  save }) }`. `EntityViewField.value` and `EditableValue`'s `children`
  are optional now and default to the edit's new `shown`.
- **`inPlace.link`**: a link's address and an optional label, edited as
  two boxes, URL and Label, and saved as one `{ url, label }` the app maps
  to its own fields. At rest it's `LinkCell`'s link (now exported as
  `LinkOut`): the label, else the address's host, opening in a new tab
  with `noopener noreferrer`. The address is checked by **`linkRule`**,
  LinkCell's rule, exported with `linkHref` and `linkHost`; LinkCell
  uses the same one.
- **`inPlace.fields`**: two or more fields edited as one value and saved
  in one PATCH, with a `rule` across them (a model and an effort that
  must agree). Each part is a preset's control under its own label; a
  part's own check, or a 422 naming its field, shows on that part, and the
  rule's message on the pair. It's built on two new `editInPlace` options
  any field can use: `fieldErrors` (which of the value's fields a refusal
  is about) and `errorsOnFields`; a control gets them as `errors`.
- **Lists in place** (`editInPlace({ kind: 'list' })`) gain:
  - `groupBy` (`key`, `label`, `order`): items under headings, each group
    its own rows, moves (within the group) and Add (`newItem(group)`);
  - `filter`: only some items shown, the rest kept as they are, a move
    swapping with the next one shown;
  - `duplicate`: ListEditor's Duplicate button, the copy saved right
    after the item;
  - `name` (the list's field on the record): a 422 at
    `checklist.2.text` reaches item 2's row as `errors.text`, shown on
    that field with `errorsOnFields` rather than under the row;
  - `itemForm`: the row gets `form`, a react-hook-form form of the list
    with the draft in it, so the form's own row (`form.register`, a
    `Controller`, `formState.errors`) works in place unchanged, its
    refusals set on it.
- **Checks**: unit tests for every preset's check and look, a pair's
  part errors, `linkRule` and `linkHost`; `e2e/edit-in-place-presets.spec.ts`
  edits each preset, the pair and the link, with axe on their open and
  refused states in both themes; `e2e/editable-list.spec.ts` covers the
  grouped, filtered, duplicated and react-hook-form lists. The fixtures
  `app/EditInPlacePresets` and `app/EditableList` "Grouped And Filtered"
  run through axe and the token check in both themes and every palette.
- cell-patterns.md pattern 18 "Presets", "Several fields edited as one",
  "A link and its label" and "A list of sub-items"; design-language.md
  "Values edited in place"; add-an-entity.md's edit-in-place step.

**For apps:** Homebase drops its per-module wrappers
(`health-edits.tsx` and Finance's copy) for `inPlace.*` one-liners where
the control is a plain box, number, money, date, select or reference;
replaces its two-select `multi` editInPlace for the model and effort with
`inPlace.fields` and the rule; replaces the `LinkCell` it shows instead of
editing a link with `inPlace.link`; and retires the four list-in-place
stopgaps from its E1 pass: a grouped or filtered list (`groupBy`,
`filter`), the one-form-per-item bridge (`itemForm` with `name`), its own
duplicate (`duplicate`), and item refusals shown under the list (`name`
with `errorsOnFields`). To take it: bump and run `sync`; no other change.

## 4.71.0 — Records over any list or parent page; MCP instructions, descriptions, text edits and answer notes

Both packages; additive, no new dependency, no migration. An app that
changes nothing sees one difference: the MCP server's built-in
instructions are now written from its entities (below).

**UI package: `RecordDialogRoute`**

- **`listPath`: a list that isn't the record's parent route.** A list at
  `/things/list` opens `/things/12` in the dialog over it, the list still
  drawn behind; Esc, Close and Back go to `/things/list` as it was; a deep
  link or reload of `/things/12` is the record's full page. The route the
  two share wraps them, and the list's own route has no element:
  `{ path: 'things', element: <RecordDialogRoute list={<ThingsList />} listPath="list" label="Thing" />, children: [{ path: 'list' }, { path: ':id', element: <ThingView /> }] }`.
  Without `listPath` nothing changes (the nested pattern).
- **A sub-record over its parent's page**, documented and covered: the
  parent's page is the `list`, the sub-record its child, `fullPage={false}`.
  `/parents/7/children/31` opens over `/parents/7`, Esc goes back to it,
  and a reload is the dialog over the parent again. The sub-record's view
  is its ordinary `EntityView`. Keep the parent's other routes (its
  `edit`) siblings, not children.
- Fixtures `app/RecordDialog` "List at its own path" (open, deep link)
  and "Sub-records" (open, deep link); `e2e/record-dialog.spec.ts` has five
  new tests, axe in both themes on the two open stories.
  add-an-entity.md "How a list opens a record".

**Backend package: MCP**

- **`register_instructions(text, replace=False)`** (or
  `register_entities(ENTITIES, instructions=...)`): the app's own server
  instructions, after the built-in ones (or instead, with `replace=True`).
  The built-in line about deleting is written from the registered
  entities: "Nothing can be deleted" only when none has `delete`/`restore`,
  otherwise which ones can, soft only with restore.
  `routers.mcp.INSTRUCTIONS` is deprecated: an app that still assigns it
  keeps sending its text until it moves to `register_instructions`.
- **`McpEntity.description`**: a sentence on what the entity is, shown
  beside its name in `search`, `list` and `create`.
- **`McpEntity.text_edits` and the `edit_text` tool**: for each long-text
  field named, a chat replaces one passage (`old` → `new`; refused, saving
  nothing, when `old` is missing or found more than once) or appends text
  on a new line. Saved and logged as `update`. `check_entities` refuses a
  name that isn't a text field of `update_schema`, or is `script_only`.
- **`register_answer_note(note)`**: `note(caller, tool, arguments,
  entities)` (plain or async), given the entities whose records the
  answer shows, returns text appended to the answer, or `None`. Not called
  on a refusal; one that raises is reported and left out.
- The template's Widget has a `description` and `text_edits=("description",)`
  (tests/test_mcp.py over HTTP). add-an-entity.md "What a chat is told
  about an entity"; deploy.md "AI chats (MCP)".

**For apps**

- To take it: bump both packages; nothing else is required.
- **Homebase** deletes its stopgaps: the nested route for one log's
  records and the list route that couldn't open `/x/:id` (use `listPath`),
  the missing sub-record dialog (the parent page as `list`), the patch of
  `routers.mcp.INSTRUCTIONS` (`register_instructions`), the
  `<field>Replace`/`<field>Append` wrappers (`text_edits`), and the
  `call_tool` wrapper that appends a note (`register_answer_note`).
- Check what a chat is now told on connect: an app with soft-deleting
  entities no longer says nothing can be deleted.

## 4.70.0 — Links in the editor open on a click

The UI package only; no new dependency, no prop to set.

- **A click on a link in `RichTextEditor` opens it in a new tab**, as the
  read view's links do (`noopener`). Notes that are always the editor
  (`alwaysEditable`, `inline`) used to place the caret in a link and
  never follow it. A tap on a phone opens it too, and a read-only editor
  opens it in a new tab rather than this one.
- Only a plain click with nothing selected: a drag over a link's words
  selects them, Shift+click extends the selection, and Alt+click is left
  alone. The address goes through `linkHref` again, so a link that came in
  with the Markdown and isn't a web, email or on-site address
  (`javascript:`) stays text.
- To edit a link's words, put the caret in them from the keyboard or drag
  over them; Ctrl/Cmd+K edits its address, as before. Links in the editor
  show a pointer cursor.
- cell-patterns.md "Always editable". An app whose own tests click into a
  link to put the caret there should place it from the keyboard instead.
## 4.69.0 — ColorSwatch, a colour stored as data

The UI package only; additive, no new dependency. Nothing changes for an
app until it uses it.

- **`ColorSwatch`** (`color`, `label`, `size`): a small swatch filled with
  a colour the user stored (a paint's hex, a label's colour), beside its
  name. The fill is an inline style from the prop, so the ESLint token
  rule needs no exception. The swatch is `aria-hidden`, and `label` is a
  required string, so the colour is never the only way to tell.
- **The value is validated**: a hex in 3, 4, 6 or 8 digits, the `#`
  optional. A missing or invalid one draws the empty swatch, a dashed ring
  with no fill, and paints nothing. **`storedColor(value)`** is the same
  check (the colour normalised, or `null`), for a form's schema.
- **The ring is `border-muted-foreground`**, measured at 3:1 or more
  against the page, a card, a muted surface, a table row and a Badge's
  wash in light, dark and all four palettes (lowest 3.69:1). `--border`
  and `--input` fall under it.
- **Sizes**: `default` 16px (a cell's icon), `sm` 12px (a Badge's icon).
- **Checks**: the fixtures `app/ColorSwatch` run through axe and the token
  check in both themes and every palette. A new check measures each
  swatch's ring against what's behind it. The token check exempts only a
  swatch's background, and only while it equals the swatch's own
  `data-color`.
- design-language.md "A stored colour"; cell-patterns.md pattern 24.

**For apps:** Homebase replaces `src/modules/house/shared/finish-swatch.tsx`
with `ColorSwatch` (the paint's name as `label`), and its form's hex check
with `storedColor`.

## 4.68.1 — expectDataViewsLoaded on a phone with a ModuleStrip row

A fix in the UI package's `testing` export only; no new dependency, nothing
for an app to change.

- **Fixed: `expectDataViewsLoaded` waited for a hidden element.** It waits
  for the first `[data-state="success"]` to be visible. A page with
  `<ModuleStrip mobile="row">` renders, in each place, a `ModuleCard` and
  its chip, both with `data-state`, and shows one by viewport. On a phone
  the card is hidden and comes first in the document, so the wait never
  ended and every view check on such a page failed (`defineA11ySuite`'s
  `viewRoutes` and its nav pages, at a phone's width). It now waits for the
  first *visible* match.
- **Why the helper, not the card.** The card and its chip are both always
  in the DOM and CSS alone hides one, so no `data-state` can be dropped
  from either: the card's is what `ModuleCard`'s own tests and a desktop
  page's checks read, the chip's what a phone's read. Anything that waits
  on `data-state` has to ask for the visible one. Nothing else changes:
  `WidgetCard`, the hub's accordion, `DataTable` and `EntityView` keep
  their `data-state`, and the "none still loading" check is unchanged.
- Covered by `e2e/a11y-suite.spec.ts`: `defineA11ySuite` run on a new
  fixture page (`app/ModuleCard` "Row page") at a phone's width and at a
  desktop's.
- **For apps:** Homebase moves Training's pages from their own loop in
  `e2e/a11y-health.spec.ts` back into `viewRoutes`. To take it: bump; no
  other change. An app that worked around this with its own loop can fold
  those pages back into `viewRoutes`.

## 4.68.0 — Rows on this device

The UI package only; additive, no new dependency. An app that doesn't set
`rowsPicker` sees no change: every table stays compact.

- **`rowsPicker` on `FoundationProviders`**: the shell's look menu offers
  **Rows on this device**, Compact (the default: 4px cells, a 32px header)
  or Regular (8px, 40px, the size before 4.63). It sits under the palettes
  in an app with `palettePicker`, or in a menu of its own beside the
  light/dark toggle. The choice is kept in `localStorage`
  (`ui-foundation:rows`), so each device has its own.
- It rides on `<html>` as `data-rows="regular"`, so every table follows it
  with no prop: `DataTable`, the `Table` primitive and tables in notes. A
  `data-density` on a nearer ancestor still wins (a hub's compact wrapper).
- `useRows()`, `ROWS`, `ROWS_LABELS`, `ROWS_STORAGE_KEY` and `isRowsName`
  are exported. The palette's store now shares its code with the rows'
  (`lib/device-choice.ts`); its behaviour is unchanged.
- design-language.md "Density", "Rows on this device". To take it: add
  `rowsPicker` beside `palettePicker`, and check any cell with an inline
  editor or a button at both heights.

## 4.67.1 — Zebra rows in compact tables in notes

A fix in the UI package's CSS only; no new dependency, nothing for an app
to change.

- **Fixed: a table in notes striped only in the boxed look.** Since 4.62.0
  the compact look (the default, for `<Markdown>` and `RichTextEditor`)
  put its header row on the heading band and left every body row bare, so
  only the first row was tinted; before 4.62.0 notes tables were zebra
  striped like DataTable. Both looks now stripe their body rows with
  `--table-stripe`. A coloured cell keeps its wash, a row header its muted
  fill, and a cell picked by dragging in the editor keeps its highlight on
  a striped row (in boxed too, where the stripe used to cover it).
- DataTable's stripe is unchanged: it was never affected.
- An app that styled `.prose-table` rows itself should check its tables.

## 4.67.0 — Search one group of entities

The backend package only (`ui-foundation-backend`); additive, no new
dependency. An app that sets no `group` sees no change.

- **`McpEntity.group`**: the part of the app an entity belongs to
  (`group="health"`), lowercase words joined by -. The backend refuses to
  start on one that isn't.
- **`search` takes an optional `group`** and looks only in that group's
  entities. It's offered (an `enum` of the groups, and each group's
  entities in the tool's description) only when some entity has a group.
  An unknown group is a refusal naming the ones there are; nothing found
  is "Nothing in <group> matches '<query>'."
- add-an-entity.md "Searching one part of the app".

## 4.66.0 — Toggle headings: only the headings you choose fold

A change to what folds, in the UI package only; no new dependency. An
app that folds notes (`foldKey`) sees no fold buttons until someone makes
a heading a toggle one; nothing in its data has to change.

- **Toggle headings**, Notion's: a heading that folds what's under it. In
  the Markdown it's Notion's own attribute at the heading's end,
  `## Safety {toggle="true"}`, so a chat that writes Notion's Markdown
  writes one, and a plain heading stays plain Markdown. `<Markdown>` and
  the editor never show the marker; it isn't part of the heading's words,
  so a heading's fold id (`2:Safety`) is the same plain or toggle.
- **Only toggle headings fold.** With `foldKey`, a plain heading has no
  fold button and no room kept for one, and hides nothing, even when its
  id was stored as folded before; it still ends the sections above it.
  Every heading in a text written before 4.66.0 is plain.
  `NotesOutline` still lists every heading, plain or toggle, and shows
  Fold all and Open all only when a toggle heading has something to fold.
- **Making one in the editor:** the slash menu has Toggle heading 1, 2
  and 3 after the plain headings (`/toggle`); `>## ` at a line's start
  makes a toggle `##` (`># ` and `>### ` likewise); the fixed toolbar's
  Toggle heading turns the heading the caret is in into a toggle one and
  back, its level kept (a line that isn't a heading becomes a toggle
  `##`). Heading 1 to 3 make a plain heading.
- `foldable={false}` (4.59.0) stays: it hides the fold buttons on toggle
  headings too, a page-level switch.
- No new exports. The Folding stories' `#` and `##` are toggle headings and their `###`s
  plain, with specs for both kinds, the `>## ` shortcut, the slash
  items, the toolbar button and the round trip (`toggleHeadings`).

## 4.65.0 — Every list says how it opens a record

New props and an opt-in lint rule. The UI package only; no new
dependency. Nothing for an app to change unless it opts in.

- **`DataTable` takes `opens`**: how a row opens its record, one of the
  foundation's ways. `{ kind: 'dialog', to }` opens it in a dialog over
  the list (the record also has its full page), `{ kind: 'dialog-only',
  to }` the same with no page of its own, `{ kind: 'page', to }` its own
  page, `{ kind: 'panel' }` the `detailPanel`, and `{ kind: 'rows' }`
  nothing (every value edited in its row). A click on the row, Enter on
  it, and a click on a link in the row to the record's own address (the
  name cell, kept a plain `<Link>`) open it; so does a click on a card's
  link to it in a card layout. A modified click still opens the link in
  a new tab; other links and controls keep their own click; `onRowClick`
  wins when given. It reads the router through its contexts, so a table
  outside a router still renders.
- **`RecordDialogRoute` takes `fullPage`** (true by default). `false` is a
  record with no page, only the dialog: no Open full page, and its
  address opened any other way (a deep link, a link from another page)
  is the dialog over its list.
- **`uiFoundation({ requireTableOpens: true })`** makes a `DataTable`
  without `opens` a lint error (`TABLE_OPENS`, exported), so a change to
  how the foundation opens a record reaches every list. The template
  turns it on; an app opts in when its lists all say how they open.
- add-an-entity.md's "Opening a record over its list" is now **"How a
  list opens a record"**, with the five kinds and when each fits; the
  entity plan's List screen says which a list uses. A new subsection,
  **"The record view"**, gives every record one shape, the same in a
  dialog and on its page: the title, a summary line and badges edited in
  place, Delete and the record's own commands in the header (no Edit), a
  strip of key numbers, then the facts in the rail beside long text, every
  value edited in place. The entity plan's View screen points at it. New RecordDialog
  stories (Dialog only, its deep link and from another page, Rows open
  their page) with specs, and Dialog only's deep link through axe in
  both themes. Focus coming back from a dialog lands on the row's own
  link when it has one.

## 4.64.0 — LineChart levels: a value that is one of a few named steps

A new prop. The UI package only; no new dependency. Nothing for an app to
change.

- **`LineChart` takes `levels`**, the names of a few steps, lowest
  first (`['Very low', 'Low', 'Moderate', 'High']`), for a value that is
  one of them and holds until it changes: a confidence, a severity, a
  stage. Each point's y is its step's index. The steps are named down the
  plot's left with a faint dashed rule at each; the range is every step,
  whatever the values, so a move of one step looks like one step, not the
  plot's whole height; and the line holds each value until the next point,
  then steps. Values read by their names in the mark, the summary and the
  table unless `formatY` is given, and the summary lists the steps.
  Without `levels`, nothing changes. A new `app/LineChart` story, Levels,
  runs through axe and the glyph check in both themes.
  design-language.md "A value over time".

## 4.63.3 — A HEIC with no type; a folded card ends at its header

Fixes found in an app. The UI package only; no new dependency. Nothing
for an app to change.

- **A `.heic` or `.heif` with an empty type is judged by its name.**
  Windows and some Android pickers hand over a HEIC photo with an empty
  `File.type`, so `ImageField` and the rich-text editor's upload refused
  it even where `image/heic` (or `image/*`) is accepted. With no type, a
  `.heic` or `.heif` name now counts as `image/heic` or `image/heif`,
  and the file is accepted or refused exactly as a typed one would be.
  Any other file with no type is still refused.
- **A folded WidgetCard ends at its header.** Folded (by `collapsible`
  or a `WidgetCardGroup` accordion, `accordion="mobile"` on a phone
  among them), a card kept its bottom padding under the header, an empty
  strip, because the hidden body still counted as its last child. A
  folded card now drops that padding and the header's bottom border. A
  check on WidgetLayoutSheet's Default story at phone width.

## 4.63.2 — Two palette fixes: invalid fields, crowded headers

Fixes found applying 4.63.0 to an app. The UI package only; no new
dependency. Nothing for an app to change.

- **An invalid field's typed text stays readable under a palette.** An
  invalid `Field` turns its text the danger shade, and the value in its
  `Input`, `Textarea` or `Select` inherited it: 4.28:1 on a palette's
  input fill, under 4.5. Under a palette those controls keep
  `text-foreground`; the label, border, ring and message stay danger. A
  new `ui/Input` story, Invalid with values, runs through axe in every
  palette.
- **EntityView's header keeps room for the title.** Its actions were
  `shrink-0`, so a record with many of them (eight, at 36px) took the
  whole row and left the title 0px wide, a letter per line. The title now
  keeps at least 16rem beside them, and the actions wrap, right-aligned.
  A new `app/EntityView` story, Many actions, with its own check.

## 4.63.1 — The a11y suites check palettes

A fix for apps that take 4.63.0's palettes. The UI package only; no new
dependency.

- **`defineA11ySuite` and `defineDataEnvironmentBannerSuite` take
  `palettes`.** A palette forces the dark theme, so their light run
  (which waits for `<html class="light">`) failed on every page of an app
  with one. Given `palettes`, each suite checks those palettes, dark,
  instead of light and dark: each is saved as the device's choice before
  the page loads, and the test waits for its `data-palette` on `<html>`.
  Tests are named `accessibility (<palette>)`. Without it, nothing
  changes. design-language.md "Palettes".

**An app with a palette:** pass `palettes: ['<its default>']` to each
`defineA11ySuite` call and to `defineDataEnvironmentBannerSuite`, and
`palettes: PALETTES` on the spec that covers the shell.

## 4.63.0 — The shared UI style: palettes, sizes, glow

The shared style guide, in three parts, for every app. Additive in its
API, so a minor, but **every screen changes size**: 36px buttons and
fields, 28px page titles, compact table rows. The UI package only; no new
dependency.

- **Palettes.** Four dark looks: `indigo-cyan`, `indigo-rose`,
  `graphite-periwinkle`, `violet`. `<FoundationProviders palette="…">`
  names the app's default and forces the dark theme (the header's
  light/dark toggle goes; printed notes still print light), and
  `palettePicker` puts a palette menu in its place, remembered on the
  device. `usePalette()`, `PALETTES`, `PALETTE_LABELS`, `isPaletteName`,
  type `PaletteName`. `pwa({ palette })` takes the installed app's
  colours from it. In a palette the focus ring is the accent, links are
  accent light, and the status colours are text shades (fills keep their
  deeper shades). Two colours are a shade off the guide, to pass 4.5:1:
  Violet's text on its accent and the shared danger text
  (design-language.md "Palettes").
- **Sizes and shapes**, with or without a palette: radius 9px (fields
  about 7px); buttons 36px with 16px sides, semibold, a press that shrinks
  to 96% (`sm` 32, `lg` 40, the icon sizes to match); inputs, selects and
  input groups 36px; an 18px checkbox; cards with a border, a soft shadow
  and a tinted header bar when a `CardHeader` comes first; a pill badge
  whose default is a soft accent tint (`variant="solid"` is the old
  filled one); a stronger blur behind dialogs and sheets; a 28px page
  title, headings at -0.02em, body text at line 1.5; 120ms transitions.
- **Compact table rows by default**: 4px around the line, a 32px header.
  `data-density="compact"` keeps them so and still tightens a hub's cards.
- **Glow, under a palette only**: the primary button glows on hover,
  keyboard focus and press, with a shine across it on hover (not under
  reduced motion); hub tiles (`ModuleCard`), widgets (`WidgetCard`),
  `Board` cards and a `DataTable` card layout's `Card`s get an accent edge
  on hover (`glow-edge`, a utility an app's own cards can take); a
  slider's thumb glows. The `palette:` variant is the app's own way in.
- **`ui/slider` and `ui/progress` ship in the package** (shadcn's, the
  thumb glowing in a palette, the bar 4px). An app with its own copies
  deletes them and imports the package's; lint insists.
- The `link` variants of Button and Badge read in `--link`, never the
  accent.

To take it: bump, `npx ui-foundation sync`, then look over your own
screens for what the 36px controls and 28px titles push out of place
(toolbars that line a button up with a fixed-height element, chips).
With a palette, pass `palette` (and `palettePicker`) to
`FoundationProviders`, and run your axe specs in it (with the theme forced
dark, a light and a dark run are the same).

## 4.62.0 — Tables in notes: columns that fit, grips, two looks

Additive, so a minor; the UI package only. No new dependency, and
nothing new is written into the Markdown. Tables in `RichTextEditor` and
`<Markdown>` look better, fit their words and are edited from their own
menus.

- **Columns fit their words.** A table is as wide as its text, never
  stretched across the field: a cell wraps at about 18rem, and a
  right-aligned column (numbers) never wraps and uses tabular figures.
- **Two looks, `tableLook`** on both renderers: `'compact'` (the default),
  a full grid of hairlines with tight cells and the header row on the
  heading band, or `'boxed'`, a rounded box with roomier cells, a muted
  header row and zebra rows. Type `TableLook`.
- **Grips, Notion's way**: hovering a cell (or the caret in one) puts a
  grip on its column and on its row. The column's menu inserts, moves
  and deletes columns, aligns the column, sorts the rows by it, turns
  the header column on (the first column) and colours the column; the
  row's inserts, moves, deletes and colours the row. A right-click, or
  Shift+F10 (or the menu key) with the caret in a cell, opens the cell's
  menu: its colour, its row's and its column's items. Each is one undo
  step.
- **Kept as Markdown already writes it**: a coloured cell is its whole
  text in a highlight (`=={green}$4.99==`, the four highlight washes),
  painted in both renderers; a header column is a first column of bold
  cells, drawn as row headers (`<th scope="row">` in `<Markdown>`).
  Sorting rewrites the rows' order (Ctrl+Z puts it back), numbers by
  value. An empty cell can't hold a colour.
- **The toolbar's Table menu is gone**: its Table button only puts a
  table in (also `/table`); the grips and the cell's menu do the rest.

For an app: nothing to change. Tables already in notes keep their
Markdown and get the compact look; pass `tableLook="boxed"` to both
renderers for the other. An app that styled `[data-slot=table-container]`
or a notes table's cells should check them.

## 4.61.1 — A rich-text field shows a value that arrives after it

A fix, so a patch; the UI package only. No new dependency, nothing to
change in an app.

- **`RichTextEditor` follows `defaultValue`.** It read its Markdown once,
  when it mounted, so an edit form whose record loaded just after the
  editor (the editor's code already cached, as on a second Edit) showed
  an empty field while the form still held the text. Now a new
  `defaultValue` the editor didn't report itself (a loaded record, a
  reset) replaces the text. Its own edits passed back as the value change
  nothing, so typing keeps its caret, and a caller that never passes
  `onChange` back keeps its text. An app that remounted the editor to get
  around this (a `key` on it) can drop that.

## 4.61.0 — A record's notes printed on their own

Additive, so a minor; the UI package only. No new dependency. A record's
long text (a visit's prep and questions, a guide) prints alone, to take
along on paper.

- **`print` on an `EntityView` section**: marking any section adds a
  **Print notes** button to the header (`printLabel` renames it). It
  prints the marked sections alone under the title and subtitle, from a
  copy put in `<body>` while the print dialog is open: no sidebar,
  header bar, rail or buttons, and light paper even in the dark theme.
  Fields sections print as label/value rows. The browser's own print
  (Ctrl+P) is unchanged.
- **On paper, `<Markdown>`** keeps its headings and bullets, prints
  whole (nothing folded, no fold buttons, task boxes as pictures), and
  rules its tables all round, never cut off at the scroll box, with
  each body cell tall enough to write in.
- **`print: { answerSpace: true }`** leaves room under each item of the
  section's numbered lists, for questions answered by hand.
- **`usePrinting()`**: true inside the printed copy, for a section's
  own content that prints differently from the screen.

**How an app adopts:** mark the sections to print with `print: true`
(`{ answerSpace: true }` for questions), docs/foundation/add-an-entity.md
"Notes worth taking on paper". An app's own print rules keyed on its own
markup keep working.

## 4.60.0 — Checklists in notes: typed in the editor, ticked where they're read

Additive, so a minor; the UI package only. No new dependency. A task's
checklist can live in its notes as Markdown task items (`- [ ] item`,
`- [x] done`), edited and ticked without a field of its own.

- **`[] ` at a line's start** in `RichTextEditor` makes it a checklist
  item (`[x] ` a ticked one), on a plain line or in a bulleted item.
  Enter makes the next item, **its box unticked**: before, Enter after
  a ticked item made another ticked one. Enter in an empty item ends the
  list, as in a bulleted one. The toolbar's Task list button, Block+4
  and `/todo` are unchanged.
- **`onTasksChange` on `<Markdown>`**: the text's task boxes become
  checkboxes, each named for its item, reachable with Tab and ticked
  with a click or Space, without opening an editor. A tick calls it with
  the whole text, only that item's `[ ]`/`[x]` flipped, for the app to
  save. Without it (the default) the boxes stay pictures.
- **`countTasks(markdown)`** → `{ done, total }`, for a list's "2/5"
  column; nested items count, plain items and code blocks don't.
  **`toggleTaskAt(markdown, offset)`** is the flip `<Markdown>` uses.
- `<Markdown>`'s nested task items now indent under their parent, and a
  loose item's second paragraph lines up with its words.

**How an app adopts:** nothing to change. To tick a record's checklist
on its page, pass the field's save as `onTasksChange`
(docs/foundation/add-an-entity.md, the Markdown long text).

## 4.59.0 — Headings can stay plain, and release jobs time out

Additive, so a minor; no new dependency, nothing for apps to do.

- **`foldable={false}`** on `<Markdown>` and `RichTextEditor` keeps
  headings plain (no fold buttons, nothing folded) even when a `foldKey`
  is given, for a page-level switch. What was folded is remembered for
  when it's on again. Default `true`.
- **Release workflows** give every job a `timeout-minutes`, so a hung
  `release-smoke` can no longer hold the next release in the queue.
- 4.50.1's heading dash is a proper UTF-8 character on main already;
  CHANGELOG.md has no other non-UTF-8 bytes.

## 4.58.0 — A record opened in a dialog over its list

Additive, so a minor; the UI package only. No new dependency. A list read
one record at a time (a board's cards, a backlog) can open a record in a
centered dialog over itself instead of going to the record's page, the
address staying the record's (docs/foundation/add-an-entity.md "Opening
a record over its list").

- **`RecordDialogRoute`**: the list route's element, with the record's
  route as its child. Opened from the list, the record is a dialog over
  it; the list stays mounted at the address it was opened from (its
  search, filters, sort and page unchanged). Back, Esc, the backdrop and
  Close go back to the list, focus back on what opened it. The dialog's
  bar has **Open full page**. A deep link, or a record opened from
  another page, is the full page.
- **`useOpenRecord`**, **`<RecordLink>`** and **`recordDialogState`**
  open a record over the list (a row click, a card's link, a `<Link>`'s
  `state`); **`useRecordDialog`** gives a screen inside the dialog its
  `close` (null on the full page).
- **`EntityView`** in a dialog: its title names the dialog, the back
  link gives way to the dialog's bar, and not found's way out closes the
  dialog. Unchanged on its page.
- **`DataTable`'s `onRowClick` works without a `detailPanel`**: the rows
  take a pointer, Enter and ↑/↓. Before, it only did anything alongside
  a panel.

To take it: nothing. To use it, follow the new add-an-entity section.

## 4.57.0 — Reminders on more channels than push

Additive, so a minor; the backend package only. No new dependency. An
app wanted reminders by email (and later a phone-alert app) as well as Web
Push, without copying the send-reminders job to do it: the job is the one
place that decides a reminder is due and stamps it once.

- **`senders` on `reminders.register()`** (and `send_due_reminders`):
  channels beyond Web Push by name, `{"email": send_email}`. A sender is
  `async (session, reminder)`; it returns `None` when sent or a
  `ChannelResult` (`"sent"`, `"failed"` with its `error`, or `"skipped"`),
  and an exception it raises is a failed result. A sender named `"push"`
  replaces the package's.
- **`channels`**: picks each reminder's channels (`"push"` and the
  senders' names), from a column of the app's. Left out, every reminder
  goes on every channel.
- **`on_sent`**: `async (session, reminder, results)`, called before the
  reminder's stamp is committed, so a last-sent time per channel lands in
  the same commit.
- **Per-channel results**: `run_due_reminders` (the same arguments)
  returns a `RemindersRun`, each due reminder's id, day and
  `ChannelResult` by channel; `send_due_reminders` returns its summary,
  which reads as before for push alone (`"1 due: 2 sent"`) and adds each
  other channel (`"; email: 1 sent, 1 failed"`).
- **A failed channel** doesn't stop the others; it goes to error
  reporting (tagged with the channel), and the reminder is still done for
  the day, so a channel that's down isn't retried every minute. Push with
  no device subscribed is `"skipped"`.
- **Fix:** with two reminders due in the same minute, the job's commit of
  the first expired the second (the jobs runner's session expires on
  commit), so reading it failed. The job reloads a reminder before using
  it.
- **Docs:** `reminders.md` "Channels beyond push".

**How an app adopts:** bump both packages and run `ui-foundation sync`.
Push-only apps change nothing. To add a channel, write its sender in the
app and pass it, with `channels` if each reminder picks its own and
`on_sent` to store per-channel results:
`reminders.register(model=MyReminder, senders={"email": send_email},
channels=..., on_sent=...)`. A new channel's key and outbound host are the
app's own settings.

## 4.56.0 — Fixtures replace Storybook

No export changes, so a minor. The package's browser tests no longer run
on Storybook: a small page of the package's own (`e2e/harness/`, built by
Vite) renders each component state by id, and the same checks run against
it (axe in both themes and at the large density, token colours, glyph
contrast, density and every behaviour spec). Nothing an app imports is
affected, and the three Storybook dev dependencies are gone.

- **`*.stories.tsx` are now `*.fixtures.tsx`**, typed by a local
  `Meta`/`StoryObj` (`src/fixtures/types.ts`); ids are unchanged
  (`app-board--default`).
- **`npm run harness`** serves an index of every fixture, with a theme and
  density picker, on :6180; `story.html?id=...&theme=dark&density=large`
  opens one. `playwright.harness.config.ts` replaces
  `playwright.storybook.config.ts`; `npm run verify` runs it.
- **Docs:** the synced docs say "the package's fixtures" where they said
  Storybook, and `column-options.md` drops its Storybook step.

**How an app adopts:** bump, run `ui-foundation sync` (only docs change),
run `verify`. Nothing else.

## 4.55.0 — Group icons, and a row click that isn't the panel

Additive, so a minor. No new dependency. A list grouped by a choice field
wanted the field's own visual in its heading, and a list with a side panel
wanted a click on a row to open the record's page, with the panel behind a
button of the app's.

- **`icon` on a grouping's options**: a node that leads the option's
  heading (and its card layouts' headings), hidden from assistive tech, so
  the heading says it in words and in the same visual the cells use.
- **`onRowClick` with `detailPanel`**: a click on a row (or Enter on it)
  runs it with the row instead of picking the row for the panel. A link or
  control inside the row keeps its own click.
- **`detailRow` and `onDetailRowChange`**: the row the panel shows,
  controlled by its row id (null for none), so a control of the app's own
  (a button in a row) opens it. Up and down, Escape and Close work as before.

**How an app adopts:** nothing changes until a prop is passed. To open a
page on a row click, pass `onRowClick={(row) => navigate(...)}` and open the
panel from a button that sets `detailRow`.

## 4.54.0 — Folding notes by headings, and NotesOutline

Additive, so a minor. No new dependency. A long note (tens of thousands of
characters, a dozen `#` sections) wanted structure without changing how
it's stored.

- **`foldKey` on `<Markdown>` and `RichTextEditor`**: each heading at the
  text's top level gets a button that folds what's under it, to the next
  heading of its level or higher. What's folded is remembered on this
  device under the key (localStorage) and shared by everything given the
  same key; the Markdown, and what the editor saves, never change. In the
  editor, Ctrl/Cmd+Alt+[ folds the section the caret is in and
  Ctrl/Cmd+Alt+] opens the heading it's on; the caret put inside a folded
  section opens it.
- **`NotesOutline`**: a text's headings (the top two levels by default,
  `depth`) as a list to jump with, with Fold all and Open all, beside a
  `<Markdown>` or editor given the same `foldKey`. A jump opens the
  sections around the heading and lands on its fold button.

**How an app adopts:** pass `foldKey` (named for the app and the record,
`"my-app:task:84:notes"`) to the notes' `<Markdown>` and editor, and put
`NotesOutline` with the same key and the notes' Markdown beside long
notes. Without `foldKey` nothing changes.

## 4.53.0 — FillInQueue: rows for every kind of value, fields as data, and groups

Additive, so a minor. `FillInQueue` (4.42) had only `FillInChoice`, a
row of toggle buttons; a page filling in records of several kinds (an
app's every module) needs a row for text, numbers, money and dates, a
way to draw a field it only knows as data, and a record's source.

- **`FillInInput`**: one text, long text, number, money (the currency's
  symbol before it) or date (`DateField`) value, labelled, with a
  suggestion as a dashed "Use $249.00" button under it.
- **`FillInSelect`**: one value from a list too long for buttons (a
  reference to another record), as a Select, with the same suggestion.
- **`FillInField`**: a field as an API describes it (`{ name, label,
  kind, choices, suggestion }`; `FillInFieldSpec`) drawn as the row its
  kind calls for: `FillInChoice` for up to nine choices, `FillInSelect`
  for more, `FillInInput` for the rest. Numbers keep their text as typed
  ("1." on the way to "1.5").
- **`groups` and `getGroup` on `FillInQueue`**: a record's source (icon,
  label, its own "3 of 12 filled") above its heading; with more than one
  group counted, each one's count under the bar.

**How an app adopts:** nothing to change. A fill-in screen can draw
fields from data with `FillInField` and name sources with `groups`
(`design-language.md` "Filling in what's missing").

## 4.52.0 — EmojiField: pick one emoji on a form

Additive, so a minor. No new dependency.

- **`EmojiField`**: one emoji, as a field like `DateField`. A button
  showing the choice opens a popup with a search box and a curated set of
  about a hundred emoji in groups (morning, body, food, home, work, play,
  outside, symbols), each with an accessible name and search keywords. The
  value is the emoji itself, or `''` for none; `clearable` adds Clear. It
  is not the whole of Unicode: a joined emoji can still be typed or pasted
  into a plain text field.

**How an app adopts:** import `EmojiField` from the package and use it in
a `Controller` where a text input took an emoji.

## 4.51.0 — Charts: a projection on LineChart, and MultiLineChart

Additive, so a minor. An app with balances over time wanted where they
may go next and several values on one plot.

- **`LineChart`'s `projection`**: `{ label, points }` carries the line
  on past its last point, dashed in the same colour, sharing the plot's
  ranges with the target. The mark stays on the measured points; a screen
  reader gets the projection's end in the summary and its rows in the
  table.
- **`MultiLineChart`**: several series on one plot, one x and one y
  range, each in a text tone (`info`, `success`, `warning`, `destructive`
  or `muted`) and solid or `dashed`, with an optional dashed target and a
  legend naming each series with its latest value. The same four states
  as `LineChart`; a screen reader gets a summary and a table with a column
  per series. Exported with `ChartSeries` and `ChartTone`.
- `design-language.md` "A value over time" covers both.

**How an app adopts:** nothing to change. Use `projection` or
`MultiLineChart` where a screen needs them.

## 4.50.1 — Board: the empty-column line clears 4.5:1

A fix, no API change. A column with no cards shows its `empty` line as
`text-muted-foreground` on the column's muted fill, which measured 4.34:1
in light, under AA. The columns now redefine `--muted-foreground` as
`--table-highlight-muted-foreground` (as 4.49.0 did for the picked row;
the usual grey in dark), so the line, the footer and the count read at
4.5:1. A new `EmptyColumns` story puts the line under axe in both themes.

**How an app adopts:** nothing. An app that darkened the empty line itself
can drop it.

## 4.50.0 — The notes editor: Full screen and Indent/Outdent for floating-toolbar fields

Additive, so a minor. 4.48.0's Full screen, Indent and Outdent sat on the
fixed toolbar only, so notes edited where they're read
(`toolbar="floating"`, as on a task page) had neither.

- **A tools strip** for `toolbar="floating"` fields: a small toolbar
  ("Editor tools") over the field's top right corner while the field has
  focus (or is full screen) with **Full screen**, and, on a touch screen
  or under 768px, **Outdent** and **Indent** for list items. The same
  buttons and keys as the fixed toolbar's; Alt+F10 reaches it when nothing
  else is showing; Esc gives focus back to the text, or leaves full
  screen. `toolbar={true}` and `{false}` are unchanged.

**How an app adopts:** nothing to change; an inline field with
`toolbar="floating"` shows the strip when focused.

## 4.49.0 — DataTable: muted text in the picked row clears 4.5:1

A fix, no API change. With `detailPanel`, the row whose panel is open
takes the muted fill, and `text-muted-foreground` in its cells measured
4.34:1 in light, under AA. The picked row now redefines `--muted-foreground`
as `--table-highlight-muted-foreground` (the darker grey `highlightRow`
already uses; the usual grey in dark). Axe covers a muted cell in an
open-panel row, both themes.

**How an app adopts:** nothing. An app that darkened muted text in the
picked row itself (`in-aria-selected:text-foreground`) can drop it.

## 4.48.0 — The notes editor: highlight, full screen, Indent and Outdent, a visible new task item

Additive, so a minor.

- **Highlight** in four colours (amber, yellow, green, red) from a
  Highlight menu on the fixed and the floating toolbar, or `/highlight`
  in the slash menu, and Remove highlight. Saved as plain Markdown:
  `==words==` (amber) and `=={green}words==` for the others. `<Markdown>`
  shows them too. New tokens `--highlight-amber`, `--highlight-yellow`,
  `--highlight-green`, `--highlight-red` (and `bg-highlight-*`), light
  and dark; the text on each keeps `--foreground`.
- **Full screen**: the fixed toolbar's last button makes the field fill
  the window (Esc or the button leaves); nothing is lost or saved by it.
- **Indent and Outdent** for list items (bullets, numbers, checklists),
  in the toolbar on a touch screen or under 768px, where there is no Tab.
- **A new checklist item** shows a "To-do" placeholder and the caret
  (its text box had no width).
- No new exports.

**How an app adopts:** nothing to change. Notes that contain `==x==`
typed on purpose now read as highlighted words.

## 4.47.2 — MCP: 4.47.1's failed tool, for a signed-in user

A fix, so a patch. 4.47.1's report of an unexpected tool error read
`caller.user.id` after rolling the session back, which expires the user
loaded by `/mcp`; reading it then is a lazy load, `MissingGreenlet` under
asyncio, so the error still escaped as a 500 for every real caller (the
package's test used a user outside the session). The report now uses
`caller.user_id`, saved while the user was loaded.

**How an app adopts:** bump both packages; nothing else changes.

## 4.47.1 — MCP: an error in an entity is a failed tool, not a 500

A fix, so a patch. Three things a chat's connector reported only as "The
connector's server isn't responding", retried for ever:

- **An unexpected exception in a tool** (an entity's `get`, `list`,
  `create`, …, or a router's `HTTPException` the entity didn't turn into
  a refusal) was a 500. It is now a failed tool result (`isError`) that
  names the error's class and message, scrubbed and capped as error
  reports are: "The fetch tool failed with an error in the app:
  AttributeError: …". The session is rolled back and the error is
  reported (`report_error`, tagged `mcp_tool`) as any 500 is.
- **`list` with a required filter left out** (an entity whose `filters`
  model has a required field, called with no `filters`) skipped the
  validation and raised inside the entity's `list`. The filters are now
  validated even when none are given, so it is the usual "Filters not
  understood" refusal naming the field.
- **`fetch` of a record related to an entity whose `title` is
  camelCase** (`"assetClass"`) read the title as an attribute of the
  related record, which is snake_case, and raised `AttributeError`. It
  is now read by wire name from the record's out model, as everywhere
  else.

**How an app adopts:** bump both packages; nothing else changes.

## 4.47.0 — Phone layouts: EntityView's main column first, ModuleStrip's row of chips

Additive, so a minor.

- **`EntityView` `mobileOrder`** (`EntityViewMobileOrder`): where the
  rail layout is one column (a phone, or a narrow content area),
  `main-first` puts the main column (Notes, a checklist) straight after
  the header and its `strip`, then the rail. `rail-first` stays the
  default. Two columns wide nothing moves: the rail is on the right
  either way, and with `main-first` the DOM (so reading and tab order)
  is main, then rail, matching left to right.
- **`ModuleStrip` `mobile="row"`** (`ModuleStripMobile`): below the
  sidebar's breakpoint the places become one sideways-scrolling row of
  chips, each its icon in its slot's colour, its name and its number: a
  skeleton while that loads, a dash ("Couldn't load" to a screen
  reader) on an error. The row scrolls inside itself, so the page never
  scrolls sideways. `tiles` (the default) keeps the three-column tiles;
  a desktop shows the cards either way.

**How an app adopts:** nothing changes until a view passes
`mobileOrder="main-first"` or a strip passes `mobile="row"`. An app that
re-ordered a view's sections itself at phone width, or kept its own row
of places beside a strip hidden on a phone, drops that copy for the
prop.

## 4.46.0 — DataTable's Group menu and detail panel; EntityView's subtitle and key numbers

Additive, so a minor.

- **`DataTable` `groupings`** (cell pattern 23): a Group menu at the end
  of the toolbar, None (the default: the table as it was) then each
  choice field the app lists (`DataTableGrouping`: `id`, `label`,
  `options`, `value`, `emptyLabel`). Groups follow the options' order; a
  multi-value field shows the row under each value; the grouped column
  is hidden. Each heading is a button (`aria-expanded`) that folds its
  rows, with its count and `groupSummary`'s line, and Fold all joins the
  menu while grouped. `grouping` / `onGroupingChange` control it.
- **`useTableUrlState`'s `grouping` and `setGrouping`**: `?group=` in
  the URL, then the one remembered under the new fourth argument's
  `groupStorageKey`, then None. A saved view's new `group` turns one on
  when pressed.
- **`groupSummary`** is given the group as a second argument
  (`{ key, label }`), for `groupBy`'s headings too.
- **`DataTable` `detailPanel`** (and `detailLabel`): a click or Enter on
  a row picks it (`aria-selected`, the muted fill, a `--primary` bar) and
  opens the app's panel beside the table from 64rem, a bottom `Sheet`
  below that. ↑/↓ move the pick while the list has focus; Escape and
  Close close it. A plain click on the row's title link picks the row
  instead of leaving; without the prop, rows are as they were.
- **`EntityView` `subtitle` and `strip`**, and **`KeyStats`**: a line
  under the title (a goal, editable in place), and the record's key
  numbers under the header, before both columns on a phone.

**How an app adopts:** nothing changes until a table passes
`groupings` or `detailPanel`, or a view passes `subtitle` or `strip`. To
group a list, pass `groupings` and wire `grouping`/`setGrouping` from
`useTableUrlState(filters, multi, views, { groupStorageKey })`.
## 4.45.0 — A hub's folded summaries, one card open at a time, and a Customize sheet

Additive, so a minor.

- **`WidgetCard`'s `summary`** (#263): one short value a folded card
  shows in its header (`3`, `"Due today"`), following the card's state:
  a small skeleton while loading, a muted dash (and "Couldn't load" to a
  screen reader) on an error, whose `ErrorState` is in the body when
  opened, and `emptySummary` (`"None"`) or nothing when empty. The
  chevron is described by it. A new `id` names the card (on its region).
- **`WidgetCardGroup`**: its cards fold one open at a time, and a click
  anywhere on a header (not its link or a control) toggles the card.
  `accordion="mobile"` does that only below the sidebar's breakpoint, so
  a desktop keeps each card's own `collapsible`; `accordion` (the
  default, `true`) at every width. `defaultOpen` names the card open at
  first.
- **`useWidgetLayout(pageKey, defaultIds, { store? })`** returns
  `{ order, hidden, visible, move, toggle, reset, isDefault }`, kept in
  localStorage under `<pageKey>:widgets` (in memory where storage is
  blocked). A removed id drops out; a new one falls in after the card
  before it in the default order. `store` takes a `WidgetLayoutStore` (an
  app's own, over its backend); `createWidgetLayoutStore` and
  `mergeWidgetLayout` are exported for one.
- **`WidgetLayoutSheet`**: a Customize button and its sheet, listing the
  page's cards with Up, Down and a Show switch, and Reset. Keyboard: the
  focus stays on the button pressed (`aria-disabled` at either end), and
  a live region says where the card went.

**How an app adopts:** nothing changes until it opts in. For a long hub:
add a `summary` to each card, wrap them in `WidgetCardGroup
accordion="mobile"` with an `id` each, and render them by
`useWidgetLayout`'s `visible` with a `WidgetLayoutSheet` beside the
page's title (design-language.md "Widget cards (hub pages)").

## 4.44.0 — `keepAudioAlive` sets Safari's playback audio session

Additive, so a minor.

- **`keepAudioAlive`** (#261) now sets `navigator.audioSession.type` to
  `"playback"` while its silent track runs, where Safari has an audio
  session (iOS 17+), so the iPhone's ringer switch doesn't mute the
  page's cues either; `stop()` puts the type back. Guarded: a no-op
  where the browser has no audio session or refuses the type.

**How an app adopts:** nothing to change for the new behaviour. An app
that set `navigator.audioSession.type = 'playback'` itself around its
`keepAudioAlive()` call can delete that line (and a wrapper left with
nothing else in it).

## 4.43.0 — `testing`'s page loads wait for the app's boot

Additive, so a minor.

- **`test` and `expect` from `@tristan2828/ui-foundation/testing`**:
  Playwright's, with a `page` whose `goto()` and `reload()` return once
  the app has rendered into `#root`, not at the load event. React renders
  only after MSW's `worker.start()`, which the load event doesn't wait
  for (up to 2.4 s past it under load), so a spec's first expect met an
  empty page. When one of the app's own files is refused before then
  (`vite preview` under load, `ERR_CONNECTION_REFUSED`/`RESET`, which the
  browser never retries for a module script), the page is loaded once
  more; a second refusal fails naming the file. A page without `#root`
  isn't waited on. `withBootWait(page)` does the same to a page an app's
  own fixture opens.
- **The suites use it**: `defineA11ySuite`'s page loads (and the banner
  suites') no longer flake as "never rendered" in a busy run.
- The template's specs import `test` and `expect` from the package;
  add-an-entity.md step 8 says to.

**To take it:** in each spec, import `test` and `expect` from
`@tristan2828/ui-foundation/testing` instead of `@playwright/test`
(types like `Page` still come from Playwright). An app that wrote its
own boot wait can drop it for this one.

## 4.42.0 — SpinWheel; FillInQueue and FillInChoice

Additive, so a minor.

- **`SpinWheel`** picks one item at random, weighted: an SVG wheel of
  slices (`items`, each `{ id, label, weight?, emphasis? }`; `weight` is
  a slice's size and its chance), a pointer at the top, the count in
  the hub and a Spin button. It turns a few times with an ease-out and
  stops with the pointer inside the pick, then calls `onResult(item)`
  and says "Picked <label>" in a polite live region; with reduced
  motion it doesn't turn. `result` is the slice drawn picked at rest
  (the app's), `emphasis` a tinted slice, `emptyMessage` the empty
  wheel (Spin disabled), `random` the source of chance for tests.
  `pickSpinWheelIndex(items, value)` is the pick on its own.
  design-language.md "Picking at random"; Storybook `app/SpinWheel`.
- **`FillInQueue`** fills in a list of records' missing values one
  record at a time: progress and "Record i of n" on top, the app's
  `renderItem` in a centred column, Skip and Save and next under it.
  `onSave(item)` is the app's save; when it resolves the next record is
  shown (the saved one usually left `items`; one still there is moved
  past), Skip wraps round, and the focus goes to the new record. Enter
  is Save and next (not in a textarea); a refused save keeps the record
  with its message under the buttons. `canSave` (a boolean, or asked
  about the record on screen), `progress`, `loading`, `error` with
  `onRetry`, `empty`, and `index`/`onIndexChange`.
  **`FillInChoice`** is a record's field as a row of toggle buttons
  (`aria-pressed`, clicked again to clear) named by its `label`, a
  `suggestion` drawn dashed in the info tone with "Suggested: <label>
  (<note>)" under it, and `shortcut` for the number keys inside the
  queue. design-language.md "Filling in what's missing"; Storybook
  `app/FillInQueue`.

**How an app adopts it:** bump both packages and run `sync`. Nothing
changes on its own.

## 4.41.0 — A list in place added by upload; muted text on the edit tint

Additive, so a minor (#256, #257).

- **editInPlace's `list` kind takes `add`** (#256): what adds items in
  place of "Add" and its blank row, such as an upload or a picker. It
  renders the app's own control and is given `add(items)`, which saves
  them at the end of the list through the list's `save`, as a move is:
  "Saving…" under the list, a refusal there with the list as it was, the
  caret back on the control. It also gets `items` (to stop at a limit),
  `disabled` (a change is saving) and `onProblem(message)`, which puts an
  upload's refusal where a refused save shows. `newItem` and `addLabel`
  are optional with it. A list of files then reads, edits, moves and
  saves exactly like a checklist (`cell-patterns.md` "A list of
  sub-items"; the `EditableList` story "Added by upload").
- **Muted text on an editable value's hover and focus tint reads as
  foreground** (#257): `text-muted-foreground` on `bg-muted` is 4.34:1 in
  light mode, under AA. EntityView's "Not set", a done checklist item, an
  app's own muted placeholder ("No caption") inside an `EditableValue`
  turn `text-foreground` while the value is hovered or its pencil has the
  caret; axe covers both themes (`e2e/editable-list.spec.ts`).

**How an app adopts it:** bump both packages and run `sync`. Nothing
else changes on its own; the contrast fix needs nothing. Then:

- **Remove any stopgap** that turned muted text foreground on the edit
  tint (`group-hover/editable:text-foreground` and its
  `group-has-[[data-edit]:focus-visible]/editable` twin): the package
  does it now.
- **A list built by hand on `ListEditor` and `EditableValue` because its
  Add is an upload** moves onto the `list` kind:

```tsx
const files = editInPlace<Attachment>({
  kind: 'list',
  value: record.attachments,
  save: (change) => editField.mutateAsync((current) => ({ attachments: change(current.attachments) })),
  itemName: (index) => record.attachments[index]?.name ?? `file ${index + 1}`,
  add: ({ add, items, disabled, onProblem }) => (
    <UploadButton
      disabled={disabled || items.length >= MAX}
      onUploaded={(stored) => add(stored.map(toAttachment))}
      onRefused={(error) => onProblem(error.message)}
    />
  ),
  renderShown: (file) => <FileRow file={file} />,
  renderItem: (props) => <CaptionInput {...props} />,
})
// The section: { title: 'Files', content: null, emptyLabel: 'No files yet', edit: files }
```

Its own save queue and "Saving…" line go: the list keeps both. Its
Playwright specs keep their names (the row buttons are ListEditor's, as
before).
## 4.40.0 — A list as cards: `DataTable` layouts

Additive, so a minor (#252). 4.39.0 is the dark stage for timed screens.

- **`DataTable` takes card layouts beside its table**: `layouts`, each an
  id, a label, an icon and a `renderCard(row)`, drawn as a grid (`size`
  `sm` covers, `md` thumbnails, `lg` big ones; the columns come from the
  table's width, three, two or one on a phone) or a `list` (one card per
  line). A switch at the end of the toolbar moves between them, the table
  first (`tableLayout` renames it, "Rows" for a list-like table). Paging,
  `groupBy` headings with their summaries, and the loading (a skeleton
  card grid or list), empty, error and past-the-last-page states work in
  every layout.
- **`useTableLayout({ layouts, defaultLayout, storageKey })`** gives
  `layout` and `setLayout` for DataTable's `layout` and `onLayoutChange`:
  the URL's `?layout=`, then the one remembered for the table on this
  device, then its default.
- **`Artwork`**, a card's picture: a fixed shape (2:3, 1:1, 16:9), the
  image or a neutral placeholder (the list's icon, optionally the title),
  and four corner slots. **`ArtworkTag`** labels a picture (a length,
  "Live"); **`ArtworkToggle`** is the round button that marks a record
  from its cover (Read, Owned).
- `design-language.md` "A list as cards" says when a list gets cards and
  what a card holds.

**How an app adopts it:** bump both packages and run `sync`. A table that
stays a table changes nothing. For one that gets cards:

```tsx
const { layout, setLayout } = useTableLayout({
  layouts: ['table', 'covers'],
  defaultLayout: 'covers',
  storageKey: 'my-app:books:layout',
})

<DataTable
  {...tableProps}
  layouts={[{ id: 'covers', label: 'Covers', icon: LayoutGridIcon, size: 'sm', aspect: '2:3', renderCard: (book) => <BookCard book={book} /> }]}
  layout={layout}
  onLayoutChange={setLayout}
/>
```

Build each card from the cells the table already uses, so the two never
disagree, and give it every action the row has. Playwright: one success
test per layout (`?layout=covers` in the URL opens it), and one that the
pick is remembered.
## 4.39.0 — A dark stage for timed screens

Additive, so a minor (#253).

- **`SessionView` takes `dark`**: the view renders with the dark theme's
  tokens (theme.css's `.dark`, and `color-scheme: dark`) whatever the
  app's theme, scoped to the view, so the page under it keeps its own.
  It carries `data-look="dark"`.
- **`SessionStage`**: the stage a timed screen draws its run in, below the
  view's header. `tone` (`neutral`, `success`, `info`, `warning`,
  `destructive`) and `glow`, a radial wash of the tone behind the centre.
  It sets `--stage-tone` and `--stage-tone-text` for its children.
- **`sessionStageLit`** (the big time in the tone's text shade, with a
  glow around the figures), **`sessionStageQuiet`** (a quiet outline
  control) and **`sessionStageMain`** (the main control, an outline in
  the foreground colour) are class strings for the stage's contents.
- Storybook's `app/SessionView` has a DarkStage story, axe-checked in both
  app themes; `timed-screens.md` "The dark stage" has the recipe.

**How an app adopts it:** bump both packages and run `sync`. Nothing
changes until a screen opts in. To offer the dark stage as a setting,
keep a remembered switch beside the screen's Mute (`useMuted` with its
own key works for any on/off), then:

```tsx
<SessionView dark={darkStage} …>
  <SessionStage tone={darkStage ? phaseTone : 'neutral'} glow={darkStage}>
    <div role="timer" className={cn(TIME, darkStage && sessionStageLit)}>{time}</div>
    <Button variant="outline" className={cn(darkStage && sessionStageQuiet)}>Skip</Button>
  </SessionStage>
</SessionView>
```

A screen that draws its own box inside the view (a border, a
`bg-background` panel) drops it on the stage, or the glow sits behind it.
Run the screen's axe check with the stage on under both app themes.

## 4.38.0 — Follow-ups on `useRecordUpdate` itself

Additive, so a minor (#250).

- **`useRecordUpdate` takes `onSuccess`, `onError` and `onSettled`**:
  `onSuccess(saved, change)` runs once the caches hold the server's
  record, `onError(error, change)` after the rollback (and its toast),
  `onSettled(saved, error, change)` after either. They run on the
  mutation, so they run even when the control that saved has unmounted,
  which a `mutate(change, { onSuccess })` callback doesn't: TanStack
  skips those once the caller is gone, so a popover closed mid-save lost
  its refresh. What a callback returns is awaited before `mutateAsync`
  resolves, as in TanStack. `cell-patterns.md` "17. Quick action on the view"
  says where a refresh goes.

**How an app adopts it:** bump both packages and run `sync`. Then move
each refresh a save always needs (invalidating another query, a hub
summary) from `mutate(change, { onSuccess })` into the hook's options:

```ts
const save = useRecordUpdate<Widget, WidgetUpdate>({
  ...keysAndUpdate,
  onSuccess: () => client.invalidateQueries({ queryKey: summaryKey }),
})
```

Per-call effects (navigate after a form saves, a toast in the call's own
words) stay on `mutate()`.

## 4.37.0 — The reminders job on an app's own table, and a widget header linking out

Additive to both packages, so a minor (#247, #248). Nothing changes on the
wire or in the database.

- **The reminders job takes the app's table model** (#247):
  `reminders.register(model=MyReminder)` and
  `send_due_reminders(session, now, model=MyReminder)` read any table
  model with the reminder columns, in whatever schema or table name the
  app keeps them. Left out, they read the package's `reminders`, as
  before.
- **Push and reminder tables only for an app that uses them** (#247):
  `PushSubscription` moved to `foundation_backend.push_models` and the
  package's `Reminder` to `foundation_backend.reminders_models`, so
  importing `foundation_backend.models` no longer puts
  `push_subscriptions` and `reminders` on `SQLModel.metadata`.
  `push_subscriptions` arrives with `foundation_backend.push` (or
  `reminders`, which sends through it); `reminders` with the package's
  `Reminder` (imported, or the job run without a model).
  `from foundation_backend.models import PushSubscription, Reminder`
  still works and registers the table then.
- **`WidgetCard`'s header link can go outside the app** (#248):
  `link={{ href, label }}` beside `{ to, label }` opens in a new tab with
  the external-link mark and "(opens in a new tab)" for a screen reader,
  as `WidgetListItem`'s `href` does. The type is exported as
  `WidgetCardLink`. Story `app/WidgetCard` (Saved links, Brand mark),
  `e2e/widget-card.spec.ts`; `design-language.md` "Widget cards".

**How an app adopts it:** bump both packages and run `sync`. Nothing
changes for an app on the package's tables.

- An app that keeps reminders in its own table and copied the job's
  query and send loop deletes its copy and registers the package's job
  on its model: `reminders.register(model=MyReminder)`
  (`docs/foundation/reminders.md` "A reminder is the app's own row").
- An app that relied on `foundation_backend.models` alone to put
  `push_subscriptions` or `reminders` on the metadata (its Alembic
  `env.py`, a test's `create_all`) imports the table from where it uses
  it, or re-exports it from its `app/models.py` as the template does.
  An app without push, or with reminders in its own table, now sees
  autogenerate leave those tables alone; it re-exports neither.
- A widget about an outside service can put its address in the header:
  `link={{ href: 'https://…', label: 'Open <service>' }}`.

## 4.36.0 — A board

Additive, so a minor.

- **New: `Board`**, a list as a column per value of one choice field, a
  card per record, moved by dragging it to another column or by its Move
  menu (the keyboard and a phone, and values with no column, such as
  Archived). `onMove` is the app's save, through `useRecordUpdate`;
  without it the board is read-only. It owns its loading, error and
  empty states, and its columns take a `count` and a `footer` for a list
  longer than a page. A move from the Move menu keeps the focus on the
  card (or the board, if the card left it) and is announced to a screen
  reader; a column gives its `name` in words for the menu when its
  `label` isn't plain text, and `headingLevel` sets its heading's level.
  On a phone a column is the board's width less 2rem, one at a time.
  Story `app/Board`, axe in both themes, `e2e/board.spec.ts`;
  `design-language.md` "A list as a board".

**How an app adopts it:** bump both packages and run `sync`. Nothing
changes for an app that doesn't use it. An app with its own board
replaces its columns, drag and Move menu with `Board`, keeping its card
content and its save.

## 4.35.0 — MCP tools, scheduled jobs and Web Push move into the backend package

Additive to both packages, so a minor (#230). Nothing changes on the wire
or in the database.

- **`ui-foundation-backend` now holds AI chats' tools, the scheduled
  jobs, Web Push and reminders**, as 4.25 moved sign-in: `mcp`
  (`McpEntity`, `ListArgs`, `check_entities`, `register_entities`),
  `mcp_tools`, `routers.mcp`, `jobs`, `routers.jobs`, `push`,
  `reminders`, `routers.push`, their tables (`McpAuditEntry`,
  `JobRunRecord`, `PushSubscription`, `Reminder`), the job and push
  schemas, their settings in `config` (`JOBS_ENABLED`,
  `JOB_RUNS_KEEP_DAYS`, `PUSH_*`, `VAPID_*`), and the scripts
  `generate_vapid_keys`, `send_test_push` and `check_jobs_live`. A new
  `push` extra brings `cryptography`. Reference copies of migrations
  0013–0015 are in its `migrations/`.
- **The template keeps only what is its own:** its `McpEntity` list
  (`app/mcp_entities.py`, ending in `register_entities(ENTITIES)`), its
  `main.py` wiring, and a test of its entities through the package's
  tools. The package's tests (jobs, push, reminders, the MCP registry)
  replace the template's copies, so a fix like #226's reaches every app
  with the pin.

**How an app adopts it:** bump both packages, run `sync`, then follow
`docs/consuming.md` "Moving to the shared MCP, jobs and push (4.35)" to
delete its copies. An app that doesn't keeps working on its own copies,
without their fixes.

## 4.34.0 — Nested nav, a phone bottom bar, a line chart, folding widgets

Additive, so a minor. Nine requests from apps (#232–#240).

- **New: `DataTable`'s `meta.align: 'right'`** (#237), for money and
  counts. The header and cells right-align, a sort arrow sits on the
  label's left so the label's right edge lines up with the numbers, and
  `totals` cells follow their column. `cell-patterns.md` §11 now says to
  right-align money and counts.

- **New: `defineA11ySuite`'s `checkSidebar`** (#234), default `true`.
  With `false`, the suite checks only the `nav` pages and routes it's
  given, without the test that the sidebar links exactly `nav`, so a
  modular app can keep one a11y spec per module. `loggedOutRoutes` is
  now optional, so only one of those files needs to check `/login`.

- **New: `headingFrom` on `Markdown` and `RichTextEditor`** (#235).
  `'hash'` (the default) is 4.33's mapping, `#` at `headingLevel`.
  `'text'` puts the text's own highest heading at `headingLevel`, the
  rest keeping their distance, so notes that start at `##` (an export
  from Notion, a README) don't skip a level under the page's heading.
  The editor reads it from the text it opens with; a heading added above
  it renders at `headingLevel` too. The look and the saved Markdown
  don't change. New type `HeadingFrom`.

- **New: `WidgetCard`'s `collapsible`, `defaultCollapsed` and
  `storageKey`** (#233). A chevron button at the header's end (named by
  the title, `aria-expanded`, `aria-controls` the body) folds the card to
  its header; the header's link stays. With `storageKey` the choice is
  remembered in `localStorage` on that device, and where storage is
  blocked it still folds for the page's life. The body is hidden, not
  unmounted. `useMuted` now runs on the same remembered-flag store.

- **New: `LineChart`** (#238): a small value-over-time chart for a
  record's page, plain SVG, no chart dependency. One series (`points`,
  `{ x, y }` oldest first, spaced by their dates), an optional dashed
  `target` with its label, one point marked (`mark`: `min`, `max`,
  `last`) with its value, `formatY`/`formatX`, `height`. The line is
  `info-text` and the target `success-text`, each 3:1 on a card in both
  themes (the glyph check measures them). A skeleton while loading, an
  empty line, a dot for one point. A screen reader gets the figure's
  name, a summary and a table of every point. New types `LineChartPoint`,
  `LineChartMark`, `LineChartProps`. `design-language.md` "A value over
  time" says how to use it.
- **New: `NavItem`'s `children` and `open`** (#239): a module's own
  pages listed under its entry, one level deep, as shadcn's sidebar
  sub-menu (a list inside the entry's item, so assistive tech reads them
  as its pages). They show while the page is the entry or one of them
  (`open: 'current'`, the default) or always (`'always'`); otherwise
  they're in the page but hidden, as a folded section's are. The most
  specific match is current and names the tab, children included. On the
  icon rail they take no icons: the entry looks current while one of them
  is, and its tooltip names them. `navTargets` and the a11y suite include
  them.
- **New: `AppShell`'s `bottomBar`** (#240): on a phone (below the md
  breakpoint) a bar of up to five shortcuts at the bottom of the screen,
  each a page (`{ to, label, icon }`) or a nav section by its label
  (`{ group, label?, icon }`) that opens a bottom sheet of that section's
  entries, children under their parents. The sheet takes focus, closes on
  Escape and on navigation. The item holding the current page is marked
  `aria-current`. The shell pads its content by the bar's height and
  `env(safe-area-inset-bottom)`; toasts already sit at the top, clear of
  it. The header's menu button stays. New type `BottomBarItem`.
- **The long synced docs open with an index** (#232): `add-an-entity.md`,
  `cell-patterns.md`, `design-language.md` and `timed-screens.md` (every
  doc over 300 lines) list each section, and each of the entity
  playbook's steps, with its anchor and the lines it spans, so an agent
  reads the index and then only those lines. Written from the headings
  by the package's `npm run docs:index`, and checked in its
  `verify:fast`. `AGENTS.md`'s block says to use it.

- **New: Python dependencies are allowlisted too** (#236).
  `ui-foundation-backend` ships `python -m foundation_backend.scripts.check_deps`:
  run from `backend/`, it fails on any requirement in `pyproject.toml`
  (`dependencies`, every optional group, every `[dependency-groups]`
  group) that isn't in `../deps-allowlist.json`'s new `python` list, or
  isn't pinned with `==`. The template lists its backend's seventeen and
  runs it first in `backend/scripts/verify.sh`.

**How an app adopts it:** bump the version, run `sync`.

- **A money or count column:** add `meta: { align: 'right' }` to it.
- **The backend's dependencies:** bump `ui-foundation-backend` to this
  version, add a `"python": [...]` list to `deps-allowlist.json` naming
  every distribution in `backend/pyproject.toml` (the template's is the
  starting point), pin any that aren't with `==`, and add
  `"$PY" -m foundation_backend.scripts.check_deps` to the top of
  `backend/scripts/verify.sh`'s checks.
- **A nav worked out per page to fake sub-entries:** declare the
  module's pages as its entry's `children` in `src/nav.ts` and drop the
  per-location nav and the indent icon.
- **A hand-built phone bottom bar:** pass its items as `bottomBar`
  and delete the layout route, its sheets and its padding.
- **A hand-drawn chart of one value over time:** replace it with
  `LineChart`.
- **A long hub:** pass `collapsible` and a `storageKey` per widget to
  the `WidgetCard`s read less often.
- **Notes imported or pasted from another tool:** add
  `headingFrom="text"` beside their `headingLevel`, and drop any a11y
  workaround for `heading-order` on them.
- **An app split into modules:** an `e2e/a11y-<module>.spec.ts` per
  module, each passing its own entries as `nav` with
  `checkSidebar: false`, and one spec with the whole nav (and
  `loggedOutRoutes`) that keeps the sidebar check.

## 4.33.0 — Totals rows, list items that open, headings that follow the page

Additive, so a minor. Four requests from apps (#222, #223, #225, #226).

- **New: `DataTable`'s `totals`** (#225): sums under the columns they add
  up, as a `<tfoot>` row. `{ label, cells: { [columnId]: value } }`: the
  label in a `<th scope="row">` in the first visible column, each
  already-formatted value under its column in that column's alignment
  and tabular figures, over a 2px border. It follows `visibleColumns`,
  pins with `pinFirstColumn` and `pinLastColumn`, scrolls with the table
  and is a body row's height at every density. It is hidden while
  loading, on an error and when there are no rows. The values come from
  the server, for every matching row, not the page. New type
  `DataTableTotals`. Money stays left-aligned like its column: right
  alignment is still a request of its own (`cell-patterns.md` §11).
- **New: `ListEditor`'s `summary`, `invalid` and `onDuplicate`** (#222).
  - `summary(index)` shows each item as one line, a button
    (`aria-expanded`) that opens it to its fields. One item is open at a
    time, held by row id so it stays open through a move. A new or
    duplicated item opens, and so does an item a field inside takes focus
    in.
  - `invalid(index)` keeps an item with an error open. Several can be.
  - `onDuplicate(index)` puts "Duplicate <item>" beside Remove, disabled at
    `max`. The app inserts the copy after the original (useFieldArray's
    `insert(i + 1, copy)`, leaving out a saved id), and it opens.
  - Without them, nothing changes.
- **New primitive: `@tristan2828/ui-foundation/ui/collapsible`**
  (shadcn's, on Base UI), which the summary lines use.
- **New: `headingLevel` on `Markdown` and `RichTextEditor`** (#223): the
  HTML level the text's `#` renders as, each deeper level one below,
  capped at `<h6>`. The default, 3, is what both did before (`#` h3,
  `##` h4, `###` h5), so nothing moves. Only the element changes: the look
  and the saved Markdown don't. New type `HeadingLevel`.
- **Wide tables in written text are reachable from the keyboard** (#223),
  in both: while a table overflows, its box is a tab stop, a region named
  "Table, scrolls sideways: <its first columns>", and the arrow keys
  scroll it (Home and End too in the editor). It updates as the table or
  the text resizes. A table that fits is unchanged.
- **Template:** the push test's fake service reads the request body
  before it answers a redirect (#226). On Windows, a socket closed with
  unread data on it is reset, and the client could see the reset before
  the 302.

**How an app adopts it:** bump the version, run `sync`.

- **A table of money or quantities:** have the list endpoint return its
  sums beside `total`, pass them as `totals`, and drop any stopgap totals
  line from the toolbar.
- **A long list of rich sub-records:** pass `summary`, `invalid`
  (`(i) => !!errors.<list>?.[i]`) and `onDuplicate` to its `<ListEditor>`.
- **Written text straight under the page's `<h1>`** (a form's notes
  field, a page that is the note): pass `headingLevel={2}`. Leave the
  default under a section's `<h2>`. An a11y test that worked around `#`
  headings or wide tables can drop the workaround.
- **An app that installed shadcn's `collapsible`** into
  `src/components/ui/` gets a lint error after the bump: delete that copy
  and import `@tristan2828/ui-foundation/ui/collapsible`.
- **An app that adopted push (#167)** makes the same one-line change in its
  `backend/tests/test_push.py`, if it hasn't already: read the body in the
  fake service's `do_POST`.

## 4.32.0 — Hub places: ModuleCard, compact hub cards, a numeric type role

Additive, so a minor. One request from an app (#224).

- **New: `ModuleCard` and `ModuleStrip`**, a hub's places above its
  widgets. A card's band holds the place's icon, tinted with its
  categorical slot (`category`), and its name on a 10% wash of the same
  slot, and links to the place (`to`, or `href` for another site, which
  opens in a new tab). Under it, one live number (`value`, any number or
  short string) with a `note`, and one `action` link at the foot. States
  are the number's: a skeleton while `isLoading`, "Couldn't load" and
  Retry inside the card on an `error`; no `value` shows no number, which
  is not an empty state. `ModuleStrip` is a navigation landmark of equal
  columns, 170px or wider, that wrap; on a phone, three columns of tiles
  with no action, each tile one link of 44px or more. New types
  `ModuleCardProps`, `ModuleStripProps`, `ModuleCardLink`,
  `ModuleCardPlace` and `CategorySlot`.
- **`data-density="compact"` reaches a hub's cards**: `WidgetCard`'s
  padding (16 → 12px), `WidgetList` rows (36 → 32px) and `ModuleCard`'s
  band and body. Text stays at `type-body`; on a phone a compact row is
  44px, its link filling it. Without `compact`, nothing changes size.
  **New variant: `density-compact:`**, for an app's own cards to follow
  it the same way.
- **New typography role: `type-numeric`**, 22px / 500 in tabular figures,
  for a card's count (28px at `large`).
- Axe, the token check and the glyph check cover every slot's band wash
  in both themes and at `large`. `design-language.md` has a "Module cards
  (a hub's places)" section, and its Typography and Density sections name
  the new role and what compact reaches. Storybook: `app/ModuleCard` and
  `patterns/Density` Hub cards.

**How an app adopts it:** bump the version and run `sync`. Then, on a hub
whose places are plain cards or tiles, replace them with a `ModuleStrip`
of `ModuleCard`s: give each the slot its module has elsewhere, its
summary number as `value` (with the query's `isLoading`, `error` and
`refetch`), and one `action`. A dense hub sets `data-density="compact"`
on the hub route's wrapper. An app that set `tabular-nums` and a size by
hand on such a number can use `type-numeric`.

## 4.31.0 — A source credit can carry the service's mark

Additive, so a minor. One request from an app (#220).

- **New: `Source`'s `icon`**, an `IconComponent`: the service's mark,
  drawn before its name inside the credit's link, `aria-hidden` and sized
  to the line's text. The name stays the link's accessible text, and the
  external-link arrow and "(opens in a new tab)" stay as they were. A
  source without one renders exactly as before.
- `add-an-entity.md` (the view's source credit) and `design-language.md`
  ("Logos and brand marks") name the slot; the EntityView Notice and
  footer story shows one.

**To take it:** bump the version, run `sync`. An app that leaves its
credit lines as words can pass the marks it already has as `icon`.

## 4.30.0 — Timed screens recover from an audio interruption

Additive, so a minor. One request from an app (#217): on iOS the audio
clock stops while the context is interrupted (speech speaking, a
notification, a call, the lock screen), so 4.29.0's booked chimes went
silent or came late, and the app had no way to notice.

- **The package resumes a stopped audio context** as soon as it stops
  (`statechange` to anything but `running` or `closed`), when the page is
  visible again, and on the next `unlockAudio()`. Nothing to do.
- **New: `onCuesRecovered(callback)`** calls back when the audio runs
  again after stopping, and returns the unsubscribe. Every booked chime
  has been taken back by then (each would have struck late), so the
  callback books again from where the run is now. The context's first run
  isn't a recovery.
- **New: `cuesInSync()`**: false when the audio clock has drifted from
  `Date.now()` by more than 250 ms since the bookings, or the audio is
  stopped; true when nothing is booked. For a tick to rebook where no
  recovery was announced (`cancelCues()`, then book again).
- **New: `keepAudioAlive({ title, onToggle? })`**, opt-in, to keep the
  sound playing with the phone locked: a silent looped track so iOS keeps
  the page's audio session, with `title` and Pause and Play on the lock
  screen (`onToggle(playing)` when pressed). Returns `{ pause(), stop() }`.
  Keep it behind a setting that is off by default: it pauses other apps'
  music. New types `KeepAudioAlive` and `KeepAudioAliveOptions`.
- `timed-screens.md` has an "Interruptions" section under "Background
  tabs", a `keepAudioAlive` bullet under "Sound", and the Playwright
  recipe's stand-in `AudioContext` takes `statechange` listeners.

**To take it:** bump the version, run `sync`. An app with its own
`AudioContext` scheduler can replace it with `chime({ at })`,
`cancelCues()` and `onCuesRecovered` (subscribe in an effect and rebook
from the run's position, as the Timer story does), and replace its own
silent-track module with `keepAudioAlive`. Screens that already book with
the package add `onCuesRecovered`. A test's stand-in `AudioContext`
without `addEventListener` still works; it just can't be interrupted.

## 4.29.0 — Brand marks, background-tab timers, and less noise after a deploy

Additive, so a minor. Four requests from apps (#193, #205, #206, #211).

- **New: `AppShell`'s `logo`** (#211): the app's mark before its title at
  the top of the sidebar, and alone, centred, at the top of the collapsed
  icon rail. Decorative; `title` still names the app.
- **`WidgetCard`'s `icon` takes any icon component** (#211), not only a
  `LucideIcon`: an app's own mark for a card about an outside service.
  Every Lucide icon still fits. **New export: `IconComponent`**, the type
  both slots take.
- **Design language: logos and brand marks** (#211). An app keeps the
  marks it needs as its own components (no icon pack), coloured with
  `currentColor` or with app-level `--brand-<name>` tokens, for marks
  only, the same in both themes (`design-language.md` "Logos and brand
  marks"; the token Hard Rule names the exception).
- **Timed screens in a background tab** (#193):
  - `chime` and `sequence` take `at` (a `Date.now()` time) and book the
    chime ahead on the Web Audio clock, so it strikes on time in a
    background tab. Each returns a `Cue` whose `cancel()` takes back what
    hasn't sounded; **new: `cancelCues()`** takes back every booked chime.
    New types `Cue` and `CueTime`.
  - `useSessionClock` ticks once a second (or as the browser allows) while
    the tab is hidden, enough for a countdown in the tab's title, and
    catches up exactly when it comes back.
  - `useSessionClock` returns **`startFrom(ms)`** (a run resumed from
    storage) and **`seek(ms)`** (Skip and Back), with pause and resume
    still exact.
  - `timed-screens.md` has a "Background tabs" section and its Playwright
    recipe.
- **Error reporting drops what can't be the app's** (#205): `Script
  error.` with nothing else, and a `window`/`unhandledrejection` error
  whose every stack frame is at a page's own address (a script the browser
  or an extension injected, e.g. Firefox for iOS's `__firefox__`) or in an
  extension. Route crashes and failed requests are never filtered.
  **New: `ErrorReportingOptions`' `ignore(report)`** drops a pattern of
  the app's own.
- **After a deploy, a missing lazy chunk reloads the page once** (#206)
  instead of crashing the screen: `FoundationProviders` listens for Vite's
  `vite:preloadError`, reloads once (remembered in `sessionStorage`), and
  reports nothing meanwhile. A second failure within a minute of the
  reload is a real missing file: it reaches the error boundary and is
  reported.

No migration, no contract change, no new dependency.

- **How an app adopts it:** bump `@tristan2828/ui-foundation` and
  `ui-foundation-backend` to 4.29.0 and run `npx ui-foundation sync`.
  Then, as wanted: pass the app's logo to `AppShell`'s `logo`; swap a
  widget card's generic icon for the outside service's mark; keep the
  app's `--brand-*` tokens as the design language says; replace an own
  `AudioContext` scheduler, hidden-tab tick and `Date.now()` clock with
  `chime({ at })`/`cancelCues()` and `startFrom`/`seek`; remove an own
  `vite:preloadError` listener; resolve the noise issues in the error
  tracker once deployed.

## 4.28.0 — ImageField, and images uploaded in the Markdown editor

Additive, so a minor: a photo on a record and pictures in notes, with the
upload the app's own (the package knows no endpoint and no storage).

- **New: `ImageField`**, a form control for one image. A thumbnail with
  Replace and Remove, or Add photo when empty. A file picked uploads at
  once through the app's `upload(file) => Promise<{ id, thumbUrl, url? }>`;
  while it does, the buttons wait and say so, and the value (the stored
  file's id, or `null`) changes only once it's stored. A file of a type it
  doesn't take, or over `maxSize`, is refused before it's sent, and a
  failed upload's `message` shows under the field. Use it in a
  react-hook-form `Controller`, with `thumbUrl` for the record's saved
  photo and `onBusyChange` to hold a submit meanwhile.
- **New: `RichTextEditor`'s `upload`** (with `imageAccept` and
  `imageMaxSize`): an image pasted, dropped, or picked with an Image
  button on the fixed toolbar is uploaded and goes in as `![](url)` (the
  result's `url`, else its `thumbUrl`). A placeholder shows where it will
  go while it uploads; it isn't part of the text, so nothing is saved for
  it. A refused file or a failed upload takes it away and says why in a
  toast. Without `upload`, nothing changes: no button, and files pasted or
  dropped are handled as before.
- **New exports:** `ImageField`, `ImageFieldProps`, `ImageUpload`,
  `ImageUploadResult` and `DEFAULT_IMAGE_TYPES` (JPEG, PNG and WebP, the
  default for both).
- **Fixed: the editor shows images.** It dropped every `![alt](url)` as
  the text loaded (Milkdown's image node refused remark's empty title), so
  editing a note with an image in it refused to save. Images now show,
  at most the field's width, and such a note edits and saves like any
  other.
- **`<Markdown>`'s images** were already inside the text's width, lazy and
  with their alt text; they now keep their shape at any width (`h-auto`).
  Their address goes through the same URL check as links: a web address or
  a path on the site (`/api/files/7/content`), never `data:` or `blob:`.

No migration, no contract change, no new dependency. The backend side
(an upload endpoint, storage, serving files safely) stays each app's
(`docs/DEFERRED.md`).

- **How an app adopts it:** bump `@tristan2828/ui-foundation` and
  `ui-foundation-backend` to 4.28.0 and run `npx ui-foundation sync`. To
  use it, write the app's `upload` in its gateway (a `safeFetch` of the
  file to its own endpoint, resolving to `{ id, thumbUrl, url }`, rejecting
  with the `AppError`), then give it to `ImageField` on the form and to
  each notes field's `RichTextEditor`. An app carrying its own image field
  can replace it with `ImageField`.

## 4.27.0 — A `reference` inside a sub-record item

The entity plan and the playbook now allow a **`reference` as a
sub-record item field** (a comic's segments, each pointing at a series),
and the template's Widget has a worked example to copy: **Pairings**, a
list of `{ categoryId, note }` items. No package code changed: `ListEditor`
and the list edited in place already take any row; this release is the
convention, the reference files and their tests.

The convention (`docs/foundation/entity-plan-template.md` "Sub-records",
`docs/foundation/add-an-entity.md` "A `reference` inside a sub-record
item"):

- **Wire:** the item carries the referenced id only, named as a
  top-level reference is (`categoryId`; `seriesId` for a Series), never
  a name or a nested record. Names come from the other entity's lookup by
  id (`GET /<other>?ids=…`), on the form and on the view. An optional text
  field beside it is a `string`, `""` when empty. The list is read and
  written whole, in order, like any sub-record list.
- **Backend:** a child table with `position` and a commented foreign key;
  every item's id checked in one query before saving, and one that isn't
  there (or, for a per-user entity, isn't this user's) refused with a 422
  at the item's path, `["body", "<list>", 2, "<field>Id"]`, never a
  foreign-key 500.
- **Form:** one row component shared with editing in place: the
  referenced entity's combobox (its own search per row, the picked name
  from the lookup by id) and the item's other fields. A server 422 at the
  item's path binds to that row's picker; a row with no pick is refused
  on that row.
- **View:** each item as the referenced record's name, linked to its view
  when it has one. **Editing in place:** `editInPlace({ kind: 'list' })`
  with that row; Enter in the open list picks without saving.

Not built (`docs/DEFERRED.md`): a "New …" option that creates the
referenced record from the item's picker, and AI chats naming an item's
reference (they print its id).

- **How an app adopts it:** bump `@tristan2828/ui-foundation` and
  `ui-foundation-backend` to 4.27.0, run `npx ui-foundation sync`, and
  `npm run verify`. Nothing changes for an app's existing entities. To
  build a plan with a reference item field, follow the playbook's new
  paragraph; while the Widgets demo is gone, copy the template's files
  at this version (`widget-fields.tsx`'s `WidgetPairingItemFields` and
  `WidgetCategoryCombobox`, Pairings in `widget-form.tsx`, `pairings` in
  `widgetEdits`, `_check_item_categories_exist` in `routers/widgets.py`,
  migration `0016_widget_pairings.py`) and add a row for the pattern to
  your `AGENTS.md` "### Reference files". The template's migration 0016
  is the demo's own; an app doesn't need it.

## 4.26.0 — The backend reads a database URL as a provider gives it (#203)

New export, so a minor: **`foundation_backend.config.normalize_database_url(raw)`**,
which `DATABASE_URL` is now read through. Until now the package read it
raw, so a plain `postgresql://` URL (a compose file's, or a server's) made
SQLAlchemy pick psycopg2 and the async engine wouldn't start, and a
provider's string as copied (`?sslmode=require&channel_binding=require`)
passed params asyncpg rejects.

- `postgres://` and `postgresql://` become `postgresql+asyncpg://`; an
  already-normalized URL passes through. Surrounding whitespace from a
  paste is dropped.
- libpq's `sslmode` and `channel_binding` are dropped from the query;
  every other param is kept.
- `DATABASE_SSL`: an explicit value still wins. Unset, it follows the
  URL's `sslmode` (`require`, `verify-ca`, `verify-full` mean on; any other
  value means off), and with no `sslmode` it stays off, as before.

No migration, no contract change, and nothing to do for an app whose URL
is already `postgresql+asyncpg://` with `DATABASE_SSL` set.

- **How an app adopts it:** bump `@tristan2828/ui-foundation` and
  `ui-foundation-backend` to 4.26.0. An app that normalized `DATABASE_URL`
  itself (in its `app/config.py`, before the package's star import) can
  drop that code and its tests, and any wrapper scripts kept only so the
  account scripts saw asyncpg's URL: run
  `python -m foundation_backend.scripts.<name> <email>` from `backend/`
  directly, and point the deploy docs at that. Then
  `npm run verify:backend`.

## 4.25.0 — The backend's auth and security layer as a pip package

New: **`ui-foundation-backend`** on PyPI (import `foundation_backend`,
`packages/backend-foundation/`), released with the npm package under the
same version. It holds what every app's backend copied from the template
and never changed on purpose: settings, the engine and session
dependency, the account tables, the sign-in and error schemas, password
and token hashing, TOTP, sign-in limits, error reporting, the error
handlers, the production start-up checks, the SPA mount, the `/auth/*`,
`/environment`, `/client-errors` and OAuth routers, the
`set_password`/`enable_totp`/`disable_totp` scripts and the `signed_in`
test helper. A fix there now reaches an app by bumping one pin
([`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) "backend-foundation").

The code is the template's, moved, not rewritten. The one change of
shape: **`foundation_backend.routers.auth` has two routers**, `router`
(login, the TOTP step, logout, me) and `register_router`
(`POST /auth/register`), so an app without self-service accounts includes
`router` alone instead of deleting a route from a copied file.

Nothing changes on the wire or in the database: no migration, and the
npm package's code is unchanged (its conventions say where the backend
layer lives; run `npx ui-foundation sync`).

- **New apps** get it automatically: `create-app.sh` pins
  `ui-foundation-backend==<version>` in `backend/pyproject.toml`, and the
  template's `app/config.py`, `db.py`, `models.py`, `schemas.py`,
  `openapi_responses.py`, `security.py`, `errors.py` and `spa.py`
  re-export the package, so `from app.models import User` still works.
  The scripts run as `python -m foundation_backend.scripts.<name> <email>`
  from `backend/`.
- **An existing app** keeps working as it is: its copied files are its
  own. To take the package and its future fixes, follow
  [`docs/consuming.md`](docs/consuming.md) "Adopting the backend package
  (4.25)": pin it, delete the copies it owns, re-export, include its
  routers (`register_router` only if the app has `/auth/register`), drop
  the duplicated tests, and point the deploy docs at the `-m` scripts.
  No migration: the tables are the same.
- **Template backend:** its project is renamed `template-backend`
  (`ui-foundation-backend` is now the published name). A test that
  changes one of the package's settings patches `foundation_backend.config`,
  not `app.config` (the template's `tests/test_mcp.py` does this for
  `MCP_*`, which the OAuth router reads).

## 4.24.0 — Heading levels in written text: bands, not bars (#184)

A change of look, nothing to do beyond the upgrade: `<Markdown>` and the
rich-text editor draw it. Run `npx ui-foundation sync` for the updated
`docs/foundation/design-language.md` ("Written text").

- **`#`** sits on a full-width band in the new `--heading-band` token
  (`bg-heading-band`; one step stronger than `--muted` in both themes),
  with a 2px `--rule` along its foot, and is a touch larger
  (`type-heading-1`: 28px / 36px, was 26px / 32px).
- **`##`** sits on a lighter band in `--muted`, with a little more room
  above it.
- **`###`** is a small uppercase label in `--muted-foreground`
  (`type-heading-3`: 12px / 20px, was 17px / 24px). `####` and deeper are
  unchanged.
- **The rest of the text lines up with the words in the band:** in text
  with a `#` or `##`, every other block is inset 12px (`PROSE_INSET`).
  Text with neither stays flush, where the section's own text starts.
- The left bars are gone. **`--heading-bar` is kept** (nothing in the
  package uses it any more) for an app that drew with it; it will be
  retired in the next major.

## 4.23.0 — MCP fields a chat may read but never write (#197)

Additive: the package's code doesn't change, and an entity with no
`script_only` behaves as before. Run `npx ui-foundation sync` for the
updated `docs/foundation/add-an-entity.md` ("Fields only a script writes").

- **New `McpEntity` option: `script_only: tuple[str, ...] = ()`**, in the
  template's `backend/app/mcp_entities.py`: wire names of fields the API
  takes from an importer or another script (a source record's id that a
  re-run matches on) and a chat must never write. `create` and `update`
  (`backend/app/mcp_tools.py`) refuse a call naming one, by its camelCase
  wire name or its snake_case name, before the entity's function runs:
  the tool answers `Nothing was saved.` with
  `- <field>: set by a script, not through MCP` (beside any other field
  problems), saves nothing and writes no audit row. The create and update
  tool descriptions leave the field out; `fetch` still shows it.
  `check_entities` refuses at start-up a name that isn't a field of the
  entity's create or update schema (by wire name), or that the create
  schema requires.
- **How an app adopts it:** `mcp_entities.py` and `mcp_tools.py` are
  copied into the app, so by hand. In `app/mcp_entities.py`, add the
  `script_only` field to `McpEntity` (after `restore`) and the
  `_wire_names` / `_check_script_only` helpers with their call at the end
  of `check_entities`'s loop. In `app/mcp_tools.py`, take the new
  `_validate` (a third argument, `script_only`), pass `entity.script_only`
  from `tool_create` and `tool_update`, and take `_describe_fields`'s new
  `script_only` argument and the two calls in `tool_definitions` that
  pass it. An app whose `mcp_tools.py` hasn't drifted from the template
  can copy it whole instead; `mcp_entities.py` holds the app's own
  entities, so it's always patched. Then set `script_only` on
  each entity with such a field, delete any wrappers that refused it
  around the entity's `create`/`update`, and copy the "fields only a
  script writes" tests from the template's `tests/test_mcp.py`, adjusted
  to the app's field. `npm run verify:backend`.

## 4.22.0 — canVibrate(), and a count-up recipe that pauses before Start (#194, #195)

Additive: one new export, and a fix to a test recipe in the docs. Run
`npx ui-foundation sync` for the updated `docs/foundation/timed-screens.md`.

- **New: `canVibrate()`** (#194), exported beside `vibrate` from
  `@tristan2828/ui-foundation`. True where the browser can vibrate
  (Android browsers; iPhone browsers can't), the same test `vibrate()`
  makes, which now calls it, so a Vibrate setting and the call never
  disagree. `timed-screens.md` "Sound": offer a Vibrate toggle only where
  it's true, read once (`useState(canVibrate)`).
- **How an app adopts it:** an app with its own copy of the check deletes
  it and imports `canVibrate` from the package. Nothing else changes.
- **The open-ended count-up recipe pauses before Start** (#195). The old
  one clicked Start, then `pauseAt(Date.now() + 50)`; the page's fake
  clock runs in real time until the pause lands, so under load it had
  already passed that time and `pauseAt` failed with "Cannot fast-forward
  to the past". The recipe now installs at a fixed `t0`, goes to the page,
  `pauseAt(t0 + 60_000)`, then clicks Start.
- **How an app adopts it:** a spec copied from the old recipe moves its
  `pauseAt` before the click that starts the session and pauses at a time
  fixed from `install` (`install({ time: t0 })` … `pauseAt(t0 + 60_000)`),
  never one read after Start.

## 4.21.0 — a nav entry that opens a saved view, and tab titles from the nav and the record (#188, #186)

Additive: nothing an app has stops working. Run `npx ui-foundation sync`
for the updated playbook.

- **A nav entry's `to` can carry a query string** (#188), so a sidebar
  entry can open its list on a saved view (`/widgets?status=active`).
  `AppShell` matches an entry on its `to`'s path alone, so the entry is
  current (`aria-current="page"`) on the list and every page under it,
  and its collapsible section opens; the most specific entry is still the
  one with the longest path. `defineA11ySuite`'s "the sidebar links
  exactly the pages in nav" compares paths on both sides, and each nav
  page is visited as its `to` is given, query string and all.
- **How an app adopts it:** nothing to do. An app whose sidebar links the
  bare path and replaces the URL with a view when the list is reached
  with no query (the stopgap) can put the view in `to` instead.
- **The browser tab names the page** (#186). `AppShell` sets
  `document.title` to `"<page> · <title>"`, the page being the label of
  the nav entry the path is under (the same one marked current); the home
  entry (`'/'`) and a page under no entry give the app's title alone.
  `EntityView` names the tab after its `title` once the record has
  loaded ("Wireless Mouse · UI Foundation"), and the nav's comes back
  while it loads, on an error and when you leave; its new `documentTitle`
  prop names it otherwise, or `false` leaves the nav's. A new export,
  `useDocumentTitle(title)`, names the tab from any other screen ("New
  Widget"). A screen's title wins over the nav's whichever is set first,
  so a record that loads after the shell, and a view mounted in the same
  render as the shell (whose effect runs after its child's), both show.
  When nothing names the tab (signed out), it gets back the title it had
  (`index.html`'s).
- **How an app adopts it:** nothing, for the nav and the views. Every tab
  of the app now reads differently: a spec that asserted the old
  `index.html` title on a page inside the shell asserts the new one. Name
  any other screen with `useDocumentTitle`.
- **Template: the app's own favicon placeholder.** `index.html` links
  `public/favicon.svg` (a letter on the theme's colour) in place of Vite's
  `vite.svg`, which is gone. An existing app can do the same with its own
  icon; `docs/create-an-app.md` says where to replace it.

## 4.20.0 — rich text edited where it's read: always editable, floating toolbar only (#183)

Additive: the current behaviour stays the default.

- **New: `editInPlace({ kind: 'long-text', inline: true })`.** Notes that
  are the editor from the start, drawn as the read view (no border, no
  box), typed into where they're read, Notion-style. It implies
  `alwaysEditable`, so it saves as that does: a pause after typing, and
  leaving the page saves first. The control gets a new optional prop,
  `inline`, among its `EditControlProps`.
- **New: `RichTextEditor`'s `inline`** (the look above) **and
  `toolbar="floating"`**: the toolbar over a selection (Alt+F10 still
  reaches it) and the "/" menu, with no bar above the text. An empty
  inline field shows the editor's `placeholder`, not the view's "Not set".
- **How an app adopts it:** `npx ui-foundation sync` for the playbook
  (`docs/foundation/cell-patterns.md`, "Edited where it's read"). Then, for
  a notes field that should edit in place this way, add `inline: true` to
  its `editInPlace` and pass the control's `inline` on to
  `RichTextEditor`: `inline={props.inline} toolbar={props.inline ?
  'floating' : true}`, with a `placeholder`. Nothing changes for a field
  that doesn't opt in.

## 4.19.0 — a small set picked in place: every option shown, each click saves

Additive: one new export, `MultiPick`, and its docs. Nothing existing
changes. Run `npx ui-foundation sync` for the updated docs.

- **New: `MultiPick`** (#185), a picker for a multi field whose options
  are few (up to about 25) and all loaded. Every option is a toggle chip
  (with its `icon`, where the app draws one: a category glyph in its
  slot's colour), the picked ones pressed with a check, under a box that
  filters them. Edited in place (`editInPlace({ kind: 'multi' })`), each
  click saves that one pick through `onPick` (a spinner beside it until
  the server answers, like a quick action), a refusal puts back that one
  pick with its reason under the chips, and leaving, Esc or
  Ctrl/Cmd+Enter only close it. On a form it's `onValueChange`. Down
  from the box goes to the chips, Left/Right and Home/End move along
  them, Space toggles, Up goes back.
- **Which picker is the plan's choice, not the option count's**: a field
  marked `small` is `MultiPick`; anything larger, or that grows with the
  data, keeps `MultiReference` (or `MultiChoice`). A switch by count
  would change how saving works the day the 26th option is added (cell
  pattern 18, "A small set").
- **How an app adopts it:** `npx ui-foundation sync`. Nothing changes
  until a plan marks a multi field `small`; then follow
  `docs/foundation/cell-patterns.md` pattern 18 "A small set": `value`
  is the record's (not `props.value`), `onPick` the single-field save as
  a function of the record.

## 4.18.4 — a list item's row edited in place sits side by side

- **Fix: `editInPlace({ kind: 'list' })` lays the item's row out as the
  form does** (#187). The row `renderItem` returns now sits in a flex row
  (`items-start gap-2`) inside the field, as in `ListEditor`'s row, so a
  fragment (a done box, then the text's `Field`) keeps the box beside the
  text box while an item is edited or added, instead of stacking it above.
  A single element still fills the width, so an app that wrapped its
  `renderItem` in its own flex row looks as before.
- **How an app adopts it:** nothing to do. An app that wrapped its
  `renderItem` only to work around this can drop the wrapper and share
  the form's fragment as is. `npx ui-foundation sync` picks up the note in
  `docs/foundation/cell-patterns.md`.

## 4.18.2 — three things an app found testing: a paused fake clock, a forced mutation's refetch, the mocks with storage blocked

Two playbook notes and a template fix; nothing in the package's code
changes. Run `npx ui-foundation sync` for the updated docs.

- **Docs: three fake-clock gotchas in the timed-screens recipe**
  (`docs/foundation/timed-screens.md`, "Testing a timed screen in
  Playwright"). After `clock.install()` the fake clock keeps moving in real
  time, so an open-ended count-up (a stopwatch, a hold that ends on a tap)
  drifts under load: pause it once the session opens and move it only with
  `fastForward`. `clock.pauseAt(Date.now())` fails with "Cannot
  fast-forward to the past" (the page's clock is already ahead), so pause
  at `Date.now() + 50`. A paused clock hangs axe and the dialog's close
  animation, so `clock.resume()` before either. With an example.
- **How an app adopts it:** `npx ui-foundation sync`. An app with a
  count-up screen whose Playwright readings are off under load pauses its
  clock as the example does.
- **Docs: forcing a mutation's success forces its refetch too**
  (`docs/foundation/add-an-entity.md`, step 8). An override that answers
  only the mutation is undone by the mutation's invalidation refetch, which
  reads the unchanged mock store; answer the follow-up GET (and the list's,
  if the screen shows it) with the record the mutation answered. With an
  example.
- **How an app adopts it:** `npx ui-foundation sync`. A spec that forces a
  mutation's success and then sees the old value gets the extra GET
  override.
- **Fix (template): the app renders in mock mode with storage blocked.**
  MSW 2.15's cookie store calls `localStorage.getItem` unguarded when its
  module loads (`msw/lib/core/utils/cookieStore.mjs`, an upstream MSW
  issue, not filed from here; `docs/DEFERRED.md` says when to drop the
  workaround), so where the browser blocks storage (a private window with
  site data blocked, or the `Storage` methods throwing)
  `import('./mocks/browser')` threw and the page stayed blank. `main.tsx`'s
  `enableMocking()` now calls `swapBlockedLocalStorage()` first: if a
  `localStorage` write throws, `window.localStorage` becomes an in-memory
  one for the page's life. Mock mode only: it runs after the
  `VITE_API === 'real'` check, so a real build keeps the browser's own
  storage (the package's storage reads already fall back on their own). `e2e/blocked-storage.spec.ts` blocks storage both ways (the
  methods throw, and `window.localStorage` itself throws) and checks the
  page renders; both fail without the fix.
- **How an app adopts it:** copy `swapBlockedLocalStorage` and its call
  (before `import('./mocks/browser')`, after the `VITE_API === 'real'`
  check) from the template's `src/main.tsx`, and copy
  `e2e/blocked-storage.spec.ts`, changing its assertion to something the
  app's home page shows.

## 4.18.1 — the MCP tools read the user after a write

A fix in the reference backend, which apps copy in; nothing changes in the
package.

- **Fix (template backend): a JSON-RPC batch that writes and then reads
  no longer fails with a 500.** Each MCP write commits its audit row last
  (`_audit` in `app/mcp_tools.py`), which expires the `User` the request
  loaded, so the next call in the same batch that read `caller.user` failed
  with `MissingGreenlet`. 4.18.0's rule, applied: `Caller` saves `user_id`
  when it's made, the audit row uses it, and the user is loaded again after
  the audit's commit. `test_a_batch_reads_after_a_write` (`tests/test_mcp.py`,
  signed in for real) fails without the fix.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.18.1`.
  An app with the MCP backend (4.2.0 or later) copies the change to
  `app/mcp_tools.py` from the template: `Caller`'s `user_id` (set in
  `__post_init__`), `user_id=caller.user_id` in `_audit`, and `await
  session.refresh(caller.user)` after its commit. Then copy the test. An
  app whose entities' MCP functions read the user after a commit of their
  own gets the same treatment.

## 4.18.0 — three fixes found by an app: links with spaces, a test fixture that hid a 500, waiting on several tables

Fixes, plus one new testing export, so a minor. Run `npx ui-foundation sync`
for the updated playbook.

- **Fix: a link address with a space in it is refused** (#177). `linkHref`
  added `https://` to anything without a scheme, so two words typed in a
  `LinkCell` (or the rich-text editor's link box) saved as
  `https://two words`, a link that goes nowhere. Whitespace inside an
  address is now refused for every kind (a bare address, `https://`,
  `mailto:`, `tel:`, a path, a heading); around it, it's trimmed as
  before. The cell says "An address has no spaces"; the editor's link box
  says "An address has no spaces. Remove them, or write each as %20."
  Another scheme keeps its old message.
- **Fix (template backend tests): the `client` fixture signs in for real.**
  It stood a detached `User` in for `get_current_user`, so a router that
  read `user.id` after `session.commit()` passed its tests and failed live
  with `MissingGreenlet` (the commit expires the user the request loaded).
  `client`, `test_widgets.py`'s `other_user_client` and `test_jobs.py`'s
  `api` now hold a `sessions` row and send its cookie
  (`tests/signed_in.py`, `session_cookie(session, user_id)`), and
  `tests/test_signed_in.py` fails on the old fixture. The rule is in
  `docs/foundation/add-an-entity.md`, "After a commit, in the backend":
  after a commit, read by a `user_id` saved before it, never by the `User`.
- **Fix: `defineA11ySuite` waits correctly on a page with several data
  views.** A view route waited on `[data-state="success"]`, which Playwright's
  strict mode refuses once two `DataTable`s (or an `EntityView` and a
  table) are on the page, and a nav page could be scanned before its
  screen was up. Both now wait until at least one data view shows its data
  (a view route) or the screen is up (a nav page), and none still shows
  its skeleton. The suite's options are unchanged.
- **`expectDataViewsLoaded(page, { success? })`** from
  `@tristan2828/ui-foundation/testing`: that wait, for an app's own specs.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.18.0`,
  `npx ui-foundation sync`.
  - Links: nothing to do.
  - Several data views: an app's spec that worked around the strict-mode
    failure (its own wait, or leaving a view route out of `viewRoutes`) can
    go back to `defineA11ySuite`, or call `expectDataViewsLoaded(page)`
    where it waited on `[data-state="success"]` itself.
  - Backend (copy-in, so by hand): copy `backend/tests/signed_in.py` and
    `test_signed_in.py` from the template, and in `conftest.py` replace the
    `get_current_user` override with `cookies = await session_cookie(session,
    1)` passed to `AsyncClient(..., cookies=cookies)`; do the same in any
    fixture of the app's own that returns a `User(...)` for
    `get_current_user` (the user needs a row; the template's `session`
    fixture seeds user 1). Then run the backend's tests: a route that reads
    the `User` after a commit now fails there, and the fix is to save
    `user_id = user.id` before the commit.

## 4.17.0 — reminders: an installable app and Web Push

Additive: new exports, a new Vite plugin and optional contract paths
(#167). Off until an app turns it on. See `docs/foundation/reminders.md`.

- **`pwa({ name })`** from `@tristan2828/ui-foundation/vite`: serves and
  builds `/manifest.webmanifest` (`display: standalone`, the theme's
  colours), icons (an SVG with the name's first letter, plain PNGs in
  `--primary` for iOS; `icon` swaps in the app's own PNG) and
  `/push-sw.js`, a service worker for pushes and notification clicks only
  (no fetch handler, no caching). Adds the manifest, theme-color and
  apple-touch-icon tags to `index.html`.
- **`usePushPermission()`**: `{ status, enable, disable, pending, error }`,
  status `off`, `on`, `needs-install` (iPhone or iPad in a browser tab),
  `blocked`, `unsupported` or `mock` (under MSW, whose worker holds the
  page). `enable()` asks the browser first thing, from the click, then
  registers the worker, subscribes with the backend's key and saves it.
  `createPushController` is the same rules without React.
- **`AllowReminders`**: explains, then asks, and says what to do in every
  state (the Home Screen steps on iOS, where to unblock).
- **Contract** (`openapi/foundation.yaml`, all `x-optional`):
  `GET /push/public-key`, `POST /push/subscriptions`,
  `DELETE /push/subscriptions/{id}`. MSW handlers: `pushHandlers` from
  `/mocks`.
- **Reference backend:** `app/push.py`, `send_push(session, user_id, title,
  body, url)`, with VAPID (RFC 8292) and aes128gcm encryption (RFC 8291,
  tested against its worked example) on `cryptography`, an optional
  `push` extra. Sends only to the browsers' push services
  (`PUSH_ALLOWED_HOSTS`), never follows a redirect, deletes a device the
  service says is gone. `push_subscriptions` and `reminders` tables
  (migrations `0014`, `0015`), and the `send-reminders` job: every minute,
  each reminder due in its own time zone, once a day, at most 15 minutes
  late. `PUSH_ENABLED`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`; the app
  refuses to start with push on and either missing.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.17.0`,
  `npx ui-foundation sync`. For reminders: copy `/push/*` and their three
  schemas from the package's `openapi.yaml` into the app's, add
  `pushHandlers` to the mocks and `pwa({ name })` to `vite.config.ts`, then
  the backend side as `docs/deploy.md` "Reminders (Web Push)" says (an app
  made from an older template copies `app/push.py`, `app/reminders.py`,
  `app/routers/push.py` and the two migrations from the template). An app
  without reminders does nothing.

## 4.16.0 — timed screens: a full-screen view, a session clock, a wake lock and sound cues

Additive: new exports only (#163, #164, #165, #166). See
`docs/foundation/timed-screens.md`.

- **`SessionView`**: the whole viewport over the app shell for a screen
  that runs for minutes. A modal named by its required `title`, focus
  kept inside, Esc and Close through `onOpenChange`, padded by the
  safe-area insets, a fade and no zoom. `fullscreenControl` adds a "Full
  screen" toggle for the browser's real fullscreen, absent where the
  browser has none (iOS Safari on a phone). `keepAwake` holds a wake lock
  while open. `initialFocus` picks the control focused on open.
- **`useWakeLock(active)`**: a screen wake lock while `active`, asked for
  again each time the tab comes back (the browser drops it when hidden),
  released on deactivate or unmount, including a request still in flight.
  A no-op where the API is missing or refused.
- **`useSessionClock({ running, endsAt })`**: `{ elapsed, status, paused,
  start, pause, resume, stop }`. Elapsed from `performance.now()` each
  animation frame, so it doesn't drift; paused time left out; `idle` →
  `running` → `done` at `endsAt`. `running: false` holds it still without
  pausing it (the view closed).
- **`usePrefersReducedMotion()`**, through `useSyncExternalStore`.
- **Audio cues**: `unlockAudio()` (call it from the click that starts a
  session), `chime({ pitch, volume, duration })`, `sequence([...])`,
  `say(text)`, `hush()`, `vibrate(pattern)`. Web Audio and speech
  synthesis, no audio files. Each is a no-op where the browser can't
  make the sound. A cue before `unlockAudio()` is dropped, never played
  late.
- **`useMuted(key)`**: `[muted, setMuted]`, remembered in `localStorage`,
  kept in memory where storage is blocked, and followed across tabs.
- **Docs:** `docs/foundation/timed-screens.md`, with the Playwright recipe
  for a timed screen's states: `clock.install()` before `goto`, then
  `clock.fastForward()`, never `runFor()`.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.16.0`,
  `npx ui-foundation sync`. A screen that built its own full-screen
  `Dialog`, wake-lock hook, Web Audio module or clock can replace it with
  these. Nothing changes until it does.

## 4.15.0 — the accessibility suite scales with the nav

Additive (#161). `defineA11ySuite`'s "every nav page" visited every
sidebar page in one test, so an app of about 20 pages ran past
Playwright's 30 s timeout on a loaded machine.

- **`defineA11ySuite({ nav })`**: the app's `NavEntry[]` (the one
  `AppShell` gets). Each nav page becomes its own test, in both themes,
  plus one test that the rendered sidebar links exactly those pages.
- **Without `nav`**, the pages are still found in the sidebar at run
  time, and that one test's timeout now grows by 10 s per page.
- **Pages in a folded sidebar section are found too** (links read by
  element, not role), for apps using 4.14's collapsible sections.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.15.0`,
  `npx ui-foundation sync`, then in `e2e/a11y.spec.ts` import the nav
  (`import { NAV_ITEMS } from '../src/nav'`) and pass `nav: NAV_ITEMS`.

## 4.14.0 — sidebar sections that fold, remembered

Additive (#152): two optional fields on `NavSection`; a nav that doesn't
use them is unchanged.

- **`collapsible: true`** turns a section's label into a button with a
  chevron (`aria-expanded`, `aria-controls`) that folds its entries away.
  Enter and Space toggle it; focus stays on it.
- **Remembered per browser** in `localStorage`, by the section's label;
  **`defaultOpen: false`** starts it folded for a first visit.
- **The section holding the current page is always open** (its label is
  `aria-disabled`), and arriving at a page in a folded section unfolds it.
- **The icon rail** shows every section's entries, folded or not, so no
  page is out of reach there.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.14.0`,
  then add `collapsible: true` to the sections in `src/nav.ts`.

## 4.13.0 — row-edit cells as components

Additive (#155). Cell pattern 18's "In a table's rows" cells, which every
app copied, now ship from the package:

- **`NameCell`** (`label`, `value`, `save`, `schema?`, `children?`): one
  line, Enter saves, the form's rule first, a taken name's 422 in the cell.
- **`ChoiceCell<T>`** (`label`, `value`, `options`, `render`, `save`): the
  list opens with the cell, a pick saves, closing gives up.
- **`LinkCell`** (`label`, `value`, `save(link | null)`, `linkText?`,
  `emptyLabel?`): a link out (new tab, said to screen readers) or the
  not-set label; a bare address gains `https://`, another scheme is
  refused, a blank clears it to `null`.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.13.0`,
  `npx ui-foundation sync`. An app with its own `row-edit-cells.tsx` can
  swap each cell for the package's (same labels, so its specs keep
  passing) and delete the file.

## 4.12.0 — a plain date field, and arrow keys in the calendar

Additive (#157), plus a fix to the shipped `Calendar`.

- **`DateField`**: a plain date (`'YYYY-MM-DD'`, or `''` for not set) as a
  button opening the `Calendar` in a `Popover`. One control for the form
  (a `Controller`) and for editing in place (`kind: 'choice'`: a pick
  saves). `clearable` adds Clear for an optional field. The chosen day
  (else today) has focus when it opens.
- **`formatPlainDate(value, options?, locale?)`**: "Sep 2, 2026", never
  shifted by the time zone (checked in browsers at UTC−10 and UTC+14).
- **`ui/calendar` fix:** the arrow keys didn't move focus between days.
  shadcn's `CalendarDayButton` made a ref for that but never passed it to
  the button. Every app's date picker built on the package's `Calendar`
  (the template's Available From included) gets arrow keys with this
  release.
- **Docs:** the plan template's `date` type is now the package's
  `DateField` rather than a variant of `date-time`. `add-an-entity.md`
  says how to wire one: contract, form, cells, editing in place, backend.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.12.0`,
  `npx ui-foundation sync`.

## 4.11.0 — a progress ring, a step bar, a half star, and a highlighted row

Additive (#154, #156): new exports, one optional `DataTable` prop and two
tokens; nothing changes until an app uses them. See
`docs/foundation/cell-patterns.md` patterns 9, 13 and 22.

- **`ProgressRing`** (`done`, `total`, `label?`): done out of total as a
  small ring filling clockwise beside the count ("4/6"); `foreground`
  under way, `success-text` complete, "Not started" for zero of zero.
- **`StepBar`** (`value`, `steps` = 5, `word`, `label?`): an ordered enum
  of bands as a short bar of steps, the band's word beside it, named
  "Quality: High, 4 of 5".
- **`RatingStar`** (`value: 'full' | 'half' | 'empty'`, `word`): a
  three-value enum as one star; the half is the left half filled over
  the whole outline.
- **`DataTable` `highlightRow`**: the row to look at, an info wash on
  every cell (over the stripe and the pinned columns) with a bar at its
  start. Muted text inside it is darkened (new tokens `--table-highlight`,
  `--table-highlight-muted-foreground`): plain `muted-foreground` is
  4.09:1 on the wash.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.11.0`,
  `npx ui-foundation sync`. An app that drew its own ring, step bar or
  half star replaces it with the package's; one that greyed done rows
  with opacity switches to `text-muted-foreground` (pattern 22).

## 4.10.0 — a notice across a record's page, and a credit for its data's source

Additive (#158, #159): new optional props and exports; a view that passes
neither looks exactly as before.

- **`EntityView` `notice`**: under the header, above both columns, across
  the page at every width. It sits in a `role="status"` region that's
  always rendered, so a notice appearing or clearing after the page loads
  is announced and one there from the start isn't.
- **`Notice`**: `tone` (`info`, `success`, `warning`, `destructive`), an
  optional `title`, the message, an optional `action` and `icon`. A wash
  of the tone with `foreground` text, and no role of its own.
- **`EntityView` `footer`**: after every section (below both columns in
  the rail layout, last on a phone), in caption type, outside any card.
- **`SourceCredit`**: `sources: { name, href, note? }[]`, "Data from A and
  B." with each name a link opening in a new tab (said to screen readers),
  then each `note` as written.
- **A new primitive, `@tristan2828/ui-foundation/ui/alert`** (shadcn's
  Alert, which `Notice` is built on), with its destructive variant's text
  patched to `--destructive-text`: upstream's was 3.2:1 on the dark card.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.10.0`,
  `npx ui-foundation sync` (`add-an-entity.md` and `design-language.md`
  say when to use each). An app that had added `alert` to its own
  `src/components/ui/` must now import the package's (lint says so).

## 4.9.1 — a save of a record outside its caches says so

Package only (#153). `useRecordUpdate` builds each save from the record it
finds under `detailKey` or `listsKey`. When a screen held the record
somewhere else (a query gathering a related list's records), a save
failed with a plain `Error` instead of an `AppError`, so nothing on screen
explained it. Now:

- **An object change** (`mutate({ status: 'done' })`) is sent anyway; it
  needs no current record. It isn't shown until the server answers, and
  only where the keys reach, so the screen's own query has to refetch
  (`onSuccess`) to show it.
- **A function change** (`mutate((record) => …)`) can't be built, so it's
  refused with an `AppError` (`kind: 'server'`, "It isn't loaded on this
  page. Reload and try again"), toasted like any refusal or handed back to
  `mutateAsync` when editing in place.
- **Both warn in the console**, naming the keys searched, in every build.

- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.9.1`,
  `npx ui-foundation sync` (a note in `add-an-entity.md`). Nothing changes
  for a save whose record is cached.

## 4.9.0 — the schema in build-info.json, and grouped API addresses for MCP

Additive (#149, #150). An app that doesn't pass the new options sees no
change.

- **`buildInfo({ alembic })`**: the Alembic versions folder, from the Vite
  root (`backend/migrations/versions`). `build-info.json` gains `schema`,
  the head revision, read from the migration files (no Python in the
  build). No head or several fails the build. The template passes it.
- **`buildInfo({ extra })`**: a function whose fields are merged into
  `build-info.json`. It can't set `api`, `commit`, `pr`, `builtAt` or
  `schema`; the build fails if it tries.
- **Template backend: `McpEntity.api_path`** (optional, default
  `/api/<name>`): where the record is in the API, for an API grouped by
  module. A pasted `/api/media/channels/3` now reads the record.
  `check_entities` also refuses an API path outside `/api/`, or two
  entities with the same one.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.9.0`.
  For the schema, pass `alembic` to `buildInfo()` in `vite.config.ts`, and
  make sure the build stage has the migrations (`docs/deploy.md` "Which
  build is live"). An app with its own plugin rewriting `build-info.json`
  deletes it and passes `alembic` or `extra`. For MCP, copy the changes to
  `app/mcp_entities.py`, `app/mcp_tools.py` and `tests/test_mcp.py` from
  the template at the 4.9.0 tag (keep the app's own `ENTITIES`), then set
  `api_path` on each entity whose API isn't at `/api/<name>`.

## 4.8.0 — rows grouped under headings, and a pill filter

Additive: new optional props and exports; nothing changes until a table
opts in (#135). See `docs/foundation/cell-patterns.md` pattern 21.

- **`DataTable` `groupBy` and `groupSummary`**: rows under headings, in
  the server's order, a heading row (`<th scope="rowgroup">`, its own
  `<tbody>`) starting each run of one key, with a summary of the group's
  rows on the page. A group split across pages repeats its heading.
- **`byDay(field, { now, timeZone, weekStartsOn, locale })`**, a
  `groupBy` for feeds and logs: Today, Yesterday, Earlier this week,
  "Week of 6 Oct" for four weeks back, then months; Upcoming and No date.
  Calendar days in the zone, via Intl (no new dependency).
- **`DataTable` `header={false}`**: no header row on screen, the column
  names kept for screen readers, no hidden sort buttons to tab into.
- **`PillFilter`**: one quick filter as pills (All plus the options), on
  shadcn's ToggleGroup, now shipped as the primitive
  `@tristan2828/ui-foundation/ui/toggle-group`. The value is the app's,
  from `useTableUrlState` like any filter.
- **How an app adopts it:** `npm install @tristan2828/ui-foundation@4.8.0`,
  `npx ui-foundation sync`. An app that had added `toggle-group` to its
  own `src/components/ui/` must now import the package's (lint says so).

## 4.7.0 — scheduled jobs in the reference backend

Template backend only (#136). An app that pulls from an outside service or
cleans up nightly registers a job instead of writing its own loop in
`lifespan`, and gets what each app would otherwise get wrong:

- **`register_job(name, every=…, run=…, run_at_start=False, timeout=…)`**
  in `app/jobs.py`. Jobs start from the lifespan when `JOBS_ENABLED` (on by
  default with `APP_ENV=production`, off otherwise).
- **One run at a time, once per interval, across processes**: a Postgres
  advisory lock per job, and a scheduled run that finds the job started
  less than `every` ago skips. Jitter keeps jobs off the same second.
- **`job_runs`** (migration `0013`): every run's times, outcome
  (ok, failed, skipped), error and summary, kept `JOB_RUNS_KEEP_DAYS` (30).
- **A failure never stops the schedule**: logged, sent through
  `report_error`, recorded.
- **`GET /api/jobs`** and **`POST /api/jobs/{name}/run`** (202, or 409
  while running), signed in, in the contract with a new `ConflictError`
  response.
- **How an app adopts it:** copy `app/jobs.py`, `app/routers/jobs.py`,
  `scripts/check_jobs_live.py` and `tests/test_jobs.py` from the template
  at the 4.7.0 tag. Apply the changes to `app/config.py`, `app/main.py`,
  `app/models.py`, `app/schemas.py` and `app/openapi_responses.py`. Add
  migration `0013_job_runs.py`, renumbered onto the app's own chain. Add
  the two paths, the `Job`/`JobRun` schemas and `ConflictError` to
  `openapi.yaml` and run `npm run gen:api`. Then register the app's jobs
  (`docs/deploy.md` "Scheduled jobs").

## 4.6.0 — MCP addresses under a section

Template backend only (#141). MCP's `fetch`, `update`, `delete` and
`restore` only understood `/<entity>/<id>`, so in an app that groups its
screens under a section (`/media/channels/3`) a link pasted into a chat
wasn't recognised.

- **`McpEntity.path`** (optional, default `/<name>`): where the record's
  page is in the app. A pasted address is matched against every entity's
  path plus `/<id>`; the API's form (`/api/<name>/<id>`) and a full link
  still work. The addresses the tools hand back use the path, so a chat
  links to the page the user would open.
- **`check_entities`** runs when `mcp_entities.py` loads and refuses a
  malformed path, one under `/api`, or two entities with the same path.
- **How an app adopts it:** copy the changes to `app/mcp_entities.py`,
  `app/mcp_tools.py` and `tests/test_mcp.py` from the template at the
  4.6.0 tag (keep the app's own `ENTITIES`), then set `path` on each
  entity whose pages aren't at `/<name>`.

## 4.5.0 — which build is live, and production refuses a mock build

Additive. Two apps had each built both of these by hand (#142, #143).

- **`@tristan2828/ui-foundation/vite`**, a new entry point: `buildInfo()`,
  a Vite plugin. On `vite build` it writes `dist/build-info.json` (`api`:
  `"real"` or `"mock"`, `commit`, `pr`, `builtAt`) and sets
  `import.meta.env.VITE_BUILD_COMMIT`, `VITE_BUILD_PR` and
  `VITE_BUILD_REPO_URL` from the build's `BUILD_COMMIT`, `BUILD_PR` and
  `BUILD_REPO_URL` (or its `repoUrl` option). `vite` is now an optional
  peer dependency (every app already has it).
- **`AppShell`'s `version`** (optional, `AppShellVersion`): the short
  commit in the sidebar footer, linking to its PR, or to the commit when
  there's no PR. Nothing shows without a commit, so development shows
  nothing.
- **Template backend:** with `APP_ENV=production`, `production_problems`
  refuses to start when `STATIC_DIR` has no `build-info.json` or it says
  `"mock"`, naming `npm run build:real`.
- **How an app adopts it:** add `buildInfo({ repoUrl: '<the app's repo>' })`
  to `vite.config.ts`'s plugins, pass `version` to `AppShell` as the
  template's `src/App.tsx` does, and set `BUILD_COMMIT` (and `BUILD_PR`
  when there is one) where the app is built (`docs/deploy.md` "Which build
  is live"). The backend check is copy-in: take `frontend_build_problem`
  and the `static_dir` argument from the template's
  `app/deploy_checks.py` and `app/main.py`, and **build with the plugin
  before deploying it**, or production will refuse to start for want of
  `build-info.json`. An app that already has its own check can drop it.

## 4.4.1 — the Postgres check runs on its own database

Template only. `scripts/check-backend-postgres.sh` used the dev
`docker-compose.yml` Postgres on :5432 with its persistent volume, so it
failed when another checkout (a worktree, another app) held :5432, and
when the volume had been migrated by a branch this one doesn't have
("Can't locate revision"). It now runs a compose project of its own, named
for the checkout's path, on a free port (`CHECK_POSTGRES_PORT` to choose
one), and deletes it after the run. `docker-compose.yml` publishes
`${POSTGRES_PORT:-5432}`, so `docker compose up` for development is
unchanged.

- **How an app adopts it:** copy the two files' changes from the template
  at the 4.4.1 tag, if the app still has the template's script.

## 4.4.0 — long text that saves as it's typed

Additive: two new optional options on `editInPlace`; nothing changes until
a field opts in. Asked for to make notes feel like Notion: no click away to
save.

- **`autosave: true`** on a `long-text` field edited in place: it saves
  about a second after typing stops, without leaving the field, and at once
  on leaving it. It stays editable while a save is in flight; the next save
  waits behind it and sends the latest draft, so saves never cross. A quiet
  "Saving…" / "Saved" line sits under it. A refusal keeps exactly what was
  typed with the reason, as before. Esc saves what's left and closes:
  nothing reverts. Rich text that can't round-trip (`onProblem`) still
  saves nothing.
- **`alwaysEditable: true`** (implies `autosave`): the editor is the value
  at rest, with no click to open, and never closes. At rest it shows the
  editor rather than the read view, so links in it are edited, not
  followed.
- **Leaving the page** with only autosaving text unsaved saves it and goes
  on; "Discard your changes?" shows only if that save fails. Hiding the
  page saves too.
- **Fix: Esc in a rich-text field edited in place now gives up the edit**,
  as `cell-patterns.md` always said. ProseMirror marked every Esc handled,
  so the field never saw it and Esc did nothing.
- The template's Widget Description autosaves (still opened with a click).
- **How an app adopts it:** add `autosave: true` (or `alwaysEditable: true`,
  and drop `autoFocus` from its control) to the long-text field's
  `editInPlace`. See `docs/foundation/cell-patterns.md` "Editable value".

## 4.3.1 — MCP: a refused write leaves nothing behind

Backend only, a fix to `app/mcp_tools.py` since 4.2.0. When an entity's router
refused a `create` or `update` part way through (a field error raised after
it had already changed part of the record), the chat was told "Nothing was
saved", but the partial change stayed in the request's session. A later
write in the same request (a JSON-RPC batch) then committed it, with no
row in `mcp_audit_log`. A refused write is now rolled back
(`_refused`). Found adopting 4.2.0 in an app whose task router applies
fields before its focus rule refuses. 4.3.0's `delete` and `restore` need
no change: their routers refuse before they change anything.

- **How an app adopts it** (the backend is copied in): in
  `app/mcp_tools.py`, add `_refused` and use it in both `except
  RequestValidationError` blocks, as in the template at the 4.3.1 tag. Add
  `test_a_refused_write_leaves_nothing_for_a_later_write_to_save` to
  `tests/test_mcp.py`, rewritten for one of the app's own routers that
  changes a field before refusing another.

## 4.3.0 — soft delete as an entity pattern, and an MCP delete that only soft-deletes

Additive: a new endpoint, a new list parameter and two new MCP tools in the
reference backend and template; nothing in the package's exports changes.
Issue #137.

- **The entity plan asks how a record is deleted:** retired by a status,
  soft-deleted, or hard-deleted. `docs/foundation/add-an-entity.md`
  "Deleting" shows the soft pattern.
- **Widgets are soft-deleted.** `DELETE /widgets/{id}` now sets a nullable
  `deleted_at` (migration `0012`, commented) instead of removing the row.
  New `POST /widgets/{id}/restore` and `deleted=true` on the list (only the
  deleted). A deleted widget is a 404 to get, update and delete. The
  delete toast offers Undo.
- **MCP gains `delete(url)` and `restore(url)`,** offered only for entities
  whose `McpEntity` sets both. `delete` is marked `destructiveHint`, so the
  chat asks before each call; one record per call. Both are logged in
  `mcp_audit_log` with the whole record. An entity that deletes for good
  gets no delete tool.
- **How an app adopts it:** `docs/consuming.md` "Adding soft delete to a 4.x
  app".

## 4.2.0 — AI chats read and write an app's records through MCP

Additive, and backend only: nothing in the package or the contract changes.
The reference backend gains a Model Context Protocol endpoint and the OAuth
2.1 sign-in that custom connectors require, off until `MCP_ENABLED=true`.
Issue #132.

- **`/mcp`** (streamable HTTP, stateless JSON-RPC, stdlib only) with five
  tools: `fetch(url)` (one record by the app's own address,
  `/<entity>/<id>`, with its fields, labels and the titles of the records
  it points at), `search(query)`, `list(entity, filters, search, sort,
  offset, limit)`, `create(entity, fields)` and `update(url, fields)`.
  **No delete tool.** `create` and `update` call the entity's router
  functions, so validation, per-user scoping and the 404 for another
  user's record are the API's; refused fields come back as text.
- **`app/mcp_entities.py`** is where entities are described once: the name
  in the address, the out/create/update schemas, the title field, list
  filters and sorts, which fields point at other entities. The tools are
  generated from it. The template registers `widgets` (read and write) and
  `widget-categories` (read only).
- **Every write is logged** in `mcp_audit_log`: user, chat, time, entity,
  record, and the changed fields before and after.
- **OAuth 2.1** (`app/routers/oauth.py`): discovery documents, dynamic
  client registration (public clients, https or loopback redirects, a cap),
  an approval page behind the app's own session (so its rate limits and
  two-step sign-in apply), PKCE S256 required, single-use hashed codes,
  rotating refresh tokens whose reuse ends the connection, revocation.
- **Docs:** the template's `docs/deploy.md` "AI chats (MCP)": turning it on,
  connecting Claude, the log, ending a connection, and which paths to let
  through an access proxy that would otherwise block the provider's servers.
- **Checks:** `tests/test_mcp.py` (SQLite) and, against real Postgres,
  `scripts/check_mcp_live.py` run by `check-backend-postgres.sh`.
- **How an app adopts it** (the backend is copied in, so by hand): see
  `docs/consuming.md` "Adding AI chats (MCP) to a 4.x app".

## 4.1.0 — error reporting

Additive: a new optional `FoundationProviders` prop, a new optional path in
the contract, new mocks. Nothing changes until an app turns it on. Issue
#126.

- **A seam, with a Sentry-protocol destination.** The reference backend's
  `report_error(exc, context)` (`app/error_reporting.py`) runs for every
  500 and is there for app code. It always logs. With
  `ERROR_REPORTING_DSN` set, it also sends a Sentry envelope over plain
  HTTP (stdlib only, no SDK, in the background) to Sentry or a
  self-hosted Sentry-compatible server such as GlitchTip.
- **The browser reports too**, when `FoundationProviders` gets
  `errorReporting` (or `{ release }`). That covers `RouteErrorBoundary`,
  `window` `error` and `unhandledrejection`, and TanStack Query failures of
  kind `server` (never `auth`, `notfound`, `validation`, `rate_limited` or
  `network`), each at most once a minute. Reports go to the app's own
  `POST /api/client-errors`, signed in only, and the backend forwards them
  under the session's user. Duplicates are dropped (once a minute per
  session), and each session is capped at `CLIENT_ERRORS_PER_MINUTE`.
- **Privacy:** a report holds the error's type, message and stack, the
  route pattern, the method and status, the release and the user's id.
  Never bodies, cookies, headers, form values or query strings. Query
  strings, and a database error's SQL and parameters, are cut from
  messages and stacks. Tested on both sides.
- **Contract:** `POST /client-errors` (`x-optional`, `ClientErrorReport`):
  204, 401, 422, 500.
- **Mocks:** `clientErrorHandlers`, `getMockClientErrors()`,
  `resetMockClientErrors()`.
- **How an app adopts it:**
  1. Upgrade, then pass `errorReporting={{ release: import.meta.env.VITE_RELEASE }}`
     to `FoundationProviders`. This needs a data router
     (`createBrowserRouter`).
  2. Add `clientErrorHandlers` to the app's MSW handlers and
     `resetMockClientErrors()` to its reset.
  3. Copy `/client-errors` and `ClientErrorReport` into `openapi.yaml`, then
     run `npm run gen:api`.
  4. Backend, by hand from the template: `app/error_reporting.py`,
     `app/routers/client_errors.py` (included in `main.py`), the 500
     handler in `app/errors.py`, `request.state.user_id` in
     `get_current_user`, `ClientErrorReport` in `app/schemas.py`, the
     settings in `app/config.py`, and `tests/test_error_reporting.py`.
  5. Set `ERROR_REPORTING_DSN` (and `RELEASE`, `VITE_RELEASE`). Unset,
     everything still works and logs as before. See the template's
     `docs/deploy.md` "Error reporting".

## 4.0.0 — sign-in limits and two-step sign-in

**Breaking:** the foundation's part of the contract changes (`POST
/auth/login`), and so do `useAuth().login`'s result, `AppError`'s kinds and
`ApiResponse`. Upgrade steps: [`docs/consuming.md`](docs/consuming.md)
"Moving a 3.x app to 4.0". Issues #124 and #125, shipped together so the
contract changes once.

- **Too many failed sign-ins are refused** (issue #124). The reference
  backend counts failures in a `login_failures` table, per client IP (10 in
  15 minutes) and per account (20 in an hour, from any IP), all settings.
  Over either, `POST /auth/login` answers **429** with `Retry-After`,
  before the password is checked. A session starting clears that IP's and
  that account's failures. The account key is a hash of the email, so an
  unknown email counts like a known one and no address is stored.
- **Two-step sign-in with TOTP and recovery codes** (issue #125), stdlib
  only (RFC 6238, checked against its test vectors). For an account with
  TOTP on, the password answers **202 `{"next": "totp"}`** and no session.
  A short-lived, single-use pending sign-in (its own `pending_login`
  cookie, stored hashed) waits for `POST /auth/login/totp` with a code or
  a recovery code: a 30-second step, one step of drift either way, a used
  step refused. A wrong code is a 401 and counts toward the limits. Five
  wrong codes, or five minutes, end the pending sign-in: **410**, start
  again. Turned on per account with `scripts/enable_totp.py` (it needs one
  right code first) and off with `scripts/disable_totp.py`.
- **Contract** (`openapi/foundation.yaml`): `/auth/login` gains `202`
  (`LoginNextStep`) and `429` (`RateLimitedError`, with `Retry-After`);
  new optional path `/auth/login/totp` (`TotpLoginRequest`,
  `SignInExpiredError`); `LoginRequest.password` gains `maxLength: 1024`,
  which the backend already enforced (from DEFERRED: "the next major
  release").
- **Package:**
  - `AppError` kind `rate_limited`, with `retryAfterSeconds` from
    `Retry-After`. `toAppError(status, body, headers?)` maps a 429 to it.
    `ErrorState` titles it "Too many attempts".
  - `ApiResponse.headers`.
  - `useAuth().login` resolves to a `SignInResult`, and the context gains
    `submitTotp`.
  - `LoginRoute` has the second step: one code field
    (`autocomplete="one-time-code"`, `inputmode="numeric"`), "Use a
    recovery code", the error on the field, "Start over", and back to the
    password with the reason when the pending sign-in has gone. A 429
    shows on the form and holds the button until `Retry-After` has passed,
    with no retry offered.
  - Mocks: a two-step account (`MOCK_TOTP_USER`, `MOCK_TOTP_CODE`,
    `MOCK_RECOVERY_CODE`) and `/auth/login/totp`. The e2e override takes
    `headers`, so a spec can force a 429 with its `Retry-After`.
- **Reference backend (by hand):** migration `0010` (`login_failures`,
  `users.totp_secret`/`totp_last_step`, `recovery_codes`, `pending_logins`,
  all commented), `app/login_limits.py`, `app/totp.py`, the two scripts,
  the routes in `app/routers/auth.py`, and `app/errors.py` keeping an
  `HTTPException`'s headers. `tests/test_login_limits.py`,
  `tests/test_totp.py`.
- **Docs:** the template's `docs/deploy.md` "Sign-in limits" (the
  settings, the lockout trade-off, uvicorn's `--proxy-headers`) and
  "Two-step sign-in" (the scripts, recovery, and why database backups must
  be encrypted: the TOTP secret is stored as is).
## 3.30.1 — Escape never clears a multi picker

A fix; nothing to change. Run `npx ui-foundation sync` for the updated
cell patterns.

- **Fix: a second Escape no longer empties `MultiChoice` or
  `MultiReference`** (issue #123). Base UI clears a multiple combobox on
  Escape while its list is closed, so picking and pressing Escape twice
  wiped every chip, on a form with nothing saying so. Escape now closes
  the list when it's open and leaves the value alone when it's closed;
  the key goes on to whatever holds the picker, so editing in place gives
  up on the second Escape with the saved picks (before, it emptied the
  field and waited for a third). Chips still come off by their remove
  button, Backspace in the empty input, or unpicking in the list. An
  app's e2e helpers that close a picker with Escape no longer race the
  list closing.

## 3.30.0 — a widget card for hub pages

Additive: new components and one new optional prop, nothing existing
changes. Run `npx ui-foundation sync` for the updated design language and
AGENTS.md block.

- **New components `WidgetCard`, `WidgetList` and `WidgetListItem`**
  (issue #121): a hub page's small widget, a titled card holding a short
  list that loads on its own. It owns the four required states the way
  `DataTable` does (`isLoading`, `error`, `onRetry`, `isEmpty`,
  `emptyMessage`): a skeleton of `skeletonRows` rows so the card keeps its
  height, one quiet empty line, and the error inside the card with a
  retry, so one failing widget never takes the page down. The header has
  an optional icon, a real heading (`headingLevel`, h2 by default) that
  names the card's region, and an optional `link` to the full list,
  described by the title so several "All" links stay distinct. A row is a
  route link (`to`), an external link (`href`, a new tab) or plain text,
  cut to one line with the whole text in its name and tooltip, then an
  optional muted `note` and a `trailing` badge or control; a control gets
  the row text's id for its `aria-labelledby`.
- **`ErrorState` takes `size="compact"`** for a small container: less
  padding, the icon beside the title. The default is unchanged.
- **Fix: `SecondaryFilters`' button is named by its content.** axe 4.14
  (which a fresh `npm install` now resolves) flags an `aria-label` that
  doesn't hold the visible text ("Filters 1" isn't in "Filters, 1
  active"), as voice control reads it. The name is unchanged, "Filters,
  1 active", so specs matching it still pass; it's now built from the
  label, the visible count and a hidden " active".
- **Design language: "Widget cards (hub pages)"**: when to use one, three
  to six rows, the error staying in the card, the grid they sit in.
- Checked by Storybook's `app/WidgetCard` stories (three widgets on a
  page, and each in every state): axe, the token check and the glyph check
  in both themes, axe again at `large`, and specs for the region names,
  the header link's description, a switch named by its row, the cut row
  and the skeleton's height. Each check failed on a negative control.

**Using it:** nothing to do on upgrading. An app that built its own
widget card can swap it for `WidgetCard` and drop its own skeleton,
empty and error markup.

## 3.29.0 — sidebar nav sections

`AppShell`'s `nav` takes labelled sections beside plain entries, for an
app with more than one module: `{ label, items: NavItem[] }` becomes its
own sidebar group with that label. Additive: a `NavItem[]` is still a valid
`nav`, and a nav with no sections renders exactly as before, one
"Navigation" group.

```ts
export const NAV: readonly NavEntry[] = [
  { to: '/', label: 'Home', icon: HomeIcon, end: true },
  {
    label: 'Projects',
    items: [
      { to: '/projects', label: 'Projects', icon: ListIcon },
      { to: '/projects/categories', label: 'Categories', icon: TagIcon },
    ],
  },
]
```

- **New exports:** the types `NavSection` and `NavEntry` (`NavItem |
  NavSection`). `AppShellProps['nav']` is now `readonly NavEntry[]`.
- **One current entry, the most specific.** An entry used to be active on
  any path that *started with* its route, so `/projects` and
  `/projects/categories` were both current on the Categories page, and
  `/projects` was current on `/projects-archive` too. Now matching is on a
  path-segment boundary, and only the most specific match is current
  (`aria-current="page"` and the sidebar's active style). `end: true`
  still means exact.
- **The links are plain `Link`s, not `NavLink`s,** so they no longer get
  NavLink's `active` class; the active style was always the sidebar's own
  `data-active`, and `aria-current` is still set on the current entry.
- Checked by `app/AppShell` stories (axe and the token check in both
  themes) and `e2e/app-shell.spec.ts` (the groups, and one current entry),
  each with a negative control.

**Using it:** nothing to do on upgrading. To group, write `src/nav.ts` as
`readonly NavEntry[]` with sections. An app whose CSS targets the nav's
`a.active` should use `[aria-current="page"]` instead.

## 3.28.0 — a large density, for a screen read from a distance

`data-density="large"` joins `compact` and `comfortable`: a TV used as the
desktop monitor, with a mouse and keyboard, read from across the room.
Unlike the other two it isn't only tables. Everything under it grows by
about a quarter: body text 14 → 18px, controls 32 → 40px tall, icons
16 → 20px, the sidebar 256 → 320px, table rows to match. Breakpoints and
`max-w-*` containers stay put, so a wide screen keeps its wide layout
(browser zoom would move them).

No new props, components or exports, and **nothing changes for an app
that doesn't set it**: every token it reads defaults to the value the
primitive had before, and the Storybook checks hold the default sizes to
the pixel.

- **How it reaches everything:** Tailwind compiles every spacing, size
  and icon utility to `calc(var(--spacing) * n)` and every `text-*` to
  `var(--text-*)`. `large` redefines those (plus `--radius`, the `--type-*`
  roles and the `--table-*` tokens) in `styles/theme.css`, so the
  package's components and the app's own Tailwind classes grow together.
- **Primitives patched** where a size bypassed that scale, each reading a
  token whose default is today's value: the sidebar's widths (`16rem`,
  `18rem`, `3rem` → steps of `--spacing`), `Switch` (fixed px), the small
  `Button` and `Toggle` text and the calendar's weekdays (`0.8rem` →
  `--control-text-sm`), `DropdownMenu`'s minimum width, `EntityView`'s
  label column and rail, and `DataTable width="content"`'s minimum.
- **Storybook:** a Density toolbar (sets `data-density` on `<html>`, as an
  app would) and `patterns/Density` (the primitives, `DataTable` and the
  sidebar at each density, made-up data). axe runs on those stories and on
  every primitive's own story at `large`, in both themes.

**Using it:** set `data-density="large"` on `<html>` (for example from a
setting the app keeps itself). Set it on `<html>`, not on a wrapper:
menus, selects, dialogs and tooltips are portaled to `<body>`. Run
`npx ui-foundation sync` for the updated design language ("Density"). An
app's own fixed sizes (`h-[18px]`, `w-[240px]`) stay their size at
`large`; write them as steps of the scale to have them grow.

## 3.27.4 — axe checks wait for a popup to finish opening

Nothing for an existing app to do. `expectNoAxeViolations` (from
`/testing`) now waits for the page's open and close transitions to finish
before running axe. A popup fading in is already visible to Playwright,
and its text is blended with the page behind it: CI failed the
template's phone Filters sheet at 4.37:1 mid-fade, on colours that measure
4.74:1 once it's open. Endless animations (spinners, skeletons) aren't
waited for. An app's own spec that builds `AxeBuilder` itself straight
after opening a popup has the same race; calling `expectNoAxeViolations`
instead fixes it.

## 3.27.3 — `create-app.sh` runs on macOS

Nothing for an existing app to do. `create-app.sh` used two GNU-only
flags: `sed -i` with no suffix (BSD sed reads the expression as the
suffix) and `tar --wildcards` (macOS's bsdtar rejects it). The `<title>`
is now set in the script's `node` step, and a downloaded tag is extracted
whole into a temporary folder before its `template/` is copied. Checked
against bsdtar 3.8 (the old flag fails, the new extraction gives the same
128 files as before), not on a Mac itself.

## 3.27.2 — two package fixes from the first review

No export or prop changes; nothing is required beyond the upgrade.

- **A link to `//example.com` is refused** in the rich-text editor's link
  box, like `javascript:`. It looked like a path on this site but the
  browser reads it as another site (`/\example.com` too).
- **Logging out when the server can't be reached still logs out on
  screen.** `useAuth().logout()` ends the session in the app whatever the
  request does, and still rejects when the server didn't confirm. The
  shell's Log out button lands on a clean `/login` either way. An app that
  calls `logout()` itself and catches the rejection to stay "logged in"
  now finds the user logged out.

## 3.27.1 — reference backend fixes from the first review

Template only: the package doesn't change. Six findings from the first
whole-project review, all in `template/backend/` and the template's mocks.
The backend is copied into each app (`ARCHITECTURE.md` "Why shared code"),
so **an existing app doesn't get these by upgrading**. Apply the ones that
fit by hand (below). No contract shape changes: each 500 that becomes a
422 was already declared as a 422 in `openapi.yaml`.

- **PATCH with `null` for a field that can't be empty** (`name`,
  `categoryId`, `status`, `availableFrom`, `price`, `description`, `tags`)
  was a 500 (a NOT NULL violation at commit). It's now a 422 on that
  field. One `field_validator("*", mode="before")` on `WidgetUpdate`
  refuses `null` for every field not in its `NULLABLE_FIELDS`
  (`assignee_email`), replacing the three per-field validators, so a new
  field is covered without remembering to add one. `tags: null` used to
  clear the tags; send `[]` for that, as `openapi.yaml` says and the mocks
  already required.
- **An unknown `categoryId`** saved on SQLite and was a foreign-key 500 on
  Postgres. It's now a 422 on `categoryId`, on create and on PATCH. The
  test engine now turns on SQLite's foreign keys, so a missing check like
  this one fails in pytest rather than only on Postgres.
- **Paging is stable.** The list always ends its `ORDER BY` with
  `Widget.id`, so rows that tie on the sort column (or every row, with no
  sort) can't show on two pages or on none. The mocks sort ties the same
  way.
- **Search treats `%` and `_` literally** (`autoescape=True`), in
  `/widgets` and `/widget-categories`.
- **Login runs the password hash for an unknown email too**, against a
  dummy hash, so its response time doesn't say which emails have accounts.
- **Passwords are at most 1024 characters** on login and register (a
  422). Not in `openapi.yaml`: `LoginRequest` is the foundation's part of
  the contract, and `check-contract` would fail every existing app until
  it copied the new `maxLength`.

**Applying it to an app**, for an entity built from Widgets (substitute
its names):

1. `backend/app/schemas.py`: in each `<Entity>Update`, delete the
   per-field not-null validators and add
   ```python
   NULLABLE_FIELDS: ClassVar[frozenset[str]] = frozenset({...})  # the model's nullable columns

   @field_validator("*", mode="before")
   @classmethod
   def _refuse_null(cls, v: object, info: ValidationInfo) -> object:
       if v is None and info.field_name not in cls.NULLABLE_FIELDS:
           raise ValueError(f"{to_camel(info.field_name or '')} can't be null")
       return v
   ```
   Give both password fields `max_length=1024`.
2. `backend/app/routers/<entity>.py`: check every single `reference`
   field exists (a 422 on the field) on create and when a PATCH sends it,
   as `_check_categories_exist` does; end every list query with
   `.order_by(col(<Entity>.id).asc())`; add `autoescape=True` to every
   `.contains(search…)`.
3. `backend/app/routers/auth.py` and `security.py`: copy
   `DUMMY_PASSWORD_HASH` and the login change.
4. `backend/tests/conftest.py`: the `PRAGMA foreign_keys=ON` listener, and
   a `flush()` after seeding the rows other rows point at.
5. `src/mocks/`: refuse `null` on PATCH and break sort ties by id, as
   `template/src/mocks/handlers.ts` does.

## 3.27.0 — categorical colours that are easy to tell apart

The twelve `--category-*` slots keep their names and get new colours
(issue #108). No class, token or export changes, so nothing is required
beyond the upgrade. Run `npx ui-foundation sync` for the updated design
language.

The old slots were eight hues 25° apart at one lightness plus deeper
shades of four of them: about five colours a person would name
differently, with four blues and teals. The new ones are twelve named
colours from the whole hue circle, varied in lightness and chroma as well
as hue, picked from an options page of candidates. The closest pair went
from ΔE 8.8 to 17.9 (CIEDE2000), and the first six stay apart for readers
with deuteranopia or protanopia (before, slots 1 and 2 merged for them).

| Slot | Before | Now |
|---|---|---|
| 1 | blue | blue |
| 2 | purple | orange |
| 3 | olive | green |
| 4 | teal | purple |
| 5 | pink | pink |
| 6 | blue-violet | brown |
| 7 | yellow-green | teal |
| 8 | cyan-blue | red |
| 9 | deep teal | gold |
| 10 | plum | navy |
| 11 | deep olive | lime |
| 12 | deep violet | magenta |

- **Near info** is now slot 1 only (was 1, 6 and 8).
- **Red, orange, brown and green are slots now.** A category is a tinted
  glyph beside its name, not a badge; design-language.md says where to keep
  them apart from tones (not in a column that shows tone badges).
- **The distinctness test** measures CIEDE2000 instead of OKLab distance,
  holds every pair to 15, and holds the first six to 10 under simulated
  deuteranopia and protanopia.
- **Storybook** `patterns/CategoricalColour` names each slot's colour, and
  a new `SideBySide` story shows both themes at once, under normal vision
  and the two simulations.

**Upgrading:** nothing is required. An app whose people chose a colour by
what it looked like keeps their choice's slot, so it shows the new colour
in the table above. If the app labels its colours by name ("Teal" for
`category-4`), relabel them from the "Now" column. One that lists its
slots for people to pick from may want to reorder the list.

## 3.26.0 — small entities edited in their rows; tables sized to their columns

Additive: a new optional `width` prop on `DataTable`, a new `InlineCreate`
export, and editing in place inside any `DataTable`. No existing prop or
export changes, and a table that doesn't opt in looks and behaves as
before. Run `npx ui-foundation sync` for the updated cell patterns,
playbook and plan template.

- **Edit a small entity in its rows** (issue #105, option 3 of the
  options page). `DataTable` now runs the same edit-in-place store as
  `EntityView`, so a cell that renders an `<EditableValue>` edits where
  it's shown: one cell at a time, Enter or a pick saves, Esc gives up, a
  refusal (a 422's field error) stays in the cell with what was typed,
  focus returns to the cell's pencil, and leaving the page with a cell
  half typed asks first. No pencil column, no edit route.
- **`InlineCreate`**: a name box and Add for a table's toolbar. Enter
  creates the record (the rest at their defaults), the box empties and
  keeps the caret, a status line says what was added, and a blank or
  taken name says why under the box.
- **`DataTable` `width="content"`** (issue #104, option 4): a table of a
  few short columns takes the width they need, at least 36rem, with its
  toolbar and pagination, once its area is 80rem wide or more. Narrower
  (a 1280 screen, a phone) it's the full width as always. Loading, empty
  and error after a load keep the width it last had, so paging and
  filtering don't move it; the first load can.
- **Docs:** cell pattern 18 gains "In a table's rows" and
  "`width="content"`"; the plan template a `Screens: list, edited in the
  row` shape and an optional List screen `Width`; the playbook says what
  that shape builds (no view, no form). The template has no small entity,
  so the worked example is Storybook `app/DataTable` ("Edit in the rows",
  "Content width").

**Upgrading:** nothing is required. To move a small entity off its edit
page: drop its edit route and pencil, make each column's cell an
`EditableValue` over its field's control and save (stable columns,
`getRowId`), put `InlineCreate` in the toolbar in place of New, and
replace the form's specs with the cell's (cell pattern 18, "In a table's
rows").

## 3.25.0 — lists edited in place, twelve colour slots, one hover

Additive: a new `kind: 'list'` for `editInPlace`, two optional props on
`ListEditor`, four new colour slots. No existing prop or export changes.
Run `npx ui-foundation sync` for the updated cell patterns, design
language, playbook and plan template.

- **A sub-item list edits in place on the view** (issue #102):
  `editInPlace({ kind: 'list', value, schema, save, renderItem,
  renderShown, newItem, itemName, addLabel })` as a `content` section's
  `edit`. Each item reads as `renderShown` (a done box still ticks it);
  clicking it, or its pencil, opens the form's own row (`renderItem`);
  Enter or leaving saves, Esc gives up. "Add item" at the end opens a new
  row, and Enter saves it and opens the next, so a run of items goes in
  from the keyboard. Move and remove are `ListEditor`'s buttons, with
  its names, each one save; the caret follows the moved item. `save`
  takes a change, applied to the record's latest list when it's sent, so
  it builds on a tick still saving. The list's schema checks each change
  as the list it would make, and a refusal shows under the item (or
  under the list, for a move or remove) with nothing changed. Works in
  the rail and the main column. New types `EditInPlaceList`,
  `EditInPlaceListOptions`, `EditListItemProps`. Storybook
  `app/EntityView` "Lists" shows a checklist and a links list.
- **`ListEditor`** takes `add` (a node in place of its Add button) and
  `disabled` (its buttons wait); `onAdd` is optional with `add`.
- **Editing in place, small fixes found building the list:** a click on a
  label, a checkbox or a switch inside a shown value no longer opens it
  (the box does its own thing), and opening a field no longer puts the
  caret on a checkbox's hidden native input before the field's text box.
- **Twelve categorical colour slots** (issue #101): `--category-9` to
  `--category-12` (`text-category-9` …), deeper shades of four of the
  first eight's hues (teal, plum, olive, violet) in both themes, since
  the hues between the tones are spent. None is near info's blue. A unit
  test holds every pair of slots at least as far apart as the first
  eight were (`tests/category-slots.test.ts`), and Storybook
  `patterns/CategoricalColour` shows every slot on the page and on a
  card, with the glyph check measuring each against both in both themes.
  `design-language.md` says when past eight is worth it.
- **`DataTable`: a pinned last column no longer lights up on row hover**
  (issue #103). It stays pinned, opaque and striped; only the pinned
  first column marks the hovered row. A table that pins only its last
  column gets the plain row hover of an unpinned table.
- **The template:** Widget's Checklist is edited in place (its row shared
  with the form as `WidgetChecklistItemFields`), and its item text no
  longer ticks the box (it edits the item; the box is named "Done:
  <text>" as before).

**Upgrading:** nothing is required. An app whose specs assert the pinned
last column's hover style, or click a checklist item's text to tick it,
updates them. To edit a sub-record list in place, follow cell pattern 18,
"A list of sub-items". To offer the new colours, widen the colour enum
(contract and CHECK) to `category-12` and add the whole class names to
the slot → class map.

## 3.24.0 — a record's view with a right rail

Additive: one new optional prop on `EntityView` and on its sections, no
existing prop or export changes. The default one-column view is
unchanged. Run `npx ui-foundation sync` for the updated playbook and
plan template.

- **`EntityView` `layout="rail"`** (issue #99), for a record with long
  content. The page takes the content area's whole width (no
  `max-w-4xl`), sections marked `placement: 'rail'` go in a 22rem column
  on the right, and the rest fill the main column beside it from the
  top, so long Markdown starts under the header and a wide table gets
  the room. The rail stays in view while the main column scrolls, but
  only while it fits the window: a taller one scrolls with the page, so
  its end is never stuck below the fold. Two columns from a view 56rem
  (896px) wide, measured on the view itself (a container query), so an
  open sidebar counts; narrower, one column in the order header → rail →
  main. That is also the DOM order at every width, so reading and tab
  order match the screen. The rail is an `<aside>` named "<title>
  details" (`railLabel` to change it). Its fields stack label above
  value while the rail is narrow. Editing in place, the leave prompt and
  the loading skeleton (a main block and a rail block) follow the
  layout. New types `EntityViewLayout` and `EntityViewPlacement`.
- **Storybook `app/EntityView`** renders both layouts, with axe and the
  token check in both themes, and `e2e/entity-view.spec.ts` pins the
  rail at 1280, 2289 and 393px: beside the main column, a wide Markdown
  table unsqueezed at 2289px, stickiness only while it fits, tab order,
  the landmark and editing in place.
- **The template's Widget view uses the rail** (Details in it; Description
  and Checklist in the main column), so the playbook's reference shows
  it and the template's a11y suite checks it in both themes.
- **The plan template** has an optional `Layout: rail` line and a
  Placement column for the sections; the playbook says to drop `layout`
  and `placement` from the copied view when the plan has no `Layout`.

To adopt it in an app: pass `layout="rail"` to the view's `EntityView`,
mark the short sections `placement: 'rail'` (summary, fields, links),
and update any spec that relied on section order on a wide screen: the
rail's sections now come first in the DOM.

## 3.23.0 — a count that links to the related records

Additive: one new component, no existing prop or export changes. Run
`npx ui-foundation sync` for the updated cell patterns, design language
and plan template.

- **New component `CountLink`, cell pattern 20: a count linking to the
  related records** (issue #97). A parent's table showing how many
  records of another entity point at each row (open Tasks per Project),
  each count a link to that list filtered to the row (`count`, `to`,
  `label`; `to` is `/tasks?project=<id>`, the query string
  `useTableUrlState` reads). The component
  settles what one app had to decide alone: the link underlined at rest
  in `text-foreground`, a plain `0` that isn't a link, and an accessible
  name that's the count, then `label` (`3 open tasks in Kitchen
  remodel`). The pattern adds what stays the app's: the count applying
  the same default filters as the list it opens (said in the field's
  `description` in `openapi.yaml`), a server-side numeric sort with a
  stable tiebreak, and an index on the foreign key it counts. Storybook
  renders it (`app/CountLink`), with axe in both themes and its names,
  keyboard order and navigation pinned.
- **Design language: a link in a table cell is never `text-link`.**
  `--link` is for written text; a cell's link is foreground and
  underlined (patterns 16 and 20).
- **The plan template**: a `computed` count says whether its column links
  to the records it counts, and which of them it counts.

An app that already built this cell: replace its own link with
`CountLink`, passing what its `aria-label` said after the count as
`label`, and delete its link class.

## 3.22.0 — tables with many filters, and three table fixes

One new composite and three fixes, from the reporting app's tables.
Nothing changes until an app adopts `SecondaryFilters`; the fixes apply
on upgrade. Run `npx ui-foundation sync` for the updated playbook.

- **`SecondaryFilters`: less-used filters behind a "Filters" button**
  (issue #93). A table with many filters wrapped its toolbar to several
  rows and started a third of the way down a laptop screen (past a whole
  phone screen). Keep the most-used filters in the toolbar and put the
  rest inside `<SecondaryFilters active={…} onClear={…}>`: a button with
  the count of those that are on, opening them in a popover (a bottom
  sheet on a phone), and a chip beside it for each one that's on, with a
  remove button, plus "Clear filters". It holds no state: `active`
  (`ActiveFilter[]`: `{ id, label, onRemove }`) comes from the URL like
  every filter, so the count and chips follow reloads, saved views and
  shared links.
- **`useTableUrlState`'s `setFilters` takes multi-value filters too** (a
  list, `[]` clears), so "clear filters" is one URL update. Additive.
- **Fixed: on a phone, a pinned first column covered every other
  column** (#91). It sized to its longest value, wider than the screen,
  and the rest scrolled underneath it. Below `md` its content is now
  capped at 45% of the table's width and wraps. Wide screens are
  unchanged.
- **Fixed: the zebra stripe stopped at pinned columns** (#92). Even rows'
  pinned cells now paint the stripe pre-mixed onto the page (new token
  `--table-stripe`), still opaque so scrolled columns can't show through.
- **Fixed: `MultiChoice` and `MultiReference` stood twice as tall as
  their neighbours** when their chips fit on one line with little room
  to spare (#94): the empty text box wrapped onto a line of its own. With
  chips in, it now takes only what's left of their line until it has
  focus.

### How an app adopts `SecondaryFilters`

1. In `<entity>-table.tsx`, wrap the less-used filters (each still with
   its own label) in `<SecondaryFilters>`, placed in the toolbar's filter
   row after the ones that stay.
2. Build `active` from the same filter values the query uses: one
   `ActiveFilter` per filter that's on, its `label` what the chip says
   ("Out of stock", "Progress: In progress") and `onRemove` clearing it.
3. `onClear`: one `setFilters({ … })` setting each of them to `''` (or
   `[]` for a multi-value one).

The template's `widgets-table.tsx` is the worked example.

## 3.21.0 — rich text: headings, callouts, tables, Notion's keys

Additive: no prop or export changes, nothing for an app to do but bump
the version and run `npx ui-foundation sync` (the playbook's rich-text
lines are updated). Everything below is in `RichTextEditor` and
`<Markdown>` alike. From a review of the editor in use.

- **Headings a reader can tell apart.** `#`, `##` and `###` are 26, 20
  and 17px over the 14px body (new type roles `type-heading-1` to `-3`);
  Heading 1 has a rule under it. Until now `#` and `##` looked the same.
  The toolbar's buttons are now **Heading 1, Heading 2, Heading 3** (were
  Heading and Subheading): an app test that finds them by name needs the
  new names.
- **Callouts**, Notion's coloured boxes, as GitHub's alert syntax:
  `> [!NOTE]` (or `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`). Plain
  Markdown, so a note stays readable anywhere; a quote without the marker
  is still a quote. In the editor: the toolbar's Callout, "/callout" (and
  "/warn", "/tip", …), and the callout's icon is a menu of kinds with
  Remove callout.
- **Links are blue** as well as underlined (new token `--link`).
- **The divider (`---`) is a 2px line** in a stronger grey (new token
  `--rule`), with room around it. "/divider" and the toolbar's Divider put
  one in.
- **Tables:** a header row on the muted fill, a line between every cell,
  wrapping cells, rounded and scrolling sideways when wide. In the editor:
  "/table" and the toolbar's Table menu insert one; Tab in the last cell
  adds a row; Enter goes down a column (it used to leave the table from
  any row); bars under and beside a table add a row or a column; the
  Table menu inserts rows above or below and columns left or right,
  aligns a column (written as `:---:`), and deletes a row, a column or the
  table. Ctrl/Cmd+Enter in a table now saves the field like everywhere
  else.
- **Notion's shortcuts:** Ctrl+Shift+1/2/3 headings, +4 task list,
  +5 bulleted list, +6 numbered list, +8 code block, +0 back to text
  (Cmd+Option and the digit on a Mac); Ctrl/Cmd+Shift+S strikethrough.
  Milkdown's own keys still work. Each button's tooltip and
  `aria-keyshortcuts` name the new keys.
- **Fixed:** in `<Markdown>`, a bullet list followed by task items (one
  Markdown list) lost its bullets and put each task's box on a line of
  its own.
- **New primitive: `@tristan2828/ui-foundation/ui/dropdown-menu`**
  (shadcn's, on Base UI), behind the Table and callout menus, axe-checked
  open in both themes. An app that ran `shadcn add dropdown-menu` itself:
  lint now flags its copy (the package ships one), so import the package's
  and delete its own.

## 3.20.1 — `create-app.sh` installs the tag's own version

Script and CI only; no package code changed. Apps already made need
nothing.

- **`create-app.sh <name> <tag>` now installs the package at exactly
  that tag's version** (still saved as `^X.Y.Z`, so patches arrive with
  `npm update`). It used to install the caret range as-is, which npm
  resolves to the newest release: an app made from any tag but the
  latest got a newer package than its template, and `sync --check`
  failed (`differs: AGENTS.md`). Only the latest tag worked.
- **release-smoke waits for the release's tarball**, not just its
  listing on npm. 3.17.0, 3.18.0 and 3.20.0 were marked "Don't upgrade
  apps onto it" because the smoke's `npm install` got a 404 on the
  tarball moments after publishing; their code wasn't at fault (3.20.0's
  re-run passed). Re-run on 3.17.0 and 3.18.0, they then hit the
  `create-app.sh` bug above, fixed here.

## 3.20.0 — `MultiReference` waits for its search

A fix that needs one prop from the app. Run `npx ui-foundation sync` for
the updated playbook.

- **Enter in a `MultiReference` no longer acts on the last search's
  results.** Until the app's search for what was typed answers, the list
  still shows the previous results, the first one highlighted. Enter
  picked that one, and if it was already picked (the list opens on every
  record, picked ones included), **Enter removed it**: type fast, press
  Enter, and a saved pick could be gone. Queued in DEFERRED as "Enter
  picks nothing"; reproducing it showed the removal.
- **New optional prop `searching`**: true while the options don't answer
  what's typed yet. Enter does nothing meanwhile (a click still picks,
  and the arrow keys still move), the list is `aria-busy`, and once the
  results arrive their first is highlighted and Enter picks it.

### How an app adopts it

1. **Pass `searching` to every `MultiReference`**, from its search query:
   `searching={optionsQuery.isPlaceholderData}` (with the playbook's
   `placeholderData: (previous) => previous`). Without it the old
   behaviour stays, the removal included. The template does it on the
   Extra Categories field and its table filter.
## 3.19.0 — a banner for data that isn't production's

Additive: nothing changes until an app renders the banner. Apps already
made don't have the backend half (`template/backend/` is copy-in); the
steps below add it.

- **`DataEnvironmentBanner`**, above the router like `MockModeBanner`, on
  every route including `/login`: "**Dev data:** changes here don't reach
  production", whenever the backend says its data isn't production's.
  Locally, an app on a `dev` branch of its hosted database looks exactly
  like the deployed one; this says which one you're in.
  - The label is the backend's: `DATA_LABEL` in `backend/.env`, served
    unauthenticated at `GET /api/environment` as `{ "dataLabel": "dev" }`
    (`null` when unset). `dev` shows "Dev data", `local` "Local data".
  - Nothing for `null`, nothing while it loads, nothing if the request
    fails or the backend doesn't serve the path. In mock mode the mock
    handler answers `null`, so only the mock banner shows.
  - One request per page load, never refetched, kept across log in and
    out. Nothing on screen hides it.
  - The info fill, apart from the mock banner's warning fill. axe-clean in
    both themes, on its own (Storybook) and on the template's screens with
    both banners showing.
- **Contract:** `/environment` and its `DataEnvironment` schema are in
  `openapi/foundation.yaml`, marked `x-optional`: `check-contract` passes
  an app without them, and checks the shape of an app with them.
- **`environmentHandlers`** (`/mocks`): the mock, answering `null`.
- **`defineDataEnvironmentBannerSuite({ routes })`** (`/testing`): absent
  in mock mode; a label forced through MSW shows on every route, apart
  from the mock banner, axe-clean in light and dark. Under
  `VITE_API=real` it expects `process.env.DATA_LABEL` (the banner, or
  none when unset).
- **The template's backend:** `DATA_LABEL` in `app/config.py` and
  `.env.example` (`local`, for the docker-compose database), the
  `/environment` router, and `APP_ENV=production` refusing to start with a
  label set. `check-backend-postgres.sh` runs with `DATA_LABEL=local` and
  checks the banner against the real backend.

### How an app adopts it

1. **Contract.** Copy `/environment` and `components.schemas.DataEnvironment`
   from the template's `openapi.yaml` into the app's, then `npm run gen:api`.
2. **Backend.** Copy from the template's `backend/`: the `DATA_LABEL`
   lines of `app/config.py`, `DataEnvironmentOut` in `app/schemas.py`,
   `app/routers/environment.py` (and its `include_router` in
   `app/main.py`), and `tests/test_environment.py`. Optionally the
   `data_label` check in `app/deploy_checks.py` with its test, passing
   `data_label=DATA_LABEL` from `main.py`'s lifespan.
3. **Mocks.** Spread `environmentHandlers` from
   `@tristan2828/ui-foundation/mocks` into `src/mocks/handlers.ts`, beside
   `authHandlers`.
4. **Render it.** In `src/main.tsx`, `<DataEnvironmentBanner />` as the
   first child of `<FoundationProviders>`, before `<App />`.
5. **Spec.** `e2e/data-environment-banner.spec.ts` from the template: the
   suite with the same routes as the mock-mode banner's.
6. **Set it where the data is disposable.** `DATA_LABEL=dev` in the local
   `backend/.env` when it points at a dev branch (`DATA_LABEL=local` for
   the docker-compose database). Leave it unset in production.

## 3.18.1 — the template's dev and test ports

Template and docs only; no package code changed. Apps already made keep
their ports (their `vite.config.ts` is their own); nothing to do on the
bump.

- **New apps serve on :5180 (`npm run dev`) and test on :4180**, not
  Vite's defaults (5173, 4173), with `strictPort`: another Vite app on
  the same machine is likely on the defaults, and Playwright reuses
  whatever answers on the test port, so `verify` could test the wrong
  app. A busy port is now an error, not a silent move to the next one.
  For one run elsewhere: `npm run dev -- --port 5181`.
  - **To do the same in an existing app** (optional): copy the
    `DEV_PORT`/`PREVIEW_PORT` lines and the `port`/`strictPort` settings
    from the template's `vite.config.ts`, and the port in
    `playwright.config.ts` (`baseURL`, `webServer`).
- **The template's VS Code "Storybook" task is gone.** It ran a
  `storybook` script the template hasn't had since Storybook moved into
  the package (3.0). Delete it from an app's `.vscode/tasks.json` too.
- **This repo: `npm run storybook`** at the root starts the package's
  Storybook on :6006.

## 3.18.0 — the slash menu

Additive, but visible: **every `RichTextEditor` with toolbars gains the
slash menu on the bump.** `toolbar={false}` leaves it out with them. Run
`npx ui-foundation sync` for the updated cell patterns.

- **"/" at a line's start lists the blocks the line can become**:
  Heading, Subheading, Bulleted list, Numbered list, Task list, Quote,
  Code block (the toolbar's block formats, with their icons).
  - Typing filters by name or keyword (`/num`, `/h2`, `/todo`); with no
    match the list hides and the text is just text. Enter or Tab picks:
    the "/…" goes and the line becomes the block, in one undo step.
  - Only a "/" *typed* at the start of a top-level paragraph opens it:
    not mid-line, not in a list, quote or code block, and never a "/"
    already in the text (a path like `/usr/bin`).
  - **Keyboard and screen readers:** ARIA's combobox pattern with the
    text as the input. Focus never leaves the text; while the list is
    open the text names it (`aria-controls`, `aria-autocomplete="list"`)
    and the highlighted item (`aria-activedescendant`). The arrow keys
    move the highlight, round the ends.
  - **Mouse:** a click picks; it never takes focus from the text.
  - **Editing in place:** Enter in the list picks rather than saving; Esc
    closes the list and keeps what was typed, and the next Esc gives up
    the edit. Ctrl/Cmd+Enter still saves.
  - axe-clean in both themes, and its icons clear 3:1 (the glyph check).

### How an app adopts it

1. **Nothing to add.** Where `toolbar={false}` was passed, there's no
   slash menu.
2. **Specs** that type a line starting with "/" and then press Enter (a
   path, say) get a block instead of a new line when what follows the
   "/" matches a block's name (`/quote`); press Esc first.

## 3.17.0 — a floating toolbar over selected words

Additive, but visible: **every `RichTextEditor` with a toolbar gains the
floating one on the bump.** `toolbar={false}` leaves out both. Run
`npx ui-foundation sync` for the updated cell patterns.

- **A floating toolbar over selected words**: Bold, Italic,
  Strikethrough, Code · Link, the same buttons as the fixed toolbar
  (pressed while on, each naming its shortcut). The fixed toolbar stays.
  - Shows once words are selected and the mouse is up (not while a drag
    is still choosing them). Not in a code block, read-only, or while the
    link box is open.
  - Above the words, or below them when there's no room inside the text
    (the first line), so it never covers the fixed toolbar. It sits
    inside the field, not in a portal, and scrolls with the text.
  - **Keyboard:** Alt+F10 in the text reaches it (the fixed toolbar when
    it isn't showing; the editor names the key in `aria-keyshortcuts`).
    The arrow keys, Home and End move along it; Enter formats and gives
    focus back. Esc or Tab goes back to the text with the words still
    selected (a button's open tooltip takes the first Esc).
  - **Mouse:** a press never takes focus from the text.
  - **Editing in place:** it's part of the field, so moving to it doesn't
    save. **Esc with words selected now hides the floating toolbar
    first; the next Esc gives up the edit**, as an open list does.
  - axe-clean in both themes, and its icons clear 3:1 on the popover
    surface (the glyph check).

### How an app adopts it

1. **Nothing to add.** Where `toolbar={false}` was passed, neither
   toolbar shows.
2. **Specs** that select words and then press Esc to give up an edit in
   place need a second Esc. Specs that select words and then click just
   below or above them may now hit the floating toolbar. Find its
   buttons by name
   (`getByRole('toolbar', { name: 'Format selection' }).getByRole('button', { name: 'Bold', exact: true })`).

## 3.16.2 — two rich-text fixes

Fixes only. **Apps need nothing beyond the bump** (no `sync`, no code).

- **Documents the editor tidies on load save again.** A table with a row
  shorter than its header, or marks nested another way (bold inside a
  link: `[**a**](u)`), made *every* edit to that document refuse to save
  ("This text can't be saved without changing parts you didn't edit").
  The editor shows such a block its own way (padded cells,
  `**[a](u)**`), and the save didn't recognise it as the same block. Now
  it does: an edit elsewhere keeps the block exactly as written. A block
  the editor shows some other way it isn't recognised in is written as
  the editor shows it, rather than refusing, as long as nothing in it is
  lost. If something would be (the editor doesn't show images), the save
  still refuses, so an image is never deleted.
- **The toolbar's `aria-controls` no longer names a missing element.**
  It pointed at the editable element from its first paint, a moment
  before the editor made that element, which axe flags as a critical
  `aria-valid-attr-value` (intermittently, on timing). It's set once the
  editor exists.
- **The editable text has ProseMirror's required `white-space: pre-wrap`**,
  so a space typed at the end of a line is a space, not `&nbsp;`, and the
  console warning is gone.

## 3.16.1 — labelled single choices in the template

Template and docs only; no package code changed. Run
`npx ui-foundation sync` after the bump for the updated playbook and plan
template.

- **The template's Status shows labels** (Draft, Active, Archived), not
  wire values, on the form's select (options and trigger), the toolbar
  filter, the column's badge and the view's. One `WIDGET_STATUS_LABELS`
  record feeds them all, the way `WIDGET_TAG_LABELS` does for Tags. **If
  your app copied Status** for values that aren't fit to show
  (`quick_win`), do the same. A `<SelectValue>` needs a children function
  for the trigger, or it shows the raw value.
- **Plans give a label per single-choice option** whose wire value isn't
  fit to show, as for a multi choice.

## 3.16.0 — the rich-text editor's toolbar

Additive, but visible: **every `RichTextEditor` gains a formatting
toolbar on the bump.** Pass `toolbar={false}` to keep one without it.
Run `npx ui-foundation sync` for the updated cell patterns.

- **A fixed toolbar above the text**, in five groups: Bold, Italic,
  Strikethrough, Code · Heading, Subheading · Bulleted list, Numbered
  list, Task list · Quote, Code block · Link (the 3.15 link box).
  - Each button is pressed while its format is on where the caret is,
    and a press turns it off again. Lists switch type in place
    (bulleted ↔ numbered ↔ tasks).
  - Each names its shortcut in a tooltip (⌘B on Apple, Ctrl+B elsewhere)
    and in `aria-keyshortcuts`.
  - **Keyboard:** one tab stop (Shift+Tab from the text), the arrow keys,
    Home and End along the row; Enter or Space formats and gives focus
    back to the text.
  - **Mouse:** a press never takes focus from the text, so the selection
    stays and a phone's keyboard doesn't close.
  - **Read-only** (while a save is in flight), every button is disabled.
  - **Editing in place:** the toolbar is part of the field, so moving to
    it doesn't save; Ctrl/Cmd+Enter and Esc work from it as from the text.
  - axe-clean and token-only in both themes; its icons clear 3:1 (the
    glyph check).
- **The editor always has an id** (the app's, or its own), so the toolbar
  can name what it controls (`aria-controls`).
- **Read-only text is muted; the toolbar isn't** (its disabled buttons
  say so). The field's border and ring still animate; its text colour no
  longer does.
- **The template's Widget description** has the toolbar, on the form and
  in place. A new spec covers formatting in place without saving early.
- Queued in `docs/DEFERRED.md`: a floating toolbar and a slash menu (the
  developer wants both after this one), images, and one finding: inside a
  list item, Tab and Shift+Tab indent and outdent the item (Milkdown's
  list keys) rather than leave the text.

### How an app adopts it

1. **Nothing to add:** the toolbar appears on every editor. Where a value
   is short enough that it's noise, pass `toolbar={false}`.
2. **Specs** that Tab through a form now meet one more stop before the
   editor (the toolbar), and specs that count a screen's buttons count
   twelve more per open editor. Find toolbar buttons by name
   (`getByRole('toolbar', { name: 'Formatting' }).getByRole('button', { name: 'Bold', exact: true })`).
3. **Delete any toolbar** the app built over the editor.

## 3.15.0 — the rich-text editor: links, Markdown paste, keyboard tasks, placeholder, count

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook and cell patterns. An app's editors gain the new keys and paste
on the bump; the placeholder and the count appear once it passes them.

- **Links: Ctrl/Cmd+K.** On selected words it opens a small box at the
  caret for the address; Enter applies. On an existing link it edits it,
  with Remove link. With nothing selected the address goes in as its
  own text. Web and email addresses only (`example.com` becomes
  `https://example.com`, `name@example.com` a `mailto:`; a path or
  `#heading` is kept); `javascript:`, `data:` and any other scheme are
  refused with a message. Until now the editor had no way to add a link
  short of pasting one from a web page.
- **Markdown pasted as plain text arrives formatted** (`## Notes`,
  `**bold**`, lists, tables), and raw HTML in it still arrives as text.
  Plain text with no Markdown in it goes in exactly as typed (a paste's
  leading space used to be dropped). A paste from a web page is
  unchanged. A copy out of the editor is Markdown.
- **Ctrl/Cmd+Shift+Enter ticks the task item the caret is in** (its
  checkbox was mouse-only). Ctrl/Cmd+Enter stays the save.
- **`RichTextEditor` takes `placeholder`** (shown while the document is
  empty, `aria-placeholder` for screen readers) **and `maxLength`**: from
  80% of it, "1,650 of 2,000 characters" shows under the editor and
  describes it, turning to "12 characters over the limit of 2,000" in the
  destructive text tone. Typing isn't stopped; the schema still refuses
  the save.
- **`PopoverContent` takes `anchor`**, Base UI's: a popover with no
  trigger of its own, placed at an element or a point.
- **Checked, no change: Ctrl/Cmd+Enter inside a table.** The table also
  binds it ("leave the table"); a new spec confirms it saves the field
  once, adding nothing.
- **The template's Widget description** has the placeholder ("Describe
  the widget") and the count, against `DESCRIPTION_MAX_LENGTH`, one
  constant the schema and the editor both read.
- Queued in `docs/DEFERRED.md`: the fixed toolbar (next, 3.16), a
  floating toolbar and a slash menu after it, and images.

### How an app adopts it

1. **Links, paste, the task key:** nothing beyond the bump. Specs that
   paste plain text into an editor now get formatted Markdown.
2. **Placeholder and count:** pass `placeholder` and `maxLength` to each
   `RichTextEditor`, the limit from one constant the zod schema also uses
   (Widget's `DESCRIPTION_MAX_LENGTH` in `widget-schema.ts`). Delete any
   counter the app built beside the editor.

## 3.14.0 — stage circles, pressed icons, icon groups, and a rich-text fix

Additive. Run `npx ui-foundation sync` after the bump for the updated
cell patterns, design language and playbook. Nothing in an app looks
different until it adopts a pattern; the fix applies on the bump.

Raised by a real app that built five of these for itself; each is now
generic, here for every app, with its accessibility and contrast checked
in both themes.

- **Fixed: the rich-text editor added a trailing newline.** Editing the
  *last* block of a Markdown value saved it with a `\n` on the end
  (`"First line."` edited to `"First line. More."` saved as
  `"First line. More.\n"`). A save now ends the way the original ended,
  whichever block was edited, so it changes only what was typed
  (`mergeMarkdown` in `src/lib/markdown-merge.ts`).
- **The template's Markdown long text is checked, not trimmed.** Widget's
  `description` schema used `.trim()`, which rewrote what nobody touched
  (a leading indent that makes a code block, the text's own ending), and
  had been hiding the bug above on Widget. It's now
  `.refine((value) => value.trim() !== '', ...)`, and the playbook says to
  write a Markdown long text that way.
- **New component: `StageCircle`** (new cell pattern 19). An ordered
  status as a small circle beside the word that fills as the record moves
  on: `stage={0}` dashed, `1`–`3` a quarter to three quarters filled,
  `'complete'` solid with a tick, `'exit'` struck through. `tone` is
  `muted` (the default), `info`, `success`, `warning` or `destructive`,
  always the `*-text` shade. Pattern 19 says when to use it (an ordered
  lifecycle toward *done*) and when pattern 5's tone badge is still right
  (no order, or an end that isn't *done*: Widget's Status keeps its badge,
  and the pattern says why).
- **New primitive: `@tristan2828/ui-foundation/ui/toggle`** (shadcn's, on
  Base UI), with `icon-xs` (24px) and `icon-sm` sizes added, matching
  `Button`'s.
- **Cell pattern 15 gains a variant: a pressed icon inside another
  value's cell** (a "focus" flag that exists only while the status is
  "doing"). An `aria-pressed` `Toggle`, named for its row, faint when off
  and filled in `destructive-text` when on (the pattern says why that tone
  means "flagged", not "error"), saved through `useRecordUpdate` with the
  "Saving" slot beside it, rendered only while the owning value allows it.
  Also a quick action on the view (pattern 17's table).
- **Cell pattern 10 gains a second example: a dependency list.** A
  computed summary in the cell ("Ready", "2 holds"), every related record
  in the popover grouped by kind, held in `foreground` with its reason and
  clear in `muted`, each kind with its glyph; a row that links nothing
  renders plain text, not a button; the popup needs an `aria-label`
  (axe fails an unnamed dialog).
- **Cell pattern 4 gains a multi-value variant: several values as icons,
  every name in one tooltip** on a focusable `role="img"` group, "…" for
  a value still loading, each icon beside its name where there's room.
  Plus a testing note: read the open tooltip with
  `[data-slot=tooltip-content][data-open]`, since a closing one stays in
  the DOM for a moment. And pattern 4's trigger now gets a focus ring.
- **A glyph contrast check.** axe measures text only, so the package's
  Storybook now measures every icon in its design-language stories
  against what's behind it, failing below WCAG's 3:1 non-text minimum in
  either theme. It covers the stage circle in every tone, the pressed
  icon's faint off state (`text-muted-foreground/80` is the faintest that
  passes, 3.2:1 in light mode; `/70` fails at 2.7:1) and all eight
  category slots, which no gate measured before. `design-language.md`
  has a new "Glyphs and icons: 3:1" section.
- **Not built: an "icon from a fixed set" field type.** It's structure,
  and one app needs it so far; it's in `docs/DEFERRED.md` with its
  trigger (a second app plans an icon field).

### How an app adopts each

1. **The newline fix:** nothing beyond the bump. If the app trimmed a
   Markdown long text's value to work around it, or trims one in its form
   schema, replace the `.trim().min(1, ...)` with
   `.refine((value) => value.trim() !== '', ...)` (Widget's `description`
   in `widget-schema.ts`).
2. **The stage circle:** import `StageCircle` from the package, map the
   status in `<entity>-format.ts` as
   `Record<Status, { stage: StageCircleStage; tone?: StageCircleTone }>`,
   and render `<StageCircle {...STATUS_STAGE[status]} />` beside the word
   (pattern 19). Delete the app's own SVG stage-circle component and its
   path data.
3. **The pressed icon in a cell:** replace the app's own pressed icon
   button with the package's `Toggle` at `size="icon-xs"`, copying
   pattern 15's variant (its class string and the
   `group-aria-pressed/toggle:fill-current` icon). Keep its save
   (`useRecordUpdate`) and "Saving" slot. If its off state was fainter
   than `text-muted-foreground/80`, it was below 3:1: take the pattern's.
   An app that installed shadcn's `toggle` into `src/components/ui/` gets
   a lint error after the bump: delete that copy and import
   `@tristan2828/ui-foundation/ui/toggle`.
4. **The dependency list:** nothing to replace; pattern 10's second
   example is the reference for an app's own. Name its popover
   (`aria-label` on `PopoverContent`) if it doesn't yet.
5. **Icons with one tooltip:** check an app's own icon group against
   pattern 4's variant (one tooltip, a `role="img"` trigger with a focus
   ring, "…" while loading), and change any spec reading
   `[data-slot=tooltip-content]` to add `[data-open]`. The group stays the
   app's own component: its icon and colour maps are its data.
6. **The icon field type:** nothing yet. An app that built one keeps it;
   it's the reference when a second app needs one.

## 3.13.0 — editing in place on the view

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook, plan template and cell patterns. A view whose plan names no
fields to edit in place is unchanged: every value stays read-only, and
quick actions work as in 3.12.

The rule behind every part of it: nothing typed is ever lost.

- **A value on the view can turn into its form control and save when you
  leave it** (new cell pattern 18, "Editable value"). `EntityView` takes
  `edit` on a field or a `content` section and `titleEdit` for the title;
  a header badge wraps itself in the new `<EditableValue>`. Make each with
  `editInPlace({ kind, value, control, schema, save })`:
  - **Start:** click the value (a link inside it still navigates), or
    tab to its pencil ("Edit <label>") and press Enter. Hover and focus
    show it's editable.
  - **Save:** leave it (click or tab elsewhere), Enter (one line),
    Ctrl/Cmd+Enter (long text, or any kind), or pick a choice. Esc puts
    the saved value back. Unchanged closes with no request; a value the
    form's schema refuses never leaves the browser.
  - **Saving:** the control stays, read-only, with "Saving…" under it,
    until the server agrees. Not optimistic: the view shows the record
    the server returned, side effects included.
  - **Refused** (a 422, any other `AppError`, no answer): it stays open
    with exactly what was typed and the reason under it, a 422's field
    error word for word. No toast, nothing reverts; leaving again
    retries, Esc gives up.
  - **One field at a time:** opening another saves the open one first;
    if that fails, the open one stays and the other doesn't open.
  - **Leaving the page** with unsaved text asks "Discard your changes?"
    (React Router's `useBlocker`: the app needs a data router, as the
    template has); closing the tab asks through `beforeunload`.
- **New component: `RichTextEditor`.** Long text written as Markdown,
  edited as formatted text (Notion-style) and saved as Markdown: an
  untouched document comes back byte for byte, and an edited one keeps
  every block the person didn't change exactly as written. Raw HTML
  shows as text and nothing pasted adds markup. It loads on first use
  (~106 KB gzipped, its own chunk). New package dependencies:
  `@milkdown/kit`, and `unified`/`remark-parse`, already installed
  through `react-markdown`. The case for the editor is in
  `docs/ARCHITECTURE.md` "The rich-text editor".
- **`useRecordUpdate` takes `optimistic` and `toastOnError`** (both
  default `true`). Editing in place uses `false` for both: the value
  shows once saved, and a refusal comes back through `mutateAsync`.
- **`MultiReference` takes `readOnly` and `aria-describedby`.**
- **`expectNoAxeViolations` takes `{ disableRules, exclude }`**, and
  `/testing` exports `POPUP_FOCUS_GUARDS`, for checking a page with a
  list open (`e2e/a11y.spec.ts` shows when each applies).
- **Fixed: form errors in dark mode were below AA contrast.** `FieldError`
  and an invalid `Field`'s label painted the destructive fill colour
  (4.15:1 on the dark page); they now use `--destructive-text`, the
  tone's text shade, like every other tone used as text. No app change.
- **Quick actions are for one click now.** A status picked from a list
  edits in place (pattern 18) instead of being a quick action (pattern
  17 no longer lists it). A 3.12 status quick action keeps working; move
  it when convenient.
- **The template's Widget view edits Name, Status, Price, Description
  (rich text) and Extra Categories in place**, with each control in
  `widget-fields.tsx`, shared with the form (whose Description is now
  the rich-text editor too). `useEditWidgetField` is the save;
  `e2e/widget-edit-in-place.spec.ts` covers each kind, a 422, a 500, no
  answer, one-at-a-time and the leave prompt; `e2e/a11y.spec.ts` checks
  a field open, saving, refused, the editor, an open list and the leave
  prompt in both themes.

### How an app edits fields in place

1. **Plan it.** In `docs/entities/<entity>.md`'s "View screen", add
   `- Edit in place: title, status, notes` naming the fields, with any
   rule the server enforces on one and any side effect.
2. **Share each field's control** between the form and the view, in
   `src/routes/<entity>/<entity>-fields.tsx` (copy the matching one from
   Widget's `widget-fields.tsx`; a Markdown long text uses
   `RichTextEditor`), and switch the form to it through a `Controller`.
3. **Add the save**: copy `useEditWidgetField` into `use-<entity>.ts`
   (`useRecordUpdate` with `optimistic: false, toastOnError: false`).
4. **Mark the fields** on the view, copying `widgetEdits` in
   `widget-view.tsx`: `editInPlace({ kind, value, control, schema:
   <entity>FormSchema.shape.<field>, save: (v) => edit.mutateAsync({ <field>: v }) })`
   on the field (`edit`), the section (`edit`), the title (`titleEdit`)
   or a badge (`<EditableValue>`).
5. **Test it** like `e2e/widget-edit-in-place.spec.ts`, and add the
   in-place block of `e2e/a11y.spec.ts`. Specs that find the view's Edit
   button by name need `exact: true` now: `getByRole('button', { name:
   'Edit', exact: true })`, since each editable value has an "Edit
   <label>" button.

## 3.12.0 — quick actions on the view

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook, plan template and cell patterns. A view whose plan lists no
quick actions is unchanged: every value stays read-only, as in 3.10.

- **New hook: `useRecordUpdate`,** one record's fields saved on their own,
  without the form. A PATCH that shows at once everywhere the record is
  cached (its detail query, which the view shows, and every list page
  holding it), then takes the record the server returns, so a server-side
  effect (a computed field, a flag the change cleared) shows at once. A
  refusal rolls back and toasts "Couldn't update <name>: <reason>", the
  reason being the server's (the 422's message on the field sent, else
  `AppError.message`). Saves of one record run one at a time, and each
  request is built from the server's latest record when it's sent, so
  a change can be a function of the record (`(task) => ({ checklist:
  ... })`) and two quick ticks of a whole-list field both land. The lists
  refetch once the last save settles. It's the save editing in place
  will build on.
- **New cell pattern 17, "Quick action on the view":** read-only is the
  default, and only the fields the plan names become controls: a
  `single choice` as a `Select` showing its tone badge, a `yes/no` as a
  `Switch` with its words, a sub-record list's yes/no as a checkbox per
  item in a named group (`Done: <item text>`). Each control shows its own
  "Saving" spinner and disables nothing. `EntityView` needs no new prop:
  controls go in `badges`, a field's `value` or a section's `content`.
- **The plan template's "View screen" takes a `Quick actions:` line**,
  and the playbook copies the quick-action controls only when a plan has
  one.
- **`toAppError` keeps a 422 whose `detail` is a sentence** (FastAPI's
  `HTTPException(422, "...")`, the natural way to refuse a rule like a
  cap) as the error's message. It used to throw a `TypeError` reading it.
- **The template's Widget view has quick actions:** Status picked in the
  header, In Stock flipped in the header (no longer a Details row), and
  Checklist items ticked in place, whose done-count and the
  server-computed Progress badge follow
  (`src/routes/widgets/widget-quick-actions.tsx`). The table's In Stock
  switch uses the same save (`useSaveWidgetField`, replacing
  `useToggleWidgetInStockMutation`): it now updates the widget's view too,
  shows "Saving" instead of disabling itself, and its refusal toast gives
  the field's 422 message.

### How an app adds quick actions to a view

1. **Plan them.** In `docs/entities/<entity>.md`'s "View screen", add
   `- Quick actions: status, flagged, checklist` naming the fields, plus
   any rule the server enforces on one and any side effect it has.
2. **Wrap the hook** in `src/routes/<entity>/use-<entity>.ts`, copying
   Widget's `useSaveWidgetField`:
   `useRecordUpdate<Entity, EntityUpdate>({ id, detailKey, listsKey, update, name })`
   with the entity's detail key, its list key prefix, the gateway's PATCH
   and the record's name for the toast.
3. **Build one component per control** in
   `src/routes/<entity>/<entity>-quick-actions.tsx`, copying the matching
   one from Widget's (`WidgetStatusSelect`, `WidgetInStockSwitch`,
   `ChecklistItems`), and put it where the value shows on the view.
4. **Test each one** like `quick action: …` in
   `e2e/widget-view.spec.ts`: it saves, a refused save goes back with the
   server's reason, "Saving" shows while nothing is disabled, and two
   quick changes to a list both land.

An app with a hand-written row toggle (pattern 15 before 3.12) can move
it onto the same hook, so its record's view stays current too; nothing
breaks if it doesn't.

## 3.11.0 — columns per saved view

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook and plan template. A table with no saved views, or whose views
name no columns, is unchanged.

- **A saved view can name the columns it shows.** `TableView` takes
  `columns` (column ids). A view of one kind of record can then show the
  field only that kind uses, in place of a column it never fills.
- **`useTableUrlState` reports the active view.** Its optional third
  argument is the table's views by id (`{ all: {...}, bugs: {...} }`), and
  it returns `activeView`: the id of the view whose filters the URL has
  exactly (multi filters in any order), or `null`. Sort and page don't
  count. Adding or changing any filter leaves the view, so its columns go
  with it: they were chosen for that view's records only. Nothing new
  goes in the URL; a refresh or a shared link brings the view back from
  its filters.
- **`DataTable` takes `visibleColumns`** (optional): the ids of the
  columns to show, in their `columns` order. Undefined shows every column.
  Pinning, the loading skeleton and the header follow the visible ones.
- **The template's Widgets table has saved views** ("All widgets" and
  "Restock", a pressed button group above the filters, `aria-pressed` on
  the active one), with an e2e test for the columns coming and going.

### How an app gives a saved view its own columns

1. Pass the views to the hook: `useTableUrlState(FILTERS, MULTI_FILTERS, VIEWS)`,
   with `VIEWS` typed as `Record<'all' | 'bugs', TableView<Filter, MultiFilter>>`.
2. Give a view `columns: ['title', 'severity', ...]`, using the column
   defs' ids.
3. Pass `visibleColumns={activeView ? VIEWS[activeView].columns : DEFAULT_COLUMNS}`
   to `DataTable`, where `DEFAULT_COLUMNS` is `undefined` (every column) or
   a list that leaves out a field only a view shows.

## 3.10.0 — a read-only view of one record

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook, plan template, cell patterns and `AGENTS.md` block. Nothing
existing changes: an app adds a view entity by entity, when it wants one.

- **New composite: `EntityView`,** the read-side partner of `EntityForm`.
  A title with `badges` beside it, an `actions` slot, and `sections` of
  label/value rows (`fields`) or of one block each (`content`, for long
  text or a sub-record list). It owns the loading skeleton, a not-found
  state (a 404, another user's record included: "Not found", a way back
  to the list, no retry) and the error state with retry. An empty value
  (`null`, `''`, `false`, `[]`) shows the field's `emptyLabel`, the plan's
  "not set" label, never a blank.
- **New component: `Markdown`.** Long text written as Markdown, rendered
  in the design language's type roles and tokens: headings (starting at
  `<h3>`, under the page's own), lists, task lists, GitHub tables (on the
  package's `Table`), links (opening in a new tab), code and quotes. Raw
  HTML is never rendered: it shows as the characters typed. The package
  owns `react-markdown` and `remark-gfm` (new dependencies of the
  package, not of apps). Its Storybook story is axe- and token-checked in
  both themes.
- **`defineA11ySuite` takes `viewRoutes`** (optional): each entity's
  view, checked in both themes once `EntityView` has loaded.
- **The template's Widgets demo has a view** (`/widgets/:id`,
  `src/routes/widgets/widget-view.tsx`, `e2e/widget-view.spec.ts`), and
  the demo now has the shape the playbook builds: the Name column links to
  the view (new cell pattern 16), the row actions are gone (Edit and
  Delete live in the view's header), saving or cancelling the form returns
  to the view, and creating opens the new widget's view. Description is
  Markdown, shown on the view and no longer a table column. Values shared
  by the table and the view live in `widget-format.ts`.

### How an app adds a view to an entity

1. **Plan it.** Add a `## View screen` section to
   `docs/entities/<entity>.md` (the format is in
   `docs/foundation/entity-plan-template.md`): the title field, the badge
   fields, the sections and their fields in order, and a "not set" label
   for each optional field. Add `view` to its `Screens` line, and mark any
   long text that is Markdown.
2. **Share the cell rendering.** Move the badge variant maps and
   formatters from `<entity>-columns.tsx` into `<entity>-format.ts`, so
   the table and the view render each value the same way (the template's
   `widget-format.ts`).
3. **Build `<entity>-view.tsx` on `EntityView`,** copying
   `widget-view.tsx`: the record from your detail query, names for its
   references from the same lookup by id the table uses (a reference whose
   entity has a view links to it), sub-records read-only, `<Markdown>` for
   Markdown long text, and `Edit` plus your delete action in `actions`.
   Route it at `/<entity>/:id` in `src/App.tsx`.
4. **Point the table at it.** The title column becomes a link to the view
   (cell pattern 16) and the row-actions column goes; move the delete
   dialog into the view's header with an `onDeleted` that navigates to the
   list.
5. **Return the form to it.** Save and Cancel on an edit go to
   `/<entity>/:id`, creating goes to the new record's view, each with
   `{ replace: true }`. Put the saved record in the detail cache on create
   and update (`setQueryData`), and drop it on delete (`removeQueries`), as
   `use-widgets.ts` does.
6. **Specs.** A view spec with its states (loading, not found, error and
   retry, success, the sparse record's "not set" labels) and flows (title
   link, Edit, Cancel, save, create, delete), copied from
   `e2e/widget-view.spec.ts` and added to the `mobile-chrome` project.
   Add the full and sparse records' views to `e2e/a11y.spec.ts`'s
   `viewRoutes`. Specs that opened the form from a row's Edit button, or
   expected a save to land on the list, now go through the view.
7. **Reference files.** Add rows for the view and for the shared values
   to your `AGENTS.md`'s `### Reference files`, as the template's has.

New entities get all of this from the playbook (`/new-entity`), which now
builds list, view, create, edit and delete.

## 3.9.0 — labelled multi choices; a demo that can't collide

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook, plan template and `AGENTS.md` block.

- **`MultiChoice` takes `getLabel`.** `getLabel?: (value: T) => string`,
  the same shape as `MultiReference`'s, names each option on its chip, in
  the dropdown and for typed-text matching, while `onValueChange` still
  emits wire values. It defaults to the value itself, so existing uses
  are unchanged. The template's Tags are the reference: one
  `WIDGET_TAG_LABELS` record feeds `getLabel` and the table's badges.
  **If your app shows an enum through `MultiReference` or a custom picker
  only to get labels** (static options, a local search), switch it back
  to `MultiChoice` with `getLabel`.
- **The playbook can outlive the demo.** `add-an-entity.md` now defers to
  a `### Reference files` section in the app's `AGENTS.md` (below the
  foundation block) that names the app's own file for each pattern. The
  template's `AGENTS.md` has it filled in for the Widgets demo. **Before
  your app deletes the demo** (or now, if it already has), write that
  section with your own files.
- **The demo's referenced entity is `WidgetCategory`,** not `Category`:
  schema `WidgetCategory`, path `/widget-categories`, table
  `widget_categories` (migration 0009), gateway
  `src/api/gateway/widget-categories.ts`, hooks `use-widget-categories.ts`.
  An app whose own entity is a Category no longer collides with the demo.
  Template only: an existing app's copy is its own, and nothing changes
  unless you want it to.
- **`create-app.sh` proves the new lockfile passes `npm ci`.** After its
  `npm install` it runs `npm ci`, and if npm rejects the lock it just
  wrote, runs `npm install` once more and checks again (npm 11.7.0 wrote
  one `npm ci` rejected). **If your app's CI or deploy fails `npm ci`**
  on a lock you never edited, run `npm install` once and commit the
  rewritten `package-lock.json`.

## 3.8.0 — flip a yes/no from the table row

Docs and template only; no package code changed. Run
`npx ui-foundation sync` after the bump.

- **A `yes/no` can be flipped straight from its row.** Plans mark it
  `column, toggle`. The template's In Stock column is the reference (cell
  pattern 15): a `Switch` that saves that one field on its own, updates
  every cached list page at once, and puts the value back with a toast if
  the save fails.

## 3.7.0 — computed fields; stable table columns

Docs and template only; no package code changed. Run
`npx ui-foundation sync` after the bump.

- **Computed fields are supported.** Entity plans can now say `computed`:
  a read-only value the server works out from other data on every read
  (a status derived from related records, a count). The template's Widget
  gains `checklistState` (Progress: none / open / complete, from its
  checklist) as the reference: one SQL expression drives the filter and
  sort across pages, a Python mirror gives each row its value, and a test
  proves the two agree.
- **Fix in the template's widgets table: cells no longer remount when
  category names arrive.** Its columns were rebuilt from the names, which
  load after the rows, and TanStack's `flexRender` treats each `cell` as a
  component, so every cell remounted about 30ms after first paint (focus
  lost; an intermittent failure in the pinned-column e2e tests). Columns
  are now built once and names reach the cells through context. **If your
  app builds columns from data that loads later** (names for reference
  ids, usually), do the same: see the template's
  `src/routes/widgets/category-names.tsx` and the playbook's "Keep column
  definitions stable".
- **Fix in the template's `e2e/msw-contract.spec.ts`:** the binary-body
  test now also waits for `window.__msw`, not only for a controlled page.
  The override is installed after the worker starts, so an image requested
  in between occasionally reached the dev server. Copy the one added
  `waitForFunction` line if your app has this spec.

## 3.6.0 — sub-records edited on the parent's form

Additive, with one small change to error keys (below). Run
`npx ui-foundation sync` after the bump for the updated playbook and plan
template.

- **Sub-records are supported.** Entity plans gain a `## Sub-records`
  section: a list of small items that belong to one record and are edited
  on its form (a checklist, a set of links). The template's Widget gains
  `checklist` (`{text, done}` items) as the reference to copy: add, tick,
  reorder and remove on the form, saved with the widget, and a
  `1/2 done` count in the table.
- **New composite:** `ListEditor` (row chrome: move up, move down, remove,
  and an Add button; the item fields are the app's).
- **New primitive:** `@tristan2828/ui-foundation/ui/checkbox` (shadcn's, on
  Base UI), with Storybook axe and token checks in both themes.
- **Error keys for items in a list of objects.** A 422 at
  `["body", "checklist", 2, "text"]` is now keyed
  `fieldErrors["checklist.2.text"]`, react-hook-form's path, so it lands on
  that row. It used to be keyed `"text"`. Nothing else moves: a plain
  field, an item of a list of values (`["body", "tags", 0]` → `tags`) and a
  nested object with no list in its path keep their keys. If your app
  matched the old `"text"`-style key for such errors, match the path
  instead.

## 3.5.0 — the multi-reference field type

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook and plan template.

- **Multi reference is a supported field type.** Entity plans can now say
  `multi reference → <Entity>`: links to any number of records of another
  entity. The template's Widget gains `extraCategoryIds` as the reference
  to copy: chips with a searchable dropdown on the form, names as badges
  in the table, and an any-of filter sent as a repeated parameter.
- **New composite:** `MultiReference`, `MultiChoice`'s sibling for record
  ids. It never guesses a name: the app passes `getLabel`, fed by a lookup
  by id on the referenced entity (`GET /categories?ids=...` in the
  template), so a saved pick is named even when the current search doesn't
  return it.
- **Nothing to change in an existing app.** The Widget changes are in the
  template only (migration `0007_widget_extra_categories.py`, the
  `/categories` `ids` parameter, and the matching spec, mock, gateway and
  screen changes).

## 3.4.0 — the yes/no field type

Additive. Run `npx ui-foundation sync` after the bump for the updated
playbook, plan template and cell patterns.

- **Yes/no is a supported field type.** Entity plans can now say
  `yes/no` (a boolean that is always yes or no, with a default). The
  template's Widget gains `inStock` as the reference to copy: a `Switch`
  on the form, cell pattern 12 (now proven) in the table, and an
  either/yes/no toolbar filter sent as `inStock=true|false`. A yes/no that
  can also be unset is still unsupported.
- **New primitive:** `@tristan2828/ui-foundation/ui/switch` (shadcn's, on
  Base UI), with Storybook axe and token checks in both themes.
- **Nothing to change in an existing app.** The Widget changes are in the
  template only; an app that kept the Widgets demo can ignore them, or copy
  migration `0006_widget_in_stock.py` and the matching spec, mock, gateway
  and screen changes if it wants the reference running locally.

## 3.3.0 — typography roles, table density, four new cell patterns

Additive. Nothing looks different until an app opts in. Run
`npx ui-foundation sync` after the bump for the new docs.

- **Typography roles:** `type-page-title`, `type-section-title`,
  `type-body`, `type-label` and `type-caption`. Each sets size, line height
  and weight from `--type-*` tokens. The values match what the package
  already used, so `EntityForm`'s title, `DataTable`'s pagination text and
  `AppShell`'s user name now use roles with no visible change. To adopt
  them, replace pairs like `text-lg font-semibold` on your own headings
  with the role (`type-page-title`), and never combine a role with
  `text-*`/`font-*` size or weight classes
  (`docs/foundation/design-language.md` "Typography").
- **Table density:** set `data-density="compact"` or `"comfortable"` on
  any ancestor of a table. It's a token set, not a prop, so `DataTable`'s
  API is unchanged. The table primitive's padding now reads
  `--table-cell-px`, `--table-cell-py` and `--table-head-height`, whose
  defaults equal the old fixed values.
- **Cell patterns 11–14**, marked *Unproven* (written ahead of a real
  column): number or currency, boolean, progress bar, avatar and name. If
  you use one, note it in the entity's plan and report back what worked.

## 3.2.0 — the info tone; comments on every database column

Additive. `npx ui-foundation sync` after the bump writes the new Hard Rule
and design-language text.

- **Info tone.** A fourth semantic tone for *notice this* with no verdict
  (in progress, new, scheduled): `--info`, `--info-foreground`,
  `--info-text`, Tailwind's `bg-info`/`text-info-text`/`border-info-text`,
  and `Badge` variants `info`, `outline-info` and `tinted-info`. Measured
  and axe-checked in both themes like the other three.
  `docs/foundation/design-language.md` says when to use it. One catch: its
  blue sits near category slots 1, 6 and 8, so a table that shows an info
  badge keeps its categories off those three.
- **New Hard Rule: every database table and column has a `COMMENT ON`.**
  It applies to an app with a Postgres backend. The backend is copy-in, so
  bring the check across by hand:
  1. Copy `backend/scripts/check_db_comments.py` from the template.
  2. In `scripts/check-backend-postgres.sh`, run it after `alembic upgrade
     head` (copy the two lines from the template).
  3. Add it to the mypy line in `backend/scripts/verify.sh`.
  4. Run it once. It lists every table and column with no comment. The
     template's own tables (`users`, `sessions`, and `categories`/`widgets`
     if you kept them) are commented in the template's
     `migrations/versions/0005_schema_comments.py`; copy the parts you
     need into a new migration of your own, numbered after your latest.
- **3.1.2** (released with no entry here): at phone width the sidebar
  sheet now closes when one of its links navigates, and the first Escape
  closes it even with focus on a nav link. Copy the template's
  `e2e/mobile-sidebar.spec.ts` and its two `playwright.config.ts` lines to
  cover it in your app.

## 3.1.0 — findings from moving Game List onto 3.0

Additive: nothing to change in an app to take it. Each item names the
Game List workaround it makes removable.

- **Collapsed sidebar clicks** (#51): on the icon rail, a hidden
  `SidebarGroupLabel` no longer takes clicks meant for the last entry of
  the group above it. Any `AppShell` with a `sidebarExtra` group hit this.
  Drop a local `group-data-[collapsible=icon]:pointer-events-none` on your
  own labels.
- **`check-contract` and optional paths** (#52): a component reachable only
  from an `x-optional` path the app leaves out may be left out too. An app
  without `/auth/register` no longer needs an unused `RegisterRequest`.
- **`defineMockModeBannerSuite` in real mode** (#53): new optional
  `mockMode`, defaulting to `process.env.VITE_API !== 'real'`. Against the
  real backend the suite asserts the banner is *absent*. The template's
  `check-backend-postgres.sh` now runs it in its real-mode pass; add
  `e2e/mock-mode-banner.spec.ts` to yours.
- **Selecting a suite's spec by file** now works, with a one-line change in
  the app: wrap each `defineA11ySuite` / `defineMockModeBannerSuite` call
  in the spec's own `test.describe('…', () => { … })`. Playwright locates a
  test where `test()` is called, which for a suite is the package, so
  until now `playwright test e2e/mock-mode-banner.spec.ts` ran no tests.
  With the app's own describe around it, the file argument matches. The
  template's `e2e/a11y.spec.ts` and `e2e/mock-mode-banner.spec.ts` show it.
- **`check-backend-postgres.sh`** creates `logs/` before starting uvicorn.
  The folder is gitignored, so in a fresh clone the log redirect failed and
  uvicorn never started. Copy the line into your app's script.
- **`getMockCurrentUser()`** from `/mocks` (#54): the user the mock
  session is signed in as, or `null` when signed out. For an app's own
  handlers that act as the signed-in user, in place of `MOCK_USER`, which
  is wrong after a mock registration.

## 3.0.0 — shared code

The foundation is now an npm package, `@tristan2828/ui-foundation`, and apps
upgrade by bumping its version. Until 2.x, apps installed a copy of every
file and kept it. The first real app shows why that stopped working: it
fell seven releases behind and ended up with 16 local forks
(`docs/ARCHITECTURE.md` "Why shared code").

- **The package** holds everything apps share: the shadcn primitives
  (`@tristan2828/ui-foundation/ui/<name>`), `AppShell`, `DataTable`,
  `EntityForm`, `ErrorState`, `MultiChoice`, `PasswordInput`, the login and
  register screens, auth (`useAuth`), `Page`/`AppError`/`QuerySpec`, the
  gateway's `safeFetch`/`toAppError` (`/gateway`), MSW auth handlers and
  the e2e override (`/mocks`), the Playwright a11y and mock-banner suites
  (`/testing`), the lint config (`/eslint`) and tokens with base styles
  (`/styles.css`).
- **`ui-foundation sync`** writes the conventions into an app: a marked
  block at the top of `AGENTS.md`, `docs/foundation/` (the entity playbook
  and design docs), and the agent files. `sync --check`,
  `check-contract` (the app's spec must keep the foundation's `/auth/*` and
  error shapes) and `check-deps` run in every app's `verify:fast`.
- **The template** (`template/`) replaces the shadcn registry's `starter`
  item. `create-app.sh` copies it at a release tag and pins the package at
  the same version. There's no Vite scaffold, `shadcn init` or manual
  Step 0 any more.
- **From the first app's forks**, now configuration:
  `AppShell`'s `title`, `nav`, `sidebarExtra` and `defaultSidebarOpen`
  (the sidebar's cookie is read back); the collapsed-rail footer and a
  top-centre `Toaster` are built in; `EntityForm`'s `danger` slot;
  `LoginRoute`'s `registerPath` (`null` for an app without sign-up).
- **Checks:** Storybook accessibility and token-colour checks now cover
  every primitive the package ships, not only the patched ones. Lint
  rejects importing the package's internals, or one of its primitives from
  the app's own `src/components/ui/`.
- **Removed:** the shadcn registry (`registry.json`), the drift check and
  `foundation.json` (a package can't drift), and the per-phase history docs
  (`BUILD-PLAN.md`, `STATUS.md`, `docs/phases/`, all in git history).

**Apps on 2.x:** follow `docs/consuming.md` "Moving a 2.x app onto the
package". Registry tags `v1.0.0`–`v2.1.x` still install as before.

## 2.x — the registry, in use (2026-09-18 → 2026-09-28)

- **2.0.0**, the first stable release: contract-first data layer (OpenAPI →
  generated types → gateway → `Page<T>`/`AppError`, MSW mocks), the app
  shell with session auth, `DataTable` (URL-kept state, debounced search),
  `EntityForm`, entity plans, the lint and verify gates, and the optional
  FastAPI backend.
- **2.1.x**: `create-an-app.md` and `create-app.sh`; the two-track
  direction; semantic tones, the cell-pattern catalogue and the
  column-options step; automatic releases; the mock-mode banner,
  `PasswordInput` and `build:real`; categorical colour slots; the drift
  check; `setFilters`/`applyView`, `pinLastColumn` and the binary MSW
  override, brought back from the first real app.

## 1.x — the build (2026-09-15 → 2026-09-18)

Tags `v1.0.0`–`v1.13.0` marked the original build (scaffold, tokens,
contract, shell, reference screens, registry, the first fresh-agent build,
backend, Storybook, real auth, registration, cloud Postgres), then a
pre-reuse audit and the first real project's gaps (entity plans,
multi-select). The history is in git.
