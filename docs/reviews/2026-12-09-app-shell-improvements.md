# AppShell (the Nav and the Phone's Bar): Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
AppShell is the size of an area; the developer chose an `/improve` scoped
to the nav and the phone's bottom bar (`app-shell.tsx`'s nav props,
`app-shell-nav.ts`, `app-shell-bottom-bar.tsx`). The search palette, the
page trail, the look menu, the version and page padding are left for an
`/improve-fable` review of the shell. Drawn from the package's code, the
harness running, `design-language.md` "The sidebar and the phone's bar",
the apps' code (homebase's `main`, quick-jot, palm-datebook, the template),
and similar shells (shadcn's sidebar blocks, Linear, Notion).

## Summary

Homebase uses nearly everything the nav offers (sections, children under
headings, counts, tiles, the bottom bar with Search), so the gaps are what
it built beside the shell. Its counts come from live queries, so it
rebuilds the whole nav tree each time a number changes (I1). On a phone
the bar's buttons are chosen by the person, per browser: 135 lines and a
settings page of homebase's own (I2), as its start page is (I3). It
re-types the nav's own guards because they aren't exported (I4). And the
package pads for a phone's notch and home bar in nine places that do
nothing, because no app's page (the template's included) asks to go edge
to edge (I5). quick-jot's tab strip on the bare frame is a shell of its
own, which Q1 asks about.

## Ideas

### I1. Counts by address: `navCounts`

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: homebase's sidebar and bar (unread
  news, new videos, records to fill in).
- **What it would do:** for the agent, live counts are a map from an
  entry's `to` to its count and `countLabel`, passed beside a nav that
  never changes; the shell puts each on its entry wherever it sits, a
  child included.
- **Evidence:** homebase's `useNavCounts` returns exactly that map, and
  its `withCounts` copies the nav tree to put the numbers on, at the top
  level and in sections only (a child's count would be missed). The nav
  is otherwise a constant.
- **Where:** `app-shell.tsx`, `app-shell-nav.ts`.
- **Contract:** additive (`count` on an entry still works).
- **Direction:** a `navCounts` prop merged by `to` (path match as the
  active entry is found); the docs' counts example moves onto it.
- **Outcome:** #632

### I2. The phone's bar chosen by the person

- **Value:** medium. **Effort:** medium. **Confidence:** medium (one app;
  would be settled by a second app with a bar, or by the developer
  wanting it in every app).
- **Track:** structure. The screen: homebase's settings page and its bar.
- **What it would do:** for the person, the bar's one to five buttons
  (pages, sections, Search) are theirs to pick and order on this device,
  from a setting next to the palette and rows pickers. For the agent, a
  `BottomBarSetting` part and the shell reading the choice, as it reads a
  device's palette.
- **Evidence:** homebase's `phone-bar.ts` (135 lines) lists every page and
  section as a choice, keeps the picked keys in local storage, drops
  what no longer exists, and feeds the shell through a store; its
  settings page has the editor. `PaletteSetting` and `RowsSetting` are
  the package's per-device settings already.
- **Where:** `app-shell-bottom-bar.tsx`, a setting beside
  `look-settings.tsx`, `design-language.md`.
- **Contract:** additive (`bottomBar` stays the default the person
  starts from).
- **Direction:** the choices derived from `nav` and `bottomBar`, kept per
  device under the app's key, the editor a list with order and a limit
  of five; homebase's version is the reference.
- **Outcome:** #633

### I3. A start page per device

- **Value:** low. **Effort:** medium. **Confidence:** low (one app's
  wish; would be settled by a second app that's opened on different
  devices for different jobs).
- **Track:** structure. The screen: homebase's settings page (the phone
  opens on to-do, the TV and laptop on Home).
- **What it would do:** for the person, the app opens on the page they
  picked for this device; a reload, Back and a restored tab still show
  where they were.
- **Evidence:** homebase's `start-page.ts` (76 lines) keeps the path per
  browser and redirects only on a plain navigation to `/` or a sign-in
  with nowhere to return, read from Navigation Timing, using the
  package's `navItems` and `navPathname`.
- **Where:** the shell's sign-in redirect and a setting beside the look
  settings.
- **Contract:** additive.
- **Direction:** against a second app, with homebase's rule (what counts
  as opening the app) as the spec.
- **Outcome:** `DEFERRED.md` row "A start page per device"

