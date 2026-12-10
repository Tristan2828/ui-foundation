# The Chart Family: Improvement Review

**Status:** `/improve` (Opus 5.5 · high) of `LineChart`, `MultiLineChart`,
`StackedAreaChart` and `MarkedScale` (with `lib/line-chart-layout.ts` and
`marked-scale-layout.ts`) at package 6.22.1, after 6.22.0 (MarkedScale) and
6.22.1 (LineChart's target label). Sources: the package's code, fixtures
and specs; the fixtures harness running; the apps' code (homebase,
quick-jot, palm-datebook, the template); shadcn/ui's charts, Tremor,
Mantine Charts and MUI X Charts, and the small charts in finance and
health apps.

## Summary

The four charts are used by one app, homebase: 8 LineCharts, 4
MultiLineCharts, 1 StackedAreaChart and 1 MarkedScale across about ten
screens. None was forked, and no app draws a chart of its own. Their
limit is what a sighted reader can get from them:

- **I1.** A line shows its shape, the first and last dates, and one marked
  point. Nothing else can be read off it, though the screen reader's table
  holds every value. Every homebase LineChart passes `mark` so at least
  one value shows. Reading a value at a point by pointer, touch and arrow
  keys would help most.
- **I2.** A light scale (a few y values, a few dates) would come next.
- **I3.** For the agent, the conventions have no "which chart" guide, and
  the playbook doesn't mention three of the four.
- **I4.** The one meter an app built itself was a bar that turns to the
  warning tone past a threshold. It reaches into shadcn's `Progress` to do
  it.

## Ideas

### I1. Read a value off the line

- **Value:** high. **Effort:** medium. **Confidence:** high.
- **Track:** structure, with a look. App screen: homebase's price,
  balance, net worth and weekly check-in charts (12 line charts on about
  eight screens).
- **What it would do:** hovering, touching and dragging, or arrowing
  through the chart, shows a rule at the nearest point and its value and
  date on the plot's plate. A MultiLineChart shows every series at that x,
  a StackedAreaChart every band and the total. It is announced politely
  for a screen reader. Escape or leaving puts the marked point back. This
  is for the person using the app: a value in the middle of a line is no
  longer only in the hidden table.
- **Evidence:**
  - The plot has no way in (`line-chart.tsx`): x labels at the first and
    last point only, no y labels, and one `mark`.
  - All 6 directly read homebase LineCharts pass `mark` (`last` on 5,
    `min` on 1), and 4 pass a `height`.
  - In the harness (`app/LineChart` Default, 1280px, dark, Green) the
    line's dip mid-month can't be read.
  - shadcn's charts make the chart one Tab stop whose arrow keys step a
    tooltip. Finance apps scrub with a finger.
- **Where:** the three line-based charts, with the reading shared in
  `line-chart-layout.ts`.
- **Contract:** additive (behaviour). An option to turn it off for a
  chart that is decoration.
- **Direction:** one Tab stop per chart, Left and Right by point, Home and
  End. The readout uses `formatX`/`formatY`. On touch it follows the
  finger and stays where it lifts. Needs a look: the rule, the readout's
  place.
- **Outcome:** #576.

### I2. A light scale

- **Value:** medium. **Effort:** medium. **Confidence:** medium. It's
  settled by whether I1 alone answers "how much", which can be asked once
  I1 is in the hands of the app.
- **Track:** design language (how a chart reads at a glance). App screen:
  the same homebase charts.
- **What it would do:** two or three y values at round numbers with faint
  rules (as `levels` already draws its named steps), and a date or two
  between the ends on a wide chart. This is for the person using the app:
  how big a change is shows without pointing at it.
- **Evidence:** `levels` (the confidence steps) already names its rows
  down the plot's left with a faint rule at each. A numeric chart has
  nothing there. shadcn, Mantine and MUI X draw axes by default and let a
  small chart hide them.
- **Where:** the line-based charts and `line-chart-layout.ts` (nice
  numbers).
- **Contract:** additive: on by default would change every chart's look;
  a prop keeps today's.
- **Direction:** needs a look: on by default, or a prop, decided on the
  options page.
- **Outcome:** Not now.

### I3. Which chart: a guide for the agent

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure (conventions). App screen: homebase's charts were
  chosen from `design-language.md`'s sections, read one by one.
- **What it would do:** a short table in `design-language.md`, ahead of
  the four sections: a value over time, several over time, parts of a
  whole over time, one value against named points, done of total
  (`ProgressRing`). Each row says when to use it, what not to use, and the
  props a page always sets (`formatX`, `formatY`, `height` in a card). The
  record-page step in `add-an-entity.md` then names LineChart beside
  `MarkedScale`. This is for the agent: one place to choose from.
