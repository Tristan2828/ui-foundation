# A TV Kit: Whole-App Controller Focus and the Couch Components (Roadmap 880)

The couch layer the foundation lacks: a focus engine a game controller,
the arrow keys and the mouse all drive across a whole app (a rail, rows,
tabs, menus, dialogs, an on-screen keyboard), and the components a couch
app is assembled from. Its first user is the new Zoop, an entertainment
front end for a PC whose monitor is a TV; Homebase's comic reader is a
later one. It ships as one new entry, `@tristan2828/ui-foundation/tv`.

Planned with the developer on 2026-12-23 by `/kit:plan-item-fable`
(Fable · high). The options page for how focus looks and moves is
<https://claude.ai/artifact/Vjugv2E5aaC5T7X4YFi1wF>. Roadmap numbers in
this doc are Homebase's Roadmap, where the foundation's work is tracked.

## Where It Stands (2026-12-23)

Seven build items, in "Order of Work". Step G was added the same day,
after old Zoop's carry-over review finished ("What the Carry-Over Review
Adds"). (Each worker rewrites its own line here once its step is built:
what was built, in which PR, and what the build settled that the plan
left open.)

- **A, the focus engine (898): built**, the `/tv` entry, `src/tv/focus/`
  and `tvFocus` / `pressOnClock`. The public API is the one below. What the
  build settled:
  - The package has no jsdom and its dependency list allows none, so the
    engine's tests run on a hand-made page (`tests/fake-page.ts`).
  - Rule 2's "in the viewport" is asked only across the way focus is
    moving: a row just below the screen's edge still keeps the column.
  - Rule 7 enters what is left of a group before it leaves for the next
    one: with the rows gone, the hero comes before the rail.
  - `useFocusRestore` holds focus from the page's mount, so an item lost
    while the page loads isn't replaced. A page that stays mounted while
    its history entry changes (a tab kept in the URL) keeps its focused
    item, unless the entry has one saved.
  - With nothing focused, a fresh direction enters the page; a held one
    does nothing, so a press held through a load doesn't take the
    restore's place.
  - Enter on an item goes through the engine as the pad's A does, so an
    item's or a group's `select` action hears both.
  - `dominantStick` keeps the axis already down until the other is 0.1
    further, so a stick held on the diagonal doesn't flip.
  - A request is met by what is drawn when it is made. After a
    `navigate()` the old page is still drawn, so request once the new page
    is there (an effect on the location).
  - For the kit's own parts, not exported: `useDoesNow` (what `HintBar`
    lists), `useFocusActivity` (what `useIdleChrome` bumps on), both in
    `focus/hooks.ts`, and `useFocusContext` (`controls`, `letters`) in
    `focus/focus-context.ts`.
- **B, the screens' parts (899): built**, `src/tv/screens/`, with the
  props below. What the build settled:
  - `TvShell` pads the content's sides (`--tv-page-pad`), not `TvPage`, so
    a page with no title lines up too. A `Shelf` runs through that padding
    to the screen's edge, so it belongs straight in the page.
  - The current section is the longest `to` the path starts with, by whole
    parts; a section at `/` has every path no other section does.
  - A on a section whose own page is open opens nothing: it puts focus
    back in the page.
  - A section opened from the rail is entered as it is drawn. A page's
    `useFocusRestore` decides where, except that a page not `ready` with
    something focusable already drawn (its tabs) takes focus there at once.
  - Back has no words of its own, so the hint bar doesn't list it. A page
    that wants it there says
    `useFocusActions({ back: { does: 'Back', run: () => false } })`: the
    words show, and going back is still the shell's.
  - `HintBar` shows an action by its first key or button, and actions with
    the same words as one. What doesn't fit its line is left out whole.
    `extra` is anything, drawn at its right.
  - `onNearEnd` is called on coming near the end, then once for each lot
    of cards added while focus is still near it, not on every move.
  - A card's `art` shows until its `image` has loaded and when it can't.
    Text in `topLeft` or `bottomRight` gets the kit's badge; a node is
    drawn as it is. A tab's item key is `<name>:<key>`, a rail section's
    `rail:<key>`.
- **C, the overlays (900): built**, `src/tv/overlays/`: `ActionMenu`,
  `TvDialog`, `TvToaster` and `tvNotify`. What the build settled:
  - Base UI's dialog draws the panel and its backdrop and hides the page
    behind; its focus handling is off (`initialFocus` and `finalFocus`
    false) and the engine does all of it. An Escape the engine took
    doesn't reach the dialog's own close, or back on a sub-page would
    close the menu. A click on the backdrop calls `onClose`.
  - An overlay is in the page only while open, with no closing
    animation: a panel fading out still has items, and focus would stay
    on them.
  - A `TvDialog` action runs its `onSelect`, then `onClose`, as a menu's
    leaf does.
  - Keys inside an overlay start with a `useId`, so two overlays, or an
    overlay and the page, never share one. A spec finds its items by role
    and name.
  - Toasts up at once are listed, up to three. Each with `undo` takes the
    action for itself while it is the newest (step G). With no such action in the app's
    table, a toast shows no Undo. An `undo` that fails says so in a toast.
  - `styles/tv/overlays.css` is still empty.
- **D, typing (901): built**, `src/tv/typing/`. What the build settled:
  - A character typed on a physical keyboard while `TextEntry` shows the
    key grid is typed and brings the text box. Backspace is the kit's
    `back` key, so it switches the input mode in any case, and the letters
    do the same rather than differ from it.
  - In the text box Up and Down leave the box (to the Done button, or the
    page), since a text field's keys never reach the engine by themselves.
  - `back` with the text emptied cancels, whatever it opened with, so B
    always gets out.
  - In `pad` mode a `TvTextField` isn't a focus item: focus passes it by.
  - `onSubmit` is given the text, and `TextEntry`'s `onCancel` the text as
    it was at open.
- **E, the player's chrome (902): built**, `src/tv/player/` and
  `styles/tv/player.css`. The public API is the one in "The Parts". What
  the build settled:
  - `bump()` in an action's handler answers for the press being handled,
    though the engine has bumped by then. A click isn't covered: its
    pointer-down has already brought the chrome back.
  - `seek` is `SeekBar`'s props as an object. `badge`, `note` and `upNext`
    are elements.
  - The chrome takes the app's own theme, a light one included: a `.dark`
    around it would lose a palette's accent in the played part.
  - The played part is drawn over a segment, so the position always reads.
  - The back hint is `PlayerChrome`'s own, top left: a player that gives
    `back` words too shows it twice, there and in the `HintBar`.