### I4. Export the nav's guards and child types

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screen: homebase's `nav.ts` and its phone bar.
- **What it would do:** for the agent, `isNavSection`, `isNavItemGroup`,
  `NavChild` and `NavItemGroup` come from the package, so an app walking
  its nav never re-types them.
- **Evidence:** `app-shell-nav.ts` defines all four; `index.ts` exports
  only `NavEntry`, `NavItem`, `NavSection`, `NavLook`, `BottomBarItem`,
  `navItems` and `navPathname`. Homebase writes its own `isSection`,
  `NavChild` and `isGroup` in `nav.ts`, and `'items' in entry` checks in
  its phone bar.
- **Where:** `index.ts`.
- **Contract:** additive.
- **Direction:** export them with a line in the nav docs.
- **Outcome:** #634

### I5. Edge to edge on a phone

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled on a real iPhone, in landscape and as a home-screen app, before
  and after).
- **Track:** design language (the shell's edges), with the template's
  page.
- **What it would do:** for the person on a phone with a notch or a home
  bar, the app fills the screen and its bars clear both, instead of the
  browser keeping the page inside a letterbox; a dark stage or the dark
  viewer reaches the edges in landscape.
- **Evidence:** the package pads for `env(safe-area-inset-*)` in nine
  places (the bottom bar and its padding, its sheet, two field sheets,
  FormDialog's bar, RecordDialog, SessionView, ImageViewer), and
  `timed-screens.md` says this needs `viewport-fit=cover`. No app sets
  it: the template's, homebase's and quick-jot's `index.html` all have
  `width=device-width, initial-scale=1.0` only, so every inset is zero.
- **Where:** the template's `index.html`; the shell's header and sidebar
  sheet (the top and side insets), checked with the existing ones.
- **Contract:** none for the package's API; apps copy one line from the
  template (an upgrade note).
- **Direction:** add `viewport-fit=cover` to the template, give the
  header and the sidebar's sheet their insets, and look at every fixture
  that pads with a simulated inset; then a line in the upgrade notes.
- **Outcome:** #631

## Questions for the Developer

- **Q1. A frame of open tabs?** quick-jot draws its own shell on
  `frame="bare"`: an 835-line workspace of open notes as tabs (drag to
  reorder, a context menu, keyboard switching), with Sign Out and the
  version in its own menus. palm-datebook also has its own root, built
  before the bare frame existed (it's on 4.92), which is now the bare
  frame's job. A tabbed frame in the package would be a new composite
  for one app. **Recommendation:** not now; look again when a second app
  wants records open side by side as tabs. Fable · high.

## How This Was Done

- **Scope:** the nav and the bottom bar only, by the developer's choice.
  Left for an `/improve-fable` review of the shell: the search palette,
  the page trail, the look menu, the version, page padding, the bare
  frame, and the props no app passes (`sidebarExtra`,
  `defaultSidebarOpen`, a bar item's `sheet`, an entry's `open`).
- **Harness** on :6184: `app-appshell--standard-tiles-counts` at laptop
  width, light; `app-appshell--bottom-bar-search` at 375px under Graphite
  and Amber (the bar's five items, their counts and spoken names read
  from the page: the pane's screenshots at that width came back blank).
- **Package:** `app-shell.tsx`'s nav props, `app-shell-nav.ts`'s exports,
  `app-shell-bottom-bar.tsx`, `index.ts`, the safe-area classes across
  `src/components/app/`.
- **Apps:** homebase's `main`: `App.tsx`'s shell, `nav.ts`,
  `nav-counts.ts`, `phone-bar.ts`, `start-page.ts`. quick-jot's bare
  frame and workspace. palm-datebook's own root and its findings. The
  template's `App.tsx`, `nav.ts` and `index.html`.
- **Libraries:** shadcn's sidebar blocks (an icon rail, an inset
  layout), Linear's and Notion's sidebars (counts on entries, a user's
  own pinned items). Ideas only.
- **Queue checked:** `DEFERRED.md`'s shell rows (the logo on the login
  screen, a failed logout's toast, the version's schema, records from a
  function only, the empty nav landmark on a phone) and the December
  review's axe sweep from the registry are left out.
- **Fault found on the way:** none in the nav or the bar. The inert
  insets (I5) are a gap between the docs and every app, not a bug in a
  part.