- **Evidence:** `add-an-entity.md:719` names `MarkedScale` only. LineChart,
  MultiLineChart and StackedAreaChart are not in the playbook. The design
  language has a section for each (lines 1207, 1261, 1297, 1591), with
  cross-links on MarkedScale's only.
- **Where:** the conventions and playbook.
- **Contract:** additive (docs).
- **Direction:** a table and one line in the playbook, linking the
  sections rather than repeating them.
- **Outcome:** #577.

### I4. A bar that turns to a tone past a threshold

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's
  settled by whether the tone belongs on `Progress` or on a MarkedScale
  variant with a filled track.
- **Track:** design language (a tone on a primitive). App screen:
  homebase's hub, a card showing how full something is.
- **What it would do:** `Progress` takes a `tone` (and optionally
  thresholds: warning at 90%, destructive at 100%), drawn in the semantic
  tones with contrast checked in both themes. This is for the agent: no
  reaching into a primitive's parts. It is also for the person using the
  app: a nearly-full bar reads as one.
- **Evidence:** a homebase hub card turns its bar to the warning tone by
  overriding `[&_[data-slot=progress-indicator]]:bg-warning`, a class
  that reaches into shadcn's part. `components/ui/progress.tsx` has no
  tone or variant. MarkedScale draws its band in `primary` only, and
  `ProgressRing` turns `success-text` when complete.
