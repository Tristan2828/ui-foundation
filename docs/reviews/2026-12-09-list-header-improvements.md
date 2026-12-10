# ListHeader: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Drawn from the
package's code (`list-header.tsx`, DataTable's `pageHeader`), the
conventions (`add-an-entity.md`, `cell-patterns.md` §25,
`design-language.md` "ListHeader"), the fixtures harness running, the
three apps' code and the template, and similar apps (Linear, Notion).

## Summary

ListHeader does its job: homebase's 60 list headers are all ListHeader,
with no wrapper and no fork. The gaps are around it. The entity playbook
never names it, so the two lists built outside homebase drew their own
title and New button (quick-jot's two lists and the template's Widgets
list). And not one homebase header shows its count, although the list
standard puts the count beside the title. Naming ListHeader in the
playbook's list step (I1) and letting a framed table hand it its total
(I2) would make the next app's headers right without anyone remembering.
On a phone the title row breaks into two lines (I3).

## Ideas

### I1. The Playbook's List Step Names ListHeader

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure (the conventions). The next app's list screens need
  it, as quick-jot's did.
- **What it would do:** for the agent building a list, the list step in
  `add-an-entity.md` says to put a `ListHeader` in the framed table's
  `pageHeader`, with `newAction`, the count and `deleted`. Today an agent
  following the playbook never meets it.
- **Evidence:**
  - `add-an-entity.md` doesn't mention `ListHeader` or `pageHeader`. It
    appears only in `cell-patterns.md` §25 and `design-language.md`.
  - quick-jot's `notes-table.tsx` and `snippets-table.tsx` draw their own
    title, New button and search box above DataTable.
  - The template's Widgets list draws its own `<h1>` (`widgets-table.tsx`
    line 220), so a playbook that says "copy the demo" copies that too.
- **Where:** the conventions (`add-an-entity.md`'s list file step).
- **Contract:** additive (a doc section).
- **Direction:** one paragraph and a snippet in the list step, pointing to
  cell pattern 25. The template's header follows when its list is next
  touched (`DEFERRED.md`, "The template's Widgets list still draws its
  own toolbar").
- **Outcome:** #611.

### I2. A Framed Table Hands Its Header the Count

- **Value:** medium. **Effort:** small. **Confidence:** medium. Whether
  homebase left the count out on purpose would settle it.
- **Track:** structure. Homebase's 60 list headers need it.
- **What it would do:** for the person, the list's count beside its title,
  as the list standard draws it. For the agent, no `count={total}` to
  remember: a `ListHeader` in DataTable's `pageHeader` takes the table's
  `total` unless it is given a `count`.
- **Evidence:**
  - homebase passes `count` on none of its 60 ListHeaders. 56 of them sit
    in a framed table's `pageHeader`, where the total is right there.
  - The package's own docs example writes `count={total}` (cell-patterns
    §25), and the framed fixture shows "Houseplants 7".
- **Where:** ListHeader and DataTable's `pageHeader`.
- **Contract:** additive. It changes what an app that passes no `count`
  sees, so note it in the CHANGELOG. `count={null}` (or a flag) turns it
  off.
- **Direction:** the count is the list's total for its current filters,
  the same number as the pager's "of N".
- **Outcome:** #612.

### I3. The Title Row Holds Together on a Phone

- **Value:** medium. **Effort:** small. **Confidence:** medium.
- **Track:** design language.
- **What it would do:** for the person on a phone, the title, ⋯ and New
  stay on one row. At 375px a ten-letter title with a count pushes ⋯ and
  New onto a second line, right-aligned under the title.
- **Evidence:** the harness's `app/ListHeader` Siblings fixture
  ("Houseplants 12") at 375px, light and dark, Periwinkle and Amber; the
  framed DataTable fixture does the same. Shorter titles ("Feeds",
  "Books") fit.
- **Where:** ListHeader.
- **Contract:** additive.
- **Direction:** at phone width, New can shrink to its icon (its label
  staying its accessible name), or the title can be allowed to wrap
  before the buttons do. Needs a look.
- **Outcome:** #613.

### I4. The Siblings Switch Fades at Its Edge

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** design language.
- **What it would do:** on a phone, the sibling lists switch shows there
  is more by fading at its edge, as EntityView's tabs have since 6.19.0.
  Today it shows a scrollbar line under it.
- **Evidence:** the Siblings fixture at 375px, where the third sibling is
  cut at the edge with a scrollbar under the row.
- **Where:** ListHeader's `siblings`. It should use the same fade
  EntityView's tabs use.
- **Contract:** additive.
- **Direction:** one fade for every sideways-scrolling row of pills or
  tabs.
- **Outcome:** Not now.

### I5. A Key for New

- **Value:** low. **Effort:** small. **Confidence:** low. Nobody has asked
  for it.
- **Track:** structure. No app yet. It would come on when an app's person
  adds records from the keyboard often.
- **What it would do:** for the person, one key (for example `N`) presses
  the list's New, shown as a hint in its tooltip. Similar apps make
  "create" a single key.
- **Evidence:** in the harness, reaching New takes a Tab past every
  sibling and the ⋯ button. The keys layer (6.21.0) is there to build on.
- **Where:** ListHeader.
- **Contract:** additive.
- **Direction:** off inside text fields, and named in the app's controls
  legend.
- **Outcome:** Not now.

### Already Queued, Left Out

- **Show Deleted wired through five props:** the `deleted` prop's wiring
  in 22 homebase lists is the DataTable review's I3 (#599).
- **The template's own header:** `DEFERRED.md`, "The template's Widgets
  list still draws its own toolbar" covers that list's next rework.

## Questions for the Developer

None.

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/ListHeader` Siblings and Secondary Action, and the framed
    `app/DataTable tools` fixtures;
  - at 1366px and 375px, light and dark, on the Periwinkle, Amber and
    Green palettes;
  - with the mouse and the keyboard.
- **Apps:**
  - homebase: 60 ListHeaders in 59 files, every prop counted. Never
    passed: `count` and `className`.
  - quick-jot: its two hand-drawn list headers.
  - palm-datebook has no list page.
- **Template:** `widgets-table.tsx`, read.
- **Similar apps** (ideas only):
  - Linear: a single key to create, and the count beside the view's name.
  - Notion: a database's title row on a phone.
- **Faults found:** none.
