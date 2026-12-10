# WidgetCard and OverviewPage: Improvement Review

**Status:** `/improve` (Opus 5.5 · high) of the hub's cards and a module's
overview: `WidgetCard`, `WidgetCardGroup`, `WidgetList` and
`WidgetListItem` (`widget-card.tsx`), `OverviewPage` (`overview-page.tsx`),
and `WidgetLayoutSheet` with `useWidgetLayout` (`widget-layout-sheet.tsx`,
`hooks/use-widget-layout.ts`), at package 6.22.1. Sources: the package's
code, fixtures and specs; the fixtures harness running; the apps' code
(homebase, quick-jot, palm-datebook, the template); dashboard cards in
shadcn/ui's blocks, Tremor, Mantine, Ant Design, Grafana and Home
Assistant.

## Summary

One app uses these parts: homebase's hub (13 WidgetCards in 7 files, a
WidgetCardGroup and the Customize sheet) and three module overview pages.
It forked none of them. What it does is repeat itself. Every one of the 13
cards passes the same twelve props, four of them wiring a query to the
card's states (`isLoading`, `error`, `onRetry`, `isEmpty`) and three wiring
its folding (`collapsible`, `id`, `storageKey`). The hub's grid is a long
arbitrary class copied from the design language. So the biggest gains are
for the agent building a hub:

- a card that takes its query and works its states out (**I1**);
- folding and its key set once on the group (**I2**);
- the grid as a part, not a class to copy (**I3**).

For the person using an overview, a part with no headline value draws a
tile with only its title. One of the three overviews has five such tiles
out of six (**I4**).

## Ideas

### I1. A card takes its query (Fable · high for the wider version, see Q1)

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. App screen: homebase's hub (13 cards) and its
  three overviews (17 parts).
- **What it would do:** `WidgetCard` (and `OverviewPart`) would accept the
  TanStack query the card shows, and work out loading, error and Retry
  from it. Empty would come from the data with a default (an empty `items`
  array) or an `isEmpty(data)`. This is for the agent building a hub: four
  props become one, and a card can't forget its Retry.
- **Evidence:** all 13 hub cards pass `isLoading`, `error`, `onRetry` and
  `isEmpty` from one query, in the same shape as the design language's
  example (`isEmpty={data?.items.length === 0}`, line ~1003). The
  overviews pass `isLoading`/`error`/`onRetry` per part. Nothing in the
  package maps a query to the four states today. Each composite takes the
  flags separately.
- **Where:** the `WidgetCard` composite and `OverviewPart`. The same idea
  for DataTable, EntityView, Board and the charts is Q1.
- **Contract:** additive: an optional `query`. The flags stay and win
  when given.
- **Direction:** a small `QueryState` type (`isLoading`, `error`,
  `refetch`, `data`) that the gateway's query results already satisfy, so
  the package doesn't depend on TanStack's types. `isEmpty` defaults from
  `data.items`.
- **Outcome:** #554; the wider change (Q1) is `DEFERRED.md`'s "Only WidgetCard takes a query".

### I2. Folding set once for the whole hub

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. App screen: homebase's hub.
- **What it would do:** `WidgetCardGroup` would take the hub's key
  (`"homebase:hub"`). Every card in it is then collapsible and remembered
  under `<key>.<id>` without its own `collapsible` and `storageKey`. This
  is for the agent: two props off every card, and no key typed by hand
  that could collide.
- **Evidence:** all 13 cards pass `collapsible`, `id` and a `storageKey`
  of the form `homebase:hub.<id>`. `useWidgetLayout` already holds the
  hub's key (`useWidgetLayout('homebase:hub', ids)`), and the group holds
  the cards. Today the accordion takes over folding below the breakpoint,
  and above it each card keeps its own.
- **Where:** `WidgetCardGroup`.
- **Contract:** additive: an optional `storageKey` on the group. A card's
  own props still win.
- **Direction:** the group's key also remembers the accordion's open card,
  which `DEFERRED.md`'s "A hub's card order follows the device" row says
  isn't remembered at all. Fold that half of the row in here.
- **Outcome:** #556 (the open-card half of `DEFERRED.md`'s "A hub's card order follows the device" row now points to it).