- **Where:** `components/ui/progress.tsx` (the package's copy), the
  design language's tones.
- **Contract:** additive (a variant).
- **Direction:** tones as `Badge`'s are named. The fixtures in both themes
  and every palette, with axe's contrast. Needs a look.
- **Outcome:** Not now.

### I5. A chart's error state

- **Value:** low. **Effort:** small. **Confidence:** medium. It's settled
  by reading how homebase shows a failed history query around its charts.
- **Track:** structure. App screen: homebase's chart pages, where the
  page owns the query.
- **What it would do:** `error` and `onRetry` on each chart, drawing
  ErrorState's compact form at the chart's height. The charts then have
  all four required states, as WidgetCard and Board do.
- **Evidence:** each chart's header lists loading, empty, one point and
  the chart, with no error. `AGENTS.md`'s required states ask every data
  view for all four. homebase passes `isLoading` on 2 of 6 LineCharts and
  3 of 4 MultiLineCharts, and handles a failure outside the chart.
- **Where:** the four charts (MarkedScale takes a value, not a query, so
  it's left out).
- **Contract:** additive.
- **Direction:** the compact ErrorState at `height`, as WidgetCard does in
  a card.
- **Outcome:** Not now.

### I6. A sparkline (Fable · high, see Q1)

- **Value:** medium. **Effort:** medium. **Confidence:** low. It's settled
  by an app's screen that wants a trend beside a number.
- **Track:** structure. No app yet. It would come on when a KeyStats
  strip, an overview tile or a table column wants a number's recent trend.
- **What it would do:** a tiny line with no labels, about a line of text
  tall, named in words ("up 4% over 30 days") for a screen reader.
- **Evidence:** Tremor, Mantine and MUI X all have one. homebase's
  overviews and hub show numbers with a `line` of words and no trend. The
  queue's "Hub page composites" row asks for a trend on a stat, and this
  is one way to draw it.
- **Where:** a new chart beside LineChart, sharing its layout.
- **Contract:** additive (a new export).
- **Direction:** see Q1.
- **Outcome:** Not now (Q1 unanswered).

### I7. A bar chart, or a ranked list of bars (Fable · high, see Q1)

- **Value:** low. **Effort:** medium. **Confidence:** low.
- **Track:** structure. No app yet. It would come on when an app compares
  amounts by category (a month's spending by kind, time by project).
- **What it would do:** horizontal bars ranked, each with its label and
  value. This is the most common chart the family lacks.
- **Evidence:** Tremor's ranked bar list and Mantine's bar chart. No app
  draws bars today: no hand-made SVG, and no bars from a chart library.
- **Where:** a new chart.
- **Contract:** additive (a new export).
- **Direction:** see Q1.
- **Outcome:** Not now (Q1 unanswered).

### I8. Several reference lines, and a marked moment

- **Value:** low. **Effort:** small. **Confidence:** low.
- **Track:** structure. No app yet. It would come on when a chart needs a
  second threshold, or a vertical "this changed here".
- **What it would do:** `target` becomes one of a list of horizontal
  references, each with its label. A vertical marker names a moment on x
  (a change of plan). Both are in the summary and table.
- **Evidence:** Mantine's reference lines take a y or an x. homebase
  passes `target` on 2 LineCharts and 1 MultiLineChart, one each.
- **Where:** the line-based charts.
- **Contract:** additive (a new prop beside `target`).
- **Direction:** record only. The label placing of 6.22.1 (`labelPlaces`)
  would have to handle more than one.
- **Outcome:** Not now.

### I9. Coloured zones on a MarkedScale

- **Value:** low. **Effort:** small. **Confidence:** low. It's settled by
  a second MarkedScale use.
- **Track:** design language. App screen: homebase's one MarkedScale, a
  reading against its thresholds.
- **What it would do:** spans of the track drawn in tones (under a mark in
  the warning tone, between two in the success tone) as well as the one
  outlined band.
- **Evidence:** Tremor's category bar colours each segment of the scale.
  MarkedScale's band is one outline in `primary`. Its open looks are in
  `BLOCKERS.md`, and this would be another.
- **Where:** `MarkedScale`.
- **Contract:** additive.
- **Direction:** needs a look. Wait for a second use.
- **Outcome:** Not now.

### I10. A legend that hides a series

- **Value:** low. **Effort:** small. **Confidence:** low.
- **Track:** structure. No app yet.
- **What it would do:** a click on a legend entry of a MultiLineChart (or
  a band of a StackedAreaChart) hides or shows it. The y range follows.
- **Evidence:** most chart libraries do it. homebase's multi-line charts
  have two to four series, which are readable together.
- **Where:** MultiLineChart, StackedAreaChart.
- **Contract:** additive.
- **Direction:** record only.
- **Outcome:** Not now.

## Questions for the Developer

- **Q1. New chart types before an app asks (I6, I7)?** Each is a new
  composite, and the direction says structure waits for a screen.
  **Recommendation:** record both in `DEFERRED.md` with the screen that
  would bring them on. Fold the sparkline into the "Hub page composites"
  row, since a trend on a stat is what that row waits for. Not answered
  (2026-12-09): I6 and I7 weren't picked, so nothing was recorded.

## How This Was Done

- **Code and docs:** the four charts' files (their headers, props and
  states), `line-chart-layout.ts`'s exports, and `progress.tsx`. The four
  sections of `design-language.md`, and `add-an-entity.md:719`. The
  CHANGELOG from 4.34.0 to 6.22.1, with 6.22.0 and 6.22.1 in full. The
  specs (`line-chart.spec.ts`, `stacked-area-chart.spec.ts`,
  `marked-scale.spec.ts`) and unit tests. `BLOCKERS.md`'s MarkedScale
  looks. Issues #238, #324 and #467.
- **Harness** (on :6183): `app/LineChart` Default at 1280px (dark, Green),
  and `app/MultiLineChart` Default at 1280px (dark, Silver). Silver's
  lines stay apart, since these charts draw in text tones, not the
  `--chart-*` greys #467 is about. The template has no chart, so it wasn't
  run for these.
- **Apps** (origin/main of each):
  - **LineChart** (8 uses in 5 files): every one passes `label`, `points`,
    `mark` and `formatX`. `formatY` is on 5, `height` on 4, `target`,
    `isLoading` and `emptyMessage` on 2, and `levels` and a `className` on
    1. No app passes `projection`.
  - **MultiLineChart** (4 uses): `height`, `formatX` and `formatY` on all
    4, and `target` on 1.
  - **StackedAreaChart** (1 use): no `category`.
  - **MarkedScale** (1 use): every prop but `className`.
  - No wrappers, only per-page series builders. One `Progress` with a
    threshold tone forced by a class (I4).
  
  quick-jot, palm-datebook and the template draw no charts: their only SVG
  is icons.
- **Libraries** (ideas only): shadcn/ui's charts (a keyboard-reachable
  tooltip), Tremor (spark charts, ranked bar lists, category bars),
  Mantine Charts (reference lines, sparkline), MUI X Charts (axis
  highlight, gauge), and finance apps' finger scrub.
- **Left out**, already queued in the December plan's step 15 and its
  findings:
  - chart labels that look like dates placed as dates;
  - a non-finite y blanking a chart;
  - MultiLineChart's target label lacking 6.22.1's fix;
  - #467's grey `--chart-*` series under Silver.
  
  A time-range switch (30 days, a year) is left out too: it is the page's
  filter, not the chart's, and no app built one.
- **Faults found on the way:** none beyond those already queued.