- **G, what the carry-over review adds (908): built**, in each folder, with
  `TV/Screens` States and Loading, `TV/Overlays` Discard guard and
  `TV/Player` Controls as its stories. What the build settled:
  - `backTo` comes after everything in its group that takes back and before
    the groups around it and the page. So with `useDiscardGuard` on a
    two-level page, Back in the panel goes to the list, and Back there asks.
  - `TvErrorState` takes focus when nothing has it or the page is still
    holding it for its restore. The restore stays: Try Again that works
    lands where the page asks. `onRetry` may be left out (Go Back).
  - A lapsed sign-in (`proxy_auth`) shows Go Back, by this plan's wording;
    `ErrorState` shows Sign In Again there.
  - `useShownCount`'s `showMore` adds a page to what was asked for, whether
    or not there is one, so the app calls it only while there are more.
  - With nothing to undo the toaster doesn't take the action, so a page's
    own handler for it still runs. `Couldn't undo` and the controller's
    toasts retire an older Undo too.
  - A browser shows a controller only once a button is pressed, so
    "Controller connected" comes with the first press after each load.
  - `--tv-chrome-inset` is the height of what is drawn at the bottom, not
    of the fade above it. The toasts sit 1rem above it, or above the hint
    bar's height when it isn't set.
  - Backspace is the kit's `back` key too. On the key grid it deletes, then
    cancels, as the pad's B does; only Escape (and the browser's Back key)
    cancels at once, even as the press that switches the input mode.
  - On a search page used with the pad (no `TextEntry`), a letter typed on a
    real keyboard still does nothing until an arrow or an action key has
    brought the text box.
  - `playPause` and `select` are both on the pad's bottom button and both
    fire, so a player takes `playPause` and leaves `select` alone.
  - `chapterStep`'s direction is `'previous'` or `'next'`; it returns the
    seconds to go to, or null for nowhere. Next skips a chapter starting
    within half a second, where a seek may have landed just short.
- **F, the couch app, the guide and the release (880): built**, as
  `TV/App` Evening (`src/tv/app.fixtures.tsx`, `e2e/tv-app.spec.ts`),
  `conventions/docs/tv.md` and 6.71.0. The developer drove it on the real
  TV before its merge ("The TV Drive"). What the build settled:
  - The app is on the hash router, not a memory one: the shell's back
    reads the browser's own history.
  - The player is a page of the shell drawn over all of it, not a route
    beside it, since an app has one `FocusProvider`. Its group is a trap
    with nothing focusable, so it hears every action and the rail behind
    is out of reach. The engine didn't tell the hint bar when such a trap
    opened or its words changed; now it does.
  - A trap keeps the Undo of a toast to itself, so the player's toasts
    offer none.
  - An action that only types (Space, submit) has no letter key.
- **Small gaps the first couch app found (6.78.0): built.** What was
  settled:
  - A page whose content fits without the shell's room at the foot stays
    at its top (`focus/scroll.ts`). The room stays, for a longer page.
  - `TvToaster` draws in the body, since the shell's frame is a stacking
    context of its own. The developer picked a toast over a menu's
    dimming, its Undo hidden until it works (`useHearsToasts`).
  - Below `md` a `Shelf`'s and a `CardGrid`'s title, note and place are
    stacked, the title whole (the developer's pick).
  - `MediaRow` takes `current`, filled as a `TvRow`'s is (the developer's
    pick). `ItemProps` doesn't have it: a card or a button would take a
    prop that does nothing.

## Done Looks Like

- [x] `import { … } from '@tristan2828/ui-foundation/tv'` resolves in a
  fresh app (`scripts/consume-test.sh --install-only`), and nothing under
  `src/tv/` is reachable from the main entry
  (`tests/tv-entry.test.ts`).
- [x] Every rule in "The Focus Rules" below is a named unit test on
  rectangles in `tests/tv-focus-rules.test.ts`, with no browser.
- [x] Each component in "The Parts" has a fixture in the harness and a
  `tv-*.spec.ts` that drives it with `fakeGamepad` and with the arrow
  keys; no spec waits real time for a held button (Playwright's fake
  clock).
- [x] The harness has a whole couch app, `tv-app--evening`: a rail, a
  Home of rows, a section with tabs and a grid, a card menu, a confirm
  dialog, a search page with the keyboard, and a player. `tv-app.spec.ts`
  walks it: Home to a card, its menu and back; remove cards until a row
  empties; into a section and Back to the same card; search with the
  keyboard; the player's chrome hiding and coming back.
- [x] Axe passes on every `tv-*` fixture in both themes with the ring on
  (`fixtures-visual.spec.ts` covers them through the fixture list).
- [x] The app fixture holds its layout at 3840, 1920 and 1280 wide: same
  proportions at the first two, nothing cut off or overlapping at the
  third.
- [x] `conventions/docs/tv.md` is the kit's guide, synced into the
  template as `docs/foundation/tv.md`, and the conventions' `AGENTS.md`
  points to it.
- [ ] `npm run verify` (root) is green.
- [x] The developer has driven `tv-app--evening` on the real TV with the
  real controller, from `npm run harness`, before the release PR merges.
- [ ] Released as a minor version, with its `CHANGELOG.md` entry.

## The TV Drive

The developer drove `tv-app--evening` on the real TV and said to release
the kit as it is. What the drive was to settle:

- **A held direction** stays at 130 ms a step.
- **Where the kit's look differs from the picked screens**, every finish
  is fine as built: the outlined button hints, the dark toast, the filled
  delete button and the dialog's size, the blur behind a menu, the seek
  bar with no handle and its times at the ends, a setting's gray value,
  and Home's one card size.

## The Developer's Answers (2026-12-23)