### I3. The hub's grid as a part

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** design language (the grid's spacing and minimum width) with a
  structure prop. App screen: homebase's hub.
- **What it would do:** `WidgetCardGroup` draws the hub's grid by default
  (or with `layout="grid"`), at the design language's card width. This is
  for the agent: no
  `grid-cols-[repeat(auto-fill,minmax(min(100%,--spacing(72)),1fr))]` to
  copy, and the card width becomes a token that can change in one place.
- **Evidence:** homebase's `hub-page.tsx` passes exactly that class to
  `WidgetCardGroup`. `design-language.md`'s hub section (lines ~995 and
  ~1081) gives the same class to copy, and says the group's `className`
  "is the grid". OverviewPage draws its own tile grid (170px minimum)
  internally.
- **Where:** `WidgetCardGroup`, `theme.css` (a hub card width), and
  `design-language.md`.
- **Contract:** additive if it is opt-in (`layout="grid"`). Breaking if it
  becomes the default, since a group with its own grid class would get two.
- **Direction:** opt-in now. The docs' example uses it.
- **Outcome:** #557.

### I4. A tile with no headline still says something

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's
  settled by looking at the three overviews at 1280px with their real
  parts.
- **Track:** design language (the tile's anatomy). App screen: homebase's
  media overview (1 of 6 parts has a `value`).
- **What it would do:** a tile whose part has no `value` shows its `line`
  (cut to one line) where the value would be, rather than only its title.
  This is for the person using the overview: every tile says what's there,
  and the row of tiles keeps one height.
- **Evidence:** `PartTile` (`overview-page.tsx` ~276) draws `value` only
  when given, so a part with none is an icon and a title. In homebase, 1
  of the media overview's 6 parts has a value. Finance has 6 of 6 and the
  third overview 5 of 5. All three pass `line` on every part.
- **Where:** `OverviewPage`'s tile.
- **Contract:** additive (a look change for tiles with no value).
- **Direction:** needs a look: the line in the tile's value slot, or a
  quieter style under the title.
- **Outcome:** #558.

### I5. Hubs and overviews in the plan template

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure (conventions). App screen: homebase's three
  overviews were built from the design language alone.
- **What it would do:** `entity-plan-template.md` gets a module-level
  line ("Overview: yes, parts: …; hub widget: …"), and `add-an-entity.md`
  a short step pointing at `OverviewPage` and `WidgetCard` with the
  standard's rule (a module with three or more lists gets an overview).
  This is for the agent: when to build one stops being a guess.
- **Evidence:** the overview standard lives in `design-language.md`
  (lines 1805–1870), and the hub in its widget cards section.
  `entity-plan-template.md` mentions neither, and `add-an-entity.md` names
  WidgetCard once (the session check).
- **Where:** the conventions and playbook.
- **Contract:** additive (docs).
- **Direction:** one line in the plan template and one step that links to
  the design language, not a copy of it.
- **Outcome:** Not now.

### I6. `to` and `link` can't both be passed

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure (a guardrail).
- **What it would do:** `WidgetCardProps` types `to` (the title as the
  link, the overview standard's way) and `link` (a header link) as either
  one or the other, as its docs already say ("Use it in place of `link`,
  not beside it").
- **Evidence:** the rule is prose in the prop's comment. homebase's hub
  cards pass `link` on 10 cards and `to` on none, so the hub predates the
  standard's single link. That is the app's call, but the type would tell
  an agent which one to use.
- **Where:** `WidgetCard`.
- **Contract:** breaking for an app that passes both. None does today, so
  it could ride the next major.
- **Direction:** a discriminated union, with a lint message naming the
  standard.
- **Outcome:** `DEFERRED.md`, "WidgetCard's `to` and `link` can both be passed" (for the next major).

### I7. A card's own menu: Refresh, Hide

- **Value:** low. **Effort:** medium. **Confidence:** low. It's settled
  by whether people hide cards from the Customize sheet often enough to
  want it closer.
- **Track:** structure. No app yet.
- **What it would do:** a ⋯ in a card's header with Refresh (refetch the
  query; with I1, free) and Hide (the layout's hidden list). This is for
  the person using the hub.
- **Evidence:** Grafana's panels and Ant Design's card `extra` slot.
  homebase uses Customize for hiding and has no Refresh. `freshness` is
  passed on no hub card.
- **Where:** `WidgetCard`, with `useWidgetLayout`.
- **Contract:** additive.
- **Direction:** record only.
- **Outcome:** Not now.

### I8. Card sizes in Customize

- **Value:** low. **Effort:** medium. **Confidence:** low.
- **Track:** structure. No app yet. It would come on when a hub card holds
  a chart or a table that wants two columns.
- **What it would do:** a card can span one or two grid columns, chosen in
  the Customize sheet and kept with the order.
- **Evidence:** Grafana, Home Assistant and Notion let a card be wider.
  `SavedWidgetLayout` holds `order` and `hidden` only.
- **Where:** `useWidgetLayout`, `WidgetLayoutSheet`, the grid (I3).
- **Contract:** additive (a new field in the saved layout, merged as
  today's fields are).
- **Direction:** record only. Needs a look.
- **Outcome:** `DEFERRED.md`, "Customize can't make a card wider".

## Questions for the Developer

- **Q1. Should every composite with the four states take a query (I1)?**
  WidgetCard is where the repetition is clearest (13 cards). DataTable,
  EntityView, Board and the charts take the same flags. homebase's task
  board even merges five queries into one set. Taking a query everywhere
  would change how every app's screens wire their data, across several
  composites. **Recommendation:** do it on WidgetCard and OverviewPart
  first (I1). Look at the others once that shape has been used, since
  Board's per-column states (the Board review's I1) would want a query
  per column. **The developer agreed** (2026-12-09): I1 is
  #554, and the wider change is a `DEFERRED.md` row.

## How This Was Done

- **Code and docs:** `widget-card.tsx` (its header and every prop),
  `overview-page.tsx` (in full), `widget-layout-sheet.tsx` and
  `use-widget-layout.ts` (their headers and types). The hub and overview
  sections of `design-language.md` (lines 987–1083, 1805–1870) and
  `AGENTS.md`'s line on hub widgets. The CHANGELOG entries from 3.30.0 to
  4.147.0. The specs (`widget-card.spec.ts`, `widget-hub.spec.ts`,
  `overview-page.spec.ts`, `overview-links.spec.ts`) and unit tests
  (`overview-page.test.tsx`, `use-widget-layout.test.ts`). `DEFERRED.md`,
  `REVIEW-2026-12.md`, issues #121, #211, #224, #233, #248 and #466.
- **Harness** (on :6183): `app/OverviewPage` Default at 1280px (dark,
  Silver) and `app/WidgetCard` Default at 1280px (light, no palette). The
  specs already cover the phone accordion and the Customize sheet's keys.
  The template has no hub or overview, so it wasn't run for these.
- **Apps** (origin/main of each). homebase:
  - WidgetCard: 13 uses in 7 files under `routes/hub/`. All pass `title`,
    `icon`, `collapsible`, `id`, `storageKey`, `summary`, `isLoading`,
    `error`, `onRetry`, `isEmpty`, `emptyMessage` and `skeletonRows`, and
    12 pass `emptySummary`. `link` is on 10, `value` on 2, `line` and
    `empty` on 1 each. `to`, `freshness`, `headingLevel`,
    `defaultCollapsed` and `className` are on none.
  - WidgetCardGroup: `accordion="mobile"` and the grid class.
  - The Customize sheet: `layout`, `titles`, `title` and `description`
    only.
  - OverviewPage: three module overviews, with `title`, `parts` and
    `needs` only (`stats`, `actions`, `links` and `defaultOpen` are
    unused).
  - Each hub widget is a small local component around WidgetCard that
    fetches its data, which is the pattern the design language shows.
  - One hub card draws a shadcn `Progress` and turns it to the warning
    tone past a threshold by reaching into `[data-slot=progress-indicator]`.
    That belongs to the charts review, as the scale-and-meter family.
  
  quick-jot, palm-datebook and the template use none of these and have no
  hub of their own.
- **Libraries** (ideas only): Tremor (delta badges, spark charts in KPI
  cards, trackers), Ant Design (Statistic, card `extra` and tabs), Mantine
  (stats groups), shadcn/ui's dashboard blocks, Grafana and Home Assistant
  (edit mode, card sizes, per-card refresh and time range).
- **Left out:**
  - a trend or tone on a card's number, already the queue's "Hub page
    composites" row;
  - the order following the person between devices, the queue's "A hub's
    card order follows the device" row (I2 folds in its open-card half);
  - two tabs overwriting each other's layout, in `REVIEW-2026-12.md`;
  - a sparkline in a card or tile, which is in the charts review;
  - tabs inside a card and a per-card time range, which have no app need
    and nothing that suggests one.
- **Faults found on the way:** `DEFERRED.md`'s "Hub page composites" row
  still says WidgetCard is "lists only". Since 4.89 it has `value`,
  `line` and `freshness`, so the row's description is out of date.
  Its revisit condition still stands.