| # | Question | Options | Pick |
|---|---|---|---|
| 1 | The focus engine | Grow our own from `useGridFocus`; wrap norigin; norigin now and our own later | **Grow our own** |
| 2 | Where the kit lives | One `/tv` entry; engine in the main entry and parts in `/tv`; two entries `/focus` and `/tv` | **One `/tv` entry** |
| 3 | The split with the app | As in "The Split" below; a leaner foundation (only what the item names); a fuller one (also the resume card and the reader's bar) | **As in "The Split"** |
| 4.1 | How the ring moves | Snaps; glides; snaps and the card lifts; glides and the card lifts | **1D: glides, and the card lifts** |
| 4.2 | The mouse and the ring | The ring steps aside; the ring stays | **2A: steps aside** |
| 4.3 | When a rail section or a tab switches | On A; as the ring lands | **3A: on A** |
| 4.4 | Focus in a row not yet visited | The card straight below or above; the row's first card | **4A: straight below or above** |
| 5 | How it is tested | Three levels and a check on the real TV; rules and parts only; three levels with no TV check | **Three levels and the TV** |
| 6 | The discard guard (an editor with changes asks before Back discards them) | In the kit; in Zoop | **In the kit** (step G) |

Questions 4.1 to 4.4 were picked on the options page, a working mock.
The rules that page calls "already settled" are old Zoop's behaviour,
kept, with two of its open review findings fixed (a row that empties,
focus after a delete).

## What Exists (2026-12-23)

Read at `ui-foundation` 6.66.0 and old Zoop at `3b74153`.

**In the foundation** (`packages/ui-foundation/`):

- `src/hooks/use-controls.ts`: keys and a pad as one set of named
  actions. Repeat (400 ms, then every 130 ms), stick hysteresis (down
  past 0.6, up under 0.4), "the first press only connects", `rest()`.
  Its rules are `createControls`, React-free, tested in
  `tests/use-controls.test.ts`. A key in a text field belongs to the
  field; Space and Enter on a button or link press it natively.
- `src/hooks/use-grid-focus.ts`: `nearestItem(from, items, direction)`,
  a function of rectangles (`tests/use-grid-focus.test.ts`), and a hook
  that finds its items in the page by `data-grid-item` at the moment of
  the press. One grid, no groups, no trap. Left and right only see items
  whose vertical middle is level with the focused one. It stays as it
  is: Homebase's comics grid uses it.
- `src/components/app/pad-glyph.tsx` (`PadGlyph`, `PadGlyphs`),
  `controls-legend.tsx`, `src/components/ui/kbd.tsx`.
- `src/testing/gamepad.ts`: `fakeGamepad`.
- `styles/theme.css`: `[data-density="extra-large"]`, written for a
  couch (20px UI text), every size in `rem`. Popups are portaled to
  `<body>`, so the density goes on `<html>`.
- `src/components/ui/dialog.tsx` (Base UI) and `ui/sonner.tsx`, with
  `src/components/app/notify.tsx`.
- Fixtures are any `src/**/*.fixtures.tsx`
  (`e2e/harness/registry.ts`); harness specs are named one by one in
  `playwright.harness.config.ts` `testMatch`.
- `conventions/docs/controls.md` is the guide the kit's guide sits
  beside.

**In old Zoop** (`frontend/src/tv/`, the reference for behaviour only):

- norigin (`core ^4.2.1`, `react ^3.3.0`) picks the nearest item and
  remembers each row's last card. Zoop wrote the rest: `engine.ts`
  (actions: the focused element, then page handlers, then a fallback),
  `gamepad.ts`, `FocusRing.tsx` (one ring that follows the focused
  node), `pageFocus.ts` (restore per history entry, focus after a
  reload), `components/OnScreenKeyboard.tsx`, `TextEntry.tsx`,
  `CardMenu.tsx`, `ConfirmDialog.tsx`, and `src/player/Player.tsx`.
- Its workarounds, which the kit's design removes rather than copies:
  norigin's keys switched off (`TvProvider.tsx:40`);
  `updateAllLayouts()` before every move (`engine.ts:130`); a retry of
  up to a second for a group whose children haven't registered
  (`pageFocus.ts:121`); every portalled dialog re-rooted by hand.
- Its open findings the kit fixes: R10 (a row empties and focus jumps
  to the top of the page), settings-editors R7 (after a delete, focus
  jumps to the top), and pad tests that wait real time
  (`e2e/gamepad.spec.ts`), flaky under load.
- The picked screens: layout Rail, Graphite and Amber, Geist; Home, a
  YouTube inbox, a card menu and toast, Search, Settings and a dialog,
  the player, the comic reader, Shows, Comics (Zoop's design canvas).

## The Design

### The Split

The foundation gets a piece when any couch app would need it and it
knows nothing about media. The app keeps whatever knows what a video, a
show or a comic is.

| Screen | The kit | The app |
|---|---|---|
| Home | The rail shell, shelves, the card, couch buttons | The resume card at the top (built from `TvButton`), which rows appear, the counts |
| A section with tabs | The page title, pill tabs, a wrapping card grid with group headings, the hint bar | The tabs' contents and actions |
| Card menu and toast | The action menu with sub-pages, the toast and its Undo | Which actions a card has |
| Search | The text field, the on-screen keyboard, the result row | The search and how results are grouped |
| Settings and a dialog | The setting row, the section list, the confirm dialog | The settings themselves |
| Player | The chrome's layout and auto-hide, the seek bar, the up-next row, the hint bar | The video engine, the menu's contents, a stats overlay |
| Comic reader | The hint bar and the same auto-hide | The page view, the page strip, fit and one-page modes |
| Poster rows | The card's portrait shape, badges, a dimmed state | Where the records come from |

### The Entry

- **Source** in `packages/ui-foundation/src/tv/`, one folder per build
  item: `focus/`, `screens/`, `overlays/`, `typing/`, `player/`, each
  with its own `index.ts`. `src/tv/index.ts` re-exports the five.
- **`package.json` `exports`** gains
  `"./tv": { "types": "./dist/tv/index.d.ts", "default": "./dist/tv/index.js" }`.
  `tsc` already emits `src/tv/` into `dist/tv/`; `scripts/build.mjs`
  needs no change.
- **The main entry never imports `src/tv/`.** `src/tv/` may import the
  main entry's parts by their `@/` paths (`@/hooks/use-controls`,
  `@/components/app/pad-glyph`, `@/components/ui/*`, `@/lib/utils`).
  `tests/tv-entry.test.ts` reads the built `dist/index.js` graph and
  fails if any file under `dist/tv/` is in it. Reason: a desk app's main
  import stays what it was, and the kit can change without a desk app
  noticing.
- **Styles** in `styles/tv.css`, imported by `styles/core.css` after
  `theme.css`, which imports one file per folder:
  `styles/tv/{focus,screens,overlays,typing,player}.css`. An app needs
  no new CSS import: Tailwind already scans `dist/`.
- **No new dependency.**

### Sizing

Old Zoop sizes everything from the screen's width
(`--base-font: clamp(16px, 1.25vw, 48px)`), so it looks the same
whatever Windows' display scaling is. The foundation's densities are
fixed `rem` sizes. The kit keeps both:

- The app sets `data-density="extra-large"` on `<html>` (its
  `index.html`), as the design language already says for a couch.
- `TvShell` sets `data-tv` on `<html>` while it is mounted, and
  `styles/tv/focus.css` has
  `html[data-tv] { font-size: clamp(12px, calc(100vw / 120), 32px); }`.
  At 1920 CSS pixels wide the root is 16px and the extra-large density
  is exactly as designed; at 3840 everything is twice that; below 1440
  it stops shrinking at 12px and the layout reflows instead.
- Every kit size is in `rem` (Tailwind's scale, or a `--tv-*` token in
  `rem`). No `px`, no `vw`, in any kit component.
- Tailwind's breakpoints are media queries, which read the browser's
  own font size, not the root's, so they don't move.

Reason: the picked screens are drawn at 1920 by 1080 and the TV may run
at any scaling; one line makes the whole foundation, popups included,
follow the screen.

### The Focus Engine (`src/tv/focus/`)

**The page is the registry.** Nothing registers. An item is any drawn
element with `data-focus-item="<key>"`; a group is any element with
`data-focus-group="<key>"`. The engine reads them, and their
rectangles, at the moment of each press. That is `useGridFocus`'s
model, and it is why the kit needs none of old Zoop's workarounds: a
rectangle is never stale, a group can't be focused before its children
exist, and a portalled dialog is found by where it is in the page.

**The attributes** (the React parts below set them; an app never types
them):

| Attribute | On | Means |
|---|---|---|
| `data-focus-item="<key>"` | an item | Focusable. Its key is unique among the items drawn at once. `tabIndex={-1}`. |
| `data-focus-group="<key>"` | a group | Groups nest. Items belong to their nearest group. |
| `data-focus-enter` | a group | `remembered` (default), `current` or `first`: where focus lands on entering. |
| `data-focus-current` | an item | The group's current one (the open section, the chosen tab). |
| `data-focus-start` | an item | Where a `first` group starts (a dialog's Cancel). |
| `data-focus-trap` | a group | Focus can't leave it while it is drawn. |
| `data-focus-ring` | a child of an item | The ring is drawn around this child, not the whole item (a card's picture). |
| `data-focused` | an item | Set by the engine on the focused item. Style from it, never from React state. |

**The files:**

- `rules.ts`: the rules as pure functions of a snapshot, no DOM.
  `nearestItem` is imported from `@/hooks/use-grid-focus`, not copied.
- `engine.ts`: `createFocusEngine(options)`, DOM but React-free: reads
  the snapshot, applies the rules, sets `data-focused`, calls
  `el.focus({ preventScroll: true })`, scrolls, keeps the memory, holds
  the pending request, watches for a lost item, tracks the input mode.
- `focus-provider.tsx`, `focus-group.tsx`, `focusable.tsx`,
  `focus-ring.tsx`, `hooks.ts`: the React parts.

**The snapshot** `rules.ts` works on:

```ts
type Rect = { top: number; bottom: number; left: number; right: number }
type Direction = 'up' | 'down' | 'left' | 'right'
type Enter = 'remembered' | 'current' | 'first'
type Box =
  | { kind: 'item'; key: string; rect: Rect; current: boolean; start: boolean }
  | { kind: 'group'; key: string; rect: Rect; enter: Enter; trap: boolean; children: Box[] }
type Snapshot = { root: Box & { kind: 'group' }; viewport: Rect }
type Memory = Record<string, string> // group key -> the item key it was last on
```

`children` are in page order. The root is the open trap drawn last, or
the page's root group when no trap is open, so nothing outside an open
trap is ever in a snapshot. Only drawn elements are in it
(`getClientRects().length > 0`).

#### The Focus Rules

Each is a function in `rules.ts` and a named test.

1. **Moving** (`nextFocus(snapshot, memory, fromKey, direction, { repeat })`).
   Start at the focused item's own group and work outward, one level at
   a time. At each level, the candidates are that group's direct
   children (items and child groups, a group standing in as its own
   rectangle), leaving out the child focus is in.
   - At the item's own group: `nearestItem(from, candidates, direction)`,
     unchanged, so a grid moves exactly as `useGridFocus` does.
   - At every level further out: the candidates wholly beyond `from`
     that way (a gap of at least minus one pixel); of those, the ones
     whose span across the direction overlaps `from`'s come first; then
     the smallest gap; then the closest middle.
   - A found item is focused. A found group is entered (rule 2).
   - Nothing found at a level: go out one level. At the root: stay
     where it is and return `null`. There is no wrap.
2. **Entering a group** (`enterGroup(snapshot, memory, group, from, direction)`).
   - `current`: its item marked `current`, anywhere inside it.
   - `first`: its item marked `start`, else its first item in page
     order.
   - `remembered`, or a `current` group with no current item: the item
     in `memory[group.key]` if it is drawn. Else, among the group's
     direct children that are in the viewport, the nearest one from
     `from` by `nearestItem` (pick 4A); if `from` is null or nothing is
     found, the first in page order. A chosen child group is entered
     the same way.
3. **Remembering.** Focusing an item writes its key into `memory` for
   every group it is inside. So a row gives back its card, the content
   area gives back the page's last item when coming from the rail, and
   a grid inside a tab gives back its card.
4. **A held direction stops at its group's edge.** With `repeat` true,
   rule 1 looks only at the item's own group. A fresh press crosses.
   Reason: holding Left through a long row must not end in the rail.
5. **A trap.** While a trap is drawn it is the snapshot's root: moves,
   hover and clicks outside it do nothing. When it appears, the engine
   records what was focused and enters it (rule 2). When it goes, focus
   returns to what was recorded; if that item is gone, rule 7 applies
   from where it was. Traps stack in the order they appear.
6. **A pending request** (`engine.request(keys, { group? })`). "Focus
   the first of these that is drawn, when one is." The engine checks
   now and again whenever the page changes (one `MutationObserver` on
   `document.body`: `childList`, `subtree`, and the `data-focus-item`
   attribute). A request can also name a group: enter it once it has an
   item. The request ends when it is met, when the user moves focus, or
   when the history entry changes. This replaces old Zoop's retry
   loops, `useFocusRequest` and every `setTimeout`.
7. **A lost item** (`afterLoss(snapshot, memory, lost)`). Each time
   focus settles the engine notes the item's key, the ordered keys of
   its group's items, and the ordered keys of each enclosing group's
   child groups. When the focused item leaves the page or stops being
   drawn, and no request is pending:
   - the next key after it in its group's noted order that is still
     drawn, else the previous one;
   - if its group has no items left or is gone: at the level above, the
     next group in the noted order that has an item, else the previous
     one, entered by rule 2; and so on outward;
   - at the root with nothing: the root is entered by rule 2.
   Order, not rectangles, because the page has already closed up around
   the gap by the time the loss is seen. This is the fix for R10.
8. **Restoring a page.** Memory, and the key last focused outside a
   trap, are kept per history entry (React Router's `location.key`), in
   memory and mirrored to `sessionStorage`
   (`ui-foundation:tv-focus:<key>`, the newest 50 entries), so Back and
   a reload both land where focus was. `useFocusRestore({ ready,
   fallback })` makes the request (rule 6) for `[saved key, ...fallback]`
   once `ready` is true; with none of them drawn it enters the page's
   content group. Until then nothing is focused and no ring is drawn.

**Scrolling** (in `engine.ts`, after a move):

- Sideways: the nearest scrollable ancestor that scrolls on x is moved
  just enough to bring the item inside it with `--tv-scroll-pad`
  (3.75rem) to spare each side.
- Up and down: the nearest ancestor that scrolls on y is moved so the
  item's `[data-focus-block]` ancestor (a shelf with its title; else
  the item) is centred, or the item itself when that block is taller
  than 80% of the scroller.
- `behavior: 'smooth'`, or `'auto'` on a repeat and under
  `prefers-reduced-motion`. `scrollIntoView` is never used: it also
  scrolls the page behind a dialog.

**The input mode** is `pad`, `keys` or `mouse`, on
`<html data-input="…">`:

- An action from the pad sets `pad`; from the keyboard, `keys`.
- The mouse sets `mouse` after 24 CSS pixels of travel with no pause
  over 400 ms, or on any pointer-down.
- In `mouse` (pick 2A) the ring is hidden; hovering an item makes it
  the focused item with no scroll and no glide; components light the
  hovered item from `html[data-input="mouse"]`. A click focuses the
  item and activates it, in every mode.
- The first pad or key press after `mouse` only switches the mode and
  shows the ring where focus is. It does nothing else.

**The ring** (`focus-ring.tsx`, pick 1D): one fixed element, drawn by
`FocusProvider` into `document.body` above every popup, never
focusable, `pointer-events: none`.

- Each animation frame, while the mode isn't `mouse` and an item is
  focused, it is placed on the ring target's rectangle (the item's
  `[data-focus-ring]` child, else the item), out by `--tv-ring-gap`
  (0.3125rem), `--tv-ring-width` (0.25rem) thick, in `var(--ring)`,
  with the target's corner radius plus the gap.
- On a change of focus it starts from where it was and closes the
  distance over `--tv-ring-ms` (150 ms), ease-out cubic, while still
  following the target each frame, so it glides and never lags a
  scroll.
- The focused card's picture grows to 1.045
  (`[data-focused] [data-focus-ring][data-focus-lift]`, a 140 ms
  transform). Only `MediaCard` and `MediaRow` set `data-focus-lift`.
- Under `prefers-reduced-motion` there is no glide and no lift.
- The native outline is off for `[data-focus-item]`; the ring replaces
  it.

**Actions.** `FocusProvider` calls `useControls` once, with the kit's
base table followed by the app's:

| Action | Keys | Pad | Repeat |
|---|---|---|---|
| `up` `down` `left` `right` | the arrows | the D-pad, the left stick | yes |
| `select` | `Enter` | `south` | no |
| `back` | `Escape`, `Backspace`, `BrowserBack` | `east` | no |

- **The left stick moves one way at a time.** `useControls` gains an
  optional `dominantStick?: boolean` (default false; in
  `createControls`' options too): when true, of a stick's two axes only
  the further one counts as down. `FocusProvider` passes true. It is the
  one change to the main entry, and additive.
- **Who hears an action**, in order, the first to handle it ending it:
  the focused item's `actions`; each group around it, innermost first,
  up to the snapshot's root; then the page's (`useFocusActions` called
  outside any `FocusGroup`), newest first, only when no trap is open;
  then the default. A handler returns `false` to pass.
- **The defaults:** a direction moves (rule 1). `select` calls
  `click()` on the focused item's `[data-focus-main]` child, else on
  the item, so the pad, Enter and the mouse share one path
  (`onClick`). `back` calls the open trap's `onClose`, else
  `FocusProvider`'s `onBack`.
- **A trap swallows what it doesn't handle.** A named action nobody
  inside the trap handled does nothing.
- **A held Enter never activates twice.** `FocusProvider` has one
  capture-phase `keydown` listener that prevents the default of a
  repeating `Enter` or `Space` whose target is a focus item. The pad
  needs nothing: `select` doesn't repeat. This is what old Zoop's
  `latchHeldSelect` was for.
- **Labels.** A handler is `fn` or `{ does: string; run: fn }`. `does`
  is what `HintBar` shows beside the action's glyph.

**The API** (`src/tv/focus/index.ts`):

```ts
type FocusAction = (() => boolean | void) | { does: string; run: () => boolean | void }
type FocusActions<A extends string> = Partial<Record<A | 'select' | 'back' | Direction, FocusAction>>

function FocusProvider<A extends string>(props: {
  controls?: readonly Control<A>[]      // the app's own actions, after the base table
  onBack?: () => void                   // back, when nothing else took it
  letters?: 'xbox' | 'nintendo'         // for every glyph in the kit
  children: ReactNode
}): JSX.Element                         // must be inside the Router

function FocusGroup(props: {
  name: string                          // the group's key
  enter?: Enter
  trap?: boolean
  onClose?: () => void                  // required with trap: what back does
  actions?: FocusActions<string>
  block?: boolean                       // sets data-focus-block: centred as a whole when scrolling
} & ComponentProps<'div'>): JSX.Element

function useFocusable(options: {
  id: string                            // the item's key
  onSelect?: () => void
  does?: string                         // the hint for select
  actions?: FocusActions<string>
  current?: boolean
  start?: boolean
  disabled?: boolean                    // not in the snapshot
}): { props: { 'data-focus-item': string; tabIndex: -1; onClick: …; onKeyDown: …; … } }

function Focusable(props: Parameters<typeof useFocusable>[0] & ComponentProps<'button'>): JSX.Element

function useFocus(): {
  focus: (key: string) => boolean
  request: (keys: readonly string[], options?: { group?: string }) => void
  focusedKey: () => string | null
}
function useFocusedKey(): string | null          // re-renders on change; for a "57 of 125"
function useFocusActions(actions: FocusActions<string>): void
function useFocusRestore(options: { ready: boolean; fallback?: readonly string[] }): void
function useInputMode(): 'pad' | 'keys' | 'mouse'
```

- `useFocusable`'s `onKeyDown` clicks on `Enter` and `Space` when the
  element isn't a native button or link. Kit components render
  `<button type="button">` or a link.
- `FocusGroup` puts its key in a React context; `useFocusable`'s and
  `useFocusActions`' handlers are kept in the engine by item key and
  group key. Portals keep React context, so a handler inside a
  portalled dialog belongs to that dialog's group.
- `styles/tv/focus.css` adds
  `@custom-variant focused (&:where([data-focused], [data-focused] *));`
  and `@custom-variant input-mouse (&:where([data-input="mouse"] *));`.

### The Parts

Every part is semantic tokens only and reads its sizes from the
extra-large density. Every focusable part takes `id` (its key), `does`,
`onSelect` and `actions`, passed to `useFocusable`.

**Screens** (`src/tv/screens/`):

- **`TvShell`** `{ brand, sections, footer?, clock?, children }`.
  `sections` and `footer` are `{ key, label, to, count? }[]`. Wraps its
  children in `FocusProvider` (it takes `controls` and `letters` too)
  and draws the rail (a `FocusGroup` `rail`, `enter="current"`, a
  `<nav>`), the content (`<main>`, a `FocusGroup` `content`, the page's
  vertical scroller) and a `HintBar` under it.
  - The current section is the one whose `to` the path starts with.
  - A on a rail item navigates to it and requests the `content` group
    (rule 6), so focus goes into the new page (pick 3A).
  - Its `onBack`: with focus in the rail, nothing. With the path equal
    to a section's `to`, focus the rail's current item. Otherwise
    `navigate(-1)` when `history.state.idx > 0`, else navigate to the
    current section's `to`.
  - `clock` (default true) shows the time, to the minute.
  - Sets `data-tv` on `<html>` ("Sizing").
- **`TvPage`** `{ title, tabs?, children }`: the page title, an
  optional row under it for `PillTabs`, then the page.
- **`PillTabs`** `{ name, tabs: { key, label, count? }[], value,
  onChange }`: a `FocusGroup` with `enter="current"`,
  `role="tablist"`. A chooses the focused tab (pick 3A); moving along
  them changes nothing.
- **`Shelf`** `{ name, title, note?, total?, onNearEnd?, nearEnd?,
  empty?, children }`: a titled row that scrolls sideways, a
  `FocusGroup` with `block`. With `total`, the title shows the focused
  card's place ("7 of 125") while focus is in the row. `onNearEnd`
  fires when focus is within `nearEnd` (default 10) cards of the last.
  With no children it draws `empty` (a line of text, nothing
  focusable), or nothing when `empty` is absent.
- **`CardGrid`** `{ name, title?, note?, minCard?, total?, onNearEnd?,
  nearEnd?, empty?, children }`: the same for a wrapping grid
  (`grid-template-columns: repeat(auto-fill, minmax(minCard, 1fr))`,
  `minCard` default 20rem).
- **`MediaCard`** `{ id, shape: 'landscape' | 'portrait', image?, art?,
  title, meta?, topLeft?, bottomRight?, progress?, dimmed? }`. The
  picture (16:9 or 2:3) carries `data-focus-ring` and
  `data-focus-lift`; `topLeft` and `bottomRight` are badge slots;
  `progress` is 0 to 1, a bar along the picture's bottom edge; `title`
  and `meta` are one line each, cut with an ellipsis. A right-click
  runs its `menu` action if it has one.
- **`MediaRow`** `{ id, shape, image?, art?, title, meta? }`: the same
  record as a row, picture left (a search result, the player's up
  next).
- **`TvButton`** `{ id, variant: 'primary' | 'secondary' | 'danger',
  children }`.
- **`TvList`** `{ name, enter?, children }` and **`TvRow`** `{ id,
  title, description?, value?, checked?, tone?: 'danger', current? }`:
  a column of rows. `value` is text at the right; `checked` (a boolean)
  draws the switch look from `ui/switch`'s tokens, not a second
  focusable; A is the row's `onSelect`.
- **`HintBar`** `{ extra? }`: the actions available now, in the
  controls table's order: each with a `does` from the focused item,
  its groups or the page, drawn as `PadGlyphs` in `pad` mode and `Kbd`
  keycaps otherwise. `select` shows the focused item's `does`.

**Overlays** (`src/tv/overlays/`), each built on the package's
`ui/dialog` (Base UI), with a `FocusGroup trap` inside its popup. Check
the primitive's current props with
`npx shadcn@4.24.1 view dialog` before writing; the engine focuses the
start item itself once the trap is drawn, and closing is always through
`onClose` (idempotent, since Base UI's own Escape handling may call it
too).

- **`ActionMenu`** `{ open, onClose, title, meta?, items }`, with
  `MenuItem = { key, label, value?, checked?, tone?: 'danger',
  onSelect?, keepOpen?, items?: MenuItem[] }`. Opens on its checked
  item, else its first. A on an item with `items` shows that sub-page
  (its title is the item's label); B or Left there returns to that
  item; B on the first page closes. A leaf runs `onSelect`, then closes
  unless `keepOpen`. Up and Down don't wrap. `checked` items are
  `role="menuitemradio"`.
- **`TvDialog`** `{ open, onClose, title, children, actions: { key,
  label, tone?: 'danger', onSelect }[], cancelLabel? }`: Cancel first
  and marked `start`, so a stray A does nothing. B cancels.
- **`TvToaster`** `{ undoAction? }` and **`tvNotify(message, { undo?
  })`**: the package's sonner `Toaster` in the couch look, bottom
  centre above the hint bar, never focusable. With `undo`, the toast
  shows the glyph of the app's action named by `undoAction` (default
  `'undo'`), and `TvToaster` registers that action at the page level
  while such a toast shows; pressing it runs the newest toast's `undo`.
  Which button undoes is the app's choice, in its controls table.

**Typing** (`src/tv/typing/`):

- **`OnScreenKeyboard`** `{ name, layout: 'search' | 'full', value,
  onChange, onSubmit, submitLabel?, autoCapitalize?: 'first',
  onCancel?, spaceAction?, submitAction?, shiftAction?, pageAction? }`: a `FocusGroup`, not a trap, so it can sit in a page.
  - `search` (the picked Search screen): nine columns, `A`–`I`,
    `J`–`R`, `S`–`Z` and `0`, `1`–`9`; then Space, Delete, Clear and
    the submit key. Keys are drawn in capitals and type lower case.
  - `full` (old Zoop's): ten columns, `1234567890`, `qwertyuiop`,
    `asdfghjkl'`, `zxcvbnm-.,`; a symbols page on the same grid
    (`1234567890`, `&?!:;"()/@`, `#+*=%$_~<>`, `-.,'[]{}|\`); then on a
    twenty-column row Shift (3), the page key (3), Space (5), Delete
    (2), Clear (3), the submit key (4). Shift is off, next letter only,
    or locked, and keys are drawn in the case they type.
    `autoCapitalize="first"` sets Shift to next-letter whenever the
    text is empty. A symbol that isn't a digit returns to letters.
    Changing page keeps the focused cell.
  - Its actions: `back` deletes one character while the text differs
    from what it was when the keyboard appeared, and otherwise calls
    `onCancel` (or passes, when there is none); the app's actions named
    by `spaceAction`, `submitAction`, `shiftAction` and `pageAction`
    props (defaults `'secondary'`, `'menu'`, `'shift'`, `'symbols'`)
    type a space, submit, cycle Shift and change page. An action the
    app's table doesn't have simply has no shortcut.
  - It starts on its first letter key (`start`).
- **`TvTextField`** `{ id, value, onChange, label, placeholder? }`: in
  `pad` mode a display of the text with a caret; in `keys` and `mouse`
  mode the package's `Input`, focused, with printable keys and
  Backspace going to it natively.
- **`TextEntry`** `{ open, label, value, layout, submitLabel?,
  autoCapitalize?, onSubmit, onCancel }`: a trap dialog holding a
  `TvTextField` and, in `pad` mode, the keyboard, or in `keys` and
  `mouse` mode a Done button. Switching mode mid-word keeps the text
  (rule: the press that switches does nothing else). While the grid
  shows, printable physical keys and Backspace type into the value
  (a capture listener inside the dialog). Cancel hands back the text
  as it was at open.

**Player** (`src/tv/player/`):

- **`useIdleChrome({ hideAfterMs?, hold? })`** returns `{ visible,
  bump }`. `hideAfterMs` defaults to 3500. `hold` true keeps it visible
  (paused, a menu open, ended). Any action through the engine and any
  mouse move bumps it. `bump()` returns whether the chrome was visible
  before the bump, so a screen can make the first press only reveal.
  While hidden, the cursor is hidden over the screen.
- **`PlayerChrome`** `{ visible, title, subtitle?, back?, badge?,
  seek, note?, upNext?, children }`: `children` is the stage (the
  video); over it, top left the back hint (`back` is its label), top
  right `badge`, and at the bottom `upNext`, the title, the subtitle,
  the `SeekBar`, `note` and a `HintBar`. Nothing in it is focusable: a
  player takes its actions with `useFocusActions`.
- **`SeekBar`** `{ position, duration, buffered?, chapters?: { start
  }[], segments?: { start, end }[] }`, in seconds: the played part in
  the primary colour, a gap at each chapter start, each segment in the
  muted colour, the two times at its ends. `role="slider"`, read-only.
- **`formatClock(seconds)`**: `9:58`, `1:02:03`.

**Testing** (`src/testing/`, the `/testing` entry):

- **`tvFocus(page)`** returns `{ focused, key, expectKey, mode }`:
  `focused()` is the `[data-focused]` locator, `key()` its
  `data-focus-item`, `expectKey(key)` an auto-retrying assertion.
- **`pressOnClock(page, pad, button)`**: `hold`, `clock.fastForward(50)`,
  `release`, `clock.fastForward(50)`, for a spec that installed the
  fake clock. A held-repeat test is `hold`, then `fastForward` by the
  time under test.

### What the Carry-Over Review Adds

Old Zoop's carry-over review (Roadmap 879,
`docs/reviews/2026-12-23-carry-over-audit.md` in `Tristan2828/zoop-v1`,
"Controller and Focus Behaviours Worth Keeping") finished after the
sections above were written. It reached the same answer on the engine
(its Q3) and lists the same behaviours, each with the old test that pins
it: a worker porting a behaviour reads its row there. Checked against
it, the plan lacked the pieces below. They are step G, built after A to
E, so the steps already under way don't change.

**Focus** (`src/tv/focus/`):

- **`FocusGroup` `backTo?: string`**: `back` inside the group, when
  nothing in it handled it, focuses the group named (entered by rule 2)
  instead of going on to the default. For a two-level screen: a
  Settings panel's Back goes to its section list, and Back there goes
  on (old Zoop's `Settings.tsx:49`).
- **`useFocusWithin(name): boolean`**: whether focus is inside that
  group, so a page never reads the DOM to learn it.
- **`usePad(): PadState`**: the `pad` value `FocusProvider`'s
  `useControls` returns.
- **`tvFocus(page).expectOne()`**: exactly one `[data-focused]` item is
  drawn. Old Zoop's "one thing is focused at all times".

**Screens** (`src/tv/screens/`):

- **`TvErrorState`** `{ error, onRetry }`: the couch form of the
  package's `ErrorState`, with the same rule for when Try Again shows.
  When it doesn't, it shows a Go Back button that runs the `back`
  action, so a page that failed always has something to focus.
- **`TvLoading`** `{ shape?, count? }`: a shelf's worth of `Skeleton`
  cards, nothing focusable.
- **`useShownCount(name, pageSize)`** returns `[count, showMore]`: how
  many a paged row has loaded, kept per history entry beside the
  focus memory, so a refetch after an action or a Back loads as many as
  were shown and the remembered card exists.

**Overlays** (`src/tv/overlays/`):

- **`useDiscardGuard({ dirty, onDiscard, title?, keepLabel?,
  discardLabel? })`** returns `{ guard }`, an element to render. While
  `dirty`, it takes `back` at the page level and opens a `TvDialog`
  ("Discard changes?") that starts on Keep Editing; Discard calls
  `onDiscard`.
- **Which Undo counts.** Only the newest undoable toast can be undone:
  a newer toast of any kind retires an older one's Undo. With none, the
  undo action does nothing.
- **The controller's state.** `TvToaster` says "Controller connected"
  and "Controller disconnected" as `usePad()` changes, and "This
  controller can't be read. Try its X-input mode." when it is
  `unsupported`.

- **A toast's lifetime.** 4 seconds, 6.5 with `undo`.
- **Clear of the player's chrome.** One variable, `--tv-chrome-inset`,
  on `<html>`: `TvToaster` sits above
  `var(--tv-chrome-inset, <the hint bar's height>)`, and `PlayerChrome`
  sets it to its bottom chrome's height while it shows (a
  `ResizeObserver`) and removes it when hidden or unmounted. An app's
  captions use the same variable.

If step C or E already built either of the last two, G checks it
against this wording and leaves it.

**Typing** (`src/tv/typing/`):

- A handler's `run` gets the action's source: `run: (source: 'key' |
  'pad') => boolean | void` (a change to `FocusAction` in
  `src/tv/focus/`, additive).
- On the key grid, `back` from the pad deletes and then cancels, as
  planned; from the keyboard (Escape) it cancels at once.
- In the text box (`keys` and `mouse` mode), Enter submits and Escape
  cancels, handled by `TvTextField` itself, since `useControls` leaves
  a text field's keys alone.

**Player** (`src/tv/player/`):

- **`PLAYER_CONTROLS`**: the picked player's key and button set, a
  `Control[]` an app adds to its table (it may leave any out):

  | Action | Keys | Pad | Repeat |
  |---|---|---|---|
  | `playPause` | `Space`, `k` | `south` | no |
  | `seekBack`, `seekForward` | `j`, `l` | `l1`, `r1` | yes |
  | `seekBackLong`, `seekForwardLong` | `Ctrl+ArrowLeft`, `Ctrl+ArrowRight` | `l2`, `r2` | no |
  | `chapterPrev`, `chapterNext` | `[` and `PageUp`, `]` and `PageDown` | none | no |
  | `chapters` | `x` | `west` | no |
  | `captions` | `c` | `north` | no |
  | `menu` | `m` | `start` | no |

  The steps are 10 and 60 seconds, exported as `SEEK_SECONDS` and
  `SEEK_LONG_SECONDS`. A player page also takes the base `left` and
  `right` as the 10-second seeks and `up` and `down` as the chapter
  steps, in its own `useFocusActions`; the guide shows it.
- **`chapterStep(position, chapters, direction)`** and
  **`currentChapter(position, chapters)`**, pure: previous goes to this
  chapter's start, or to the one before when within 3 seconds of it.
- **`SeekBar`'s `chapters`** are `{ start, title? }[]`.

**Checked and left as planned:**

- The foundation's pad reading is kept where it differs from old
  Zoop's (the review's R13): the press that reveals the pad does
  nothing else, only `standard` pads are read, and the stick has
  hysteresis. `dominantStick` keeps old Zoop's "a diagonal moves once".
- A held direction repeats every 130 ms (the foundation's), not old
  Zoop's 110. The developer judged it on the TV in step F and kept it.
- The menu's Up and Down don't wrap, in the player as on a card. Old
  Zoop's player menu wraps; one menu component means one rule.

### Tests

- **Rules** (`tests/tv-focus-rules.test.ts`): one `describe` per rule 1
  to 8, on hand-written snapshots. Among them, by name: the rail to the
  hero and back; a row gives back its card; a never-visited row keeps
  the column; a held direction stops at the row's end; a grid's top row
  goes up to the current tab; a trap can't be left and gives focus
  back; a removed card's neighbour; a row that empties hands focus to
  the next row, then the previous; a request met when its item appears
  and dropped when the user moves.
- **Engine** (`tests/tv-focus-engine.test.tsx`, on `tests/fake-page.ts`): memory per
  history entry, the `sessionStorage` mirror, the input mode's three
  transitions, the action order, a held Enter.
- **Parts**: a fixture file and a `tv-<part>.spec.ts` per part, as
  listed under "Order of Work".
- **The app**: `src/tv/app.fixtures.tsx` and `e2e/tv-app.spec.ts`.
- **A negative control for each new check** (the repo's rule): break
  the rule, watch the test fail, restore it.

## Order of Work

Seven PRs. A goes first. B, C, D and E then run side by side: each owns
its own folder, sub-barrel, style file and spec, and none edits
another's files. G runs alone after those five. F goes last and is the
only one that bumps the version, so
the kit goes out as one release. No PR before F touches
`CHANGELOG.md`, `conventions/` or `docs/ARCHITECTURE.md`.

**A. The focus engine** (Roadmap 898)

1. `package.json`: the `./tv` export. `src/tv/index.ts` re-exporting
   `./focus`, `./screens`, `./overlays`, `./typing`, `./player`; the
   last four as `index.ts` files holding only `export {}`.
2. `styles/tv.css` importing the five `styles/tv/*.css`, the last four
   empty; the import in `styles/core.css`. `styles/tv/focus.css`: the
   sizing line, the `--tv-*` tokens, the two custom variants, the ring.
3. `playwright.harness.config.ts`: add `'tv-focus.spec.ts'` to
   `testMatch`. Every spec is named there one by one
   (`scripts/check-repo-rules.mjs` holds that rule, so no glob): B to F
   each add their own spec's name to the same line.
4. `src/hooks/use-controls.ts`: `dominantStick`, with its tests in
   `tests/use-controls.test.ts` and a line in
   `conventions/docs/controls.md` (the one conventions edit before F,
   with `npm run sync`).
5. `src/tv/focus/`: everything in "The Focus Engine".
   `src/testing/tv.ts` (`tvFocus`, `pressOnClock`), exported from
   `src/testing/index.ts`.
6. Tests: `tests/tv-focus-rules.test.ts`,
   `tests/tv-focus-engine.test.tsx`, `tests/tv-entry.test.ts`.
7. `src/tv/focus/focus.fixtures.tsx` (title `TV/Focus`): one story,
   Engine, of plain `Focusable` boxes: a rail, three rows of unequal
   length (one sideways-scrolling), a tab row over a grid, a button
   that opens a trap, and a button that removes the focused box.
   `e2e/tv-focus.spec.ts` drives it with `fakeGamepad` and with the
   keys: each rule seen in a browser, the ring's rectangle on the
   focused box, the three input modes, and axe in both themes.

**B. The screens' parts** (Roadmap 899): `src/tv/screens/`,
`styles/tv/screens.css`, `screens.fixtures.tsx` (title `TV/Screens`:
Shell, Shelves, Grid, Cards in both shapes with every slot, Rows,
Buttons, Hint bar in each input mode), `e2e/tv-screens.spec.ts` (the
rail's current section and A; Back's three cases; a tab chosen on A
only; a shelf's place and `onNearEnd`; an empty shelf skipped; widths
3840, 1920 and 1280).

**C. The overlays** (Roadmap 900): `src/tv/overlays/`,
`styles/tv/overlays.css`, `overlays.fixtures.tsx` (title
`TV/Overlays`: Menu, Menu with sub-pages, Dialog, Toast with Undo),
`e2e/tv-overlays.spec.ts` (opens on the right item; a sub-page and
back; nothing behind it moves; focus returns to the opener, or to its
neighbour when the opener was removed; a held A across opening
activates nothing; Undo by its action).

**D. Typing** (Roadmap 901): `src/tv/typing/`, `styles/tv/typing.css`,
`typing.fixtures.tsx` (title `TV/Typing`: Search layout in a page,
Full layout in a `TextEntry`), `e2e/tv-typing.spec.ts` (both layouts'
keys; Shift's three states; the symbols page keeps the cell; Back
deletes, then cancels; a physical key types; the look switches with the
input mode and keeps the text).
Settled since (Roadmap 978): the text box takes focus as it appears
(`engine.appear`), except on a page come back to whose saved item is
another one and hasn't had focus yet. There it does nothing, and the
page's restore lands on that item once the page is ready; nothing is
focused meanwhile (focus rule 8). A trap drawn on arrival still gives it
focus. It doesn't run `check()` first, which would take the last page's
item as lost and save a neighbour, and it runs once per mount and id, so
StrictMode's second effect doesn't take focus back after the restore.

**E. The player's chrome** (Roadmap 902): `src/tv/player/`,
`styles/tv/player.css`, `player.fixtures.tsx` (title `TV/Player`:
Chrome over a still stage, Seek bar with chapters and a segment),
`e2e/tv-player.spec.ts` on the fake clock (hides after 3.5 s; a press
or a mouse move brings it back; `hold` keeps it; `bump()`'s answer;
the seek bar's parts at given positions).

B to E's fixtures may use plain `Focusable` boxes for anything another
of those four PRs owns. The one line the four share is `testMatch` in
`playwright.harness.config.ts`, where each adds its spec's name: when
two of them meet there, keep both sides' names
(`docs/ARCHITECTURE.md` "Releasing").

**G. What the carry-over review adds** (Roadmap 908): everything in
"What the Carry-Over Review Adds", after A to E are merged. It adds to
each of their folders, so it runs alone. Fixtures: a story or a control
added to the `TV/…` fixture each piece belongs to.
`e2e/tv-additions.spec.ts` (Back through two levels; a failed page's
button takes focus; a row's count back after Back; the discard guard;
a toast's two lifetimes and a retired Undo; the controller toasts; the
text box's Enter and Escape and the grid's Escape; a toast clear of the
player's chrome), with `chapterStep` and `currentChapter` unit tested.

**F. The couch app, the guide and the release** (Roadmap 880), after G

1. `src/tv/app.fixtures.tsx` (title `TV/App`, story Evening): the whole
   mock app on a memory router, built only from the kit's exports, with
   made-up titles and drawn covers (no network). `e2e/tv-app.spec.ts`:
   the walks named under "Done Looks Like".
2. `conventions/docs/tv.md`: the guide, in `controls.md`'s shape (a
   table of parts, then a section each, then testing), with its section
   index (`npm run docs:index`). `conventions/AGENTS.md`: a "Couch
   Screens" section after "Controls", three or four lines pointing at
   it. A pointer from `controls.md`. `npm run sync`.
3. `docs/ARCHITECTURE.md`: `tv/` in the package's layout and the `/tv`
   entry among the exports. `docs/DEFERRED.md`: a row for each item
   under "Not Included" that has a revisit condition.
4. The version bump in `packages/ui-foundation/package.json` and
   `packages/backend-foundation/pyproject.toml` (a minor), and the
   `CHANGELOG.md` entry and table row ("None" for migration; what an
   app does: nothing unless it is a couch app).
5. Stop with the PR open and green. The developer drives
   `tv-app--evening` on the TV from `npm run harness`; the PR merges
   after that.

## Build

Opus · medium for all seven. The rules, the API and each part's props are
settled above, so a worker carries them out. If a step seems to need
more, the plan is missing something: bring it back here.

## Not Included

- **`useGridFocus` is not changed or retired.** A desk screen with one
  grid keeps using it. Revisit when Homebase's comics grid moves to the
  kit.
- **A lint rule keeping desk composites off couch screens.** Revisit
  when a second couch app exists.
- **Tab and Shift+Tab as a way through the items.** The arrows are the
  keyboard's way. Revisit if an app needs the kit's screens reachable
  by Tab alone.
- **A no-sign-in mode for a TV.** Zoop signs in once and raises
  `SESSION_TTL_DAYS`.
- **The resume card, the comic reader's page view and page strip, and
  a sign-in screen in the couch look**: the app's.
- **Key-repeat acceleration, wrap at edges, and hold-to-act.** Old Zoop
  has none and nobody asked.
- **Right-to-left layouts.**
- **Which button undoes.** The picked toast draws X beside Undo, and
  the picked inbox uses X for "Add to queue" on the same screen. The
  kit takes the action's name; Zoop's own plan (Roadmap 881) picks the
  button.
