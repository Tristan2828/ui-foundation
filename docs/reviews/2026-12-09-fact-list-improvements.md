# FactList: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`fact-list.tsx`, `fact-extras.tsx`,
`entity-view-facts.tsx`), the harness running, the conventions, the apps'
code (homebase's `main`, quick-jot, palm-datebook, the template), and
similar libraries (Mantine's List, Ant Design's List).

## Summary

FactList is used where it was meant to be: homebase draws 10 lists with it
on `main` (and EntityView draws about a dozen `list` facts), every one named
with `aria-label`. What it lacks shows in what the apps write around it. An
item is one block of words, so the two lists whose items have a second part
(a badge, a date, a note under the title) reach into its inner `<div>` with
`[&>div]:` selectors, and a list whose rows each have an Unlink button is a
hand-rolled `<ul>` instead. And it draws no links of its own: the `list`
fact draws `to` and `href` items with the fact's link look, but an app's own
box can't, so homebase wrote a `RecordLinks` wrapper (32 call sites) and
twelve copies of a `TITLE_LINK_CLASS` to draw them. A second line and an end
slot on `FactListItem` (I1) and items that draw their own link (I2) would
remove both; the rest is small: the empty state, a doc section, a guard.

## Ideas

### I1. An item's second line and its end: `meta` and `end` on `FactListItem`

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's views of a record on
  other records (a stance badge, the title, "as of" a date, a note under
  it), a "came up at" list (a title with a line under it), and an area's
  linked projects, items and prints (each row with Unlink at its end).
- **What it would do:** for the agent, a list whose items have more than a
  title takes props instead of layout. `meta` is a muted caption line under
  the item's words, inside the hanging indent; `end` is a slot at the
  item's end, on its first line (a small button, a badge, a status).
- **Evidence:** 2 of homebase's 10 FactLists pass a `className` that
  restyles the item's inner `<div>` (`[&>div]:flex [&>div]:flex-col
  [&>div]:gap-1`, `[&>div]:flex [&>div]:flex-wrap [&>div]:items-start
  [&>div]:gap-2`): the item's body is a plain block, so a title, a badge
  and a line under them need the app's own flex. Three lists of linked
  records in one view are hand-rolled `<ul>`s with no mark, because each
  row ends with an Unlink button. A "blocked by" list puts a status label
  after each title. Ant Design's List gives each item a meta block (title,
  description) and actions at its end, the same two parts.
- **Where:** `fact-list.tsx`; `EntityViewFactListItem` could take `meta`
  too, for the rail.
- **Contract:** additive (two optional props).
- **Direction:** `meta` in `type-caption text-muted-foreground` under the
  item's content, wrapping under itself; `end` aligned to the first line,
  never squeezing the words below their minimum. The two homebase lists
  drop their `[&>div]` classes. A `[&>div]` override on a package part is
  then worth a line in the conventions ("reaching into a part is a request
  for a prop").
- **Outcome:** #564

### I2. Items that draw their own link: `to`, `href` and `removed` on `FactListItem`

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's related-records boxes
  (`RecordLinks`, 32 call sites), a list of linked notes (6), a page's
  sub-pages and a "blocked by" list.
- **What it would do:** an app's own box of links looks exactly like the
  rail's `list` fact without the app choosing a link class: `to` an in-app
  link, `href` a link out (new tab, the external-link icon, "(opens in a
  new tab)"), `removed` the words muted and not a link, for a soft-deleted
  record still named on this one.
- **Evidence:** the `list` fact already draws items this way
  (`entity-view-facts.tsx`, its `LINK_CLASS`), but that class isn't
  exported and `FactListItem` takes only children, so homebase wrapped
  FactList in `RecordLinks` to do the same (by `to`, with a "deleted" look)
  and passes its own `TITLE_LINK_CLASS`, a constant defined twelve times
  across its modules and used in 86 files (cell pattern 16 tells every app
  to write one). #466 lists `entity-view-facts.tsx`'s link class among the
  links that rely on colour under Graphite and Silver: with items drawing
  their own links, the fix lands in the app's boxes too.
- **Where:** `fact-list.tsx`, sharing the link look with
  `entity-view-facts.tsx`.
- **Contract:** additive. Children stay for anything that isn't a link.
- **Direction:** the same three-way choice the `list` fact makes, moved
  into `FactListItem` so the fact draws through it; `removed` drawn as the
  package's page links draw a removed page. Then `RecordLinks` is
  FactList with props. Q2 asks whether the title-link look should go
  further than FactList.
- **Outcome:** #563

### I3. FactList says when it's empty: `emptyText`

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's views-on-records list and
  an area's linked projects, each writing its own "No … yet." line.
- **What it would do:** with no items, FactList shows the muted line it's
  given (or nothing, when an app returns null), so an app's own box has
  the same empty state the `list` fact gets from `emptyLabel` and Timeline
  from `emptyText`. Today an empty FactList is an empty `<ul>` that a
  screen reader still announces by its name.
- **Evidence:** both homebase boxes that can be empty write
  `<p className="text-sm text-muted-foreground">No … yet.</p>` before the
  list; `RecordLinks` returns null instead. Timeline owns its empty state
  ("It owns the empty state: never a blank").
- **Where:** `fact-list.tsx`.
- **Contract:** additive.
- **Direction:** an `emptyText` prop that renders the line in place of the
  `<ul>` when there are no children; the playbook's "required states"
  pointing at it for an app's own box.
- **Outcome:** #565

### I4. A FactList section in the conventions

- **Value:** medium. **Effort:** small. **Confidence:** medium (would be
  settled by an agent building a box of links from the docs alone).
- **Track:** design language (the conventions).
- **What it would do:** for the agent, one place that says when a box of
  several things is a FactList (linked records, a few tasks), when it's
  facts (labelled values) and when it's a table, with its props, its
  empty state and its link look. Today the only mention is one sentence in
  `design-language.md` ("Several items in one fact … never a bare stack of
  links"), and the props are in no doc.
- **Evidence:** besides the three Unlink lists of I1, homebase has two
  more lists of links hand-rolled as `<ul>` with no mark (linked guides,
  recent weekly checks), and five `<dl>` key/value blocks (Q1). The
  template has no FactList, so a fresh agent has no demo to copy.
- **Where:** `conventions/docs/design-language.md` (or the playbook's
  facts section), synced.
- **Contract:** additive (docs).
- **Direction:** a short section with the two shapes (icon items,
  bullets), the props, the empty state, and the "not a bare `<ul>` of
  links" rule with a reason; written after I1 to I3 if they're picked, so
  it describes them.
- **Outcome:** #566

### I5. A state on an item's mark

- **Value:** low. **Effort:** small. **Confidence:** low (one app's
  remark; would be settled by a second list that shows a state per item).
- **Track:** design language. Needs a look.
- **What it would do:** for the person, an item whose record has a state
  (done, blocked, removed) shows it at the mark: the mark in the state's
  tone, or a StatusMark in the mark's place, so a list of tasks reads at a
  glance without a word after each title.
- **Evidence:** homebase's "blocked by" list puts a status label after
  each title; its media module's doc notes that "an icon-only status fact
  would be a foundation request". Mantine's List lets each item replace
  the list's icon with its own, which is how a checklist shows done items.
- **Where:** `fact-list.tsx`, the tones in `design-language.md`.
- **Contract:** additive (an optional `tone` or `status` on the item).
- **Direction:** an options page with the mark tinted and the mark
  replaced by a StatusMark, in both themes and every palette, at 3:1.
- **Outcome:** #567

### I6. A lint rule for a bare list of links

- **Value:** low. **Effort:** medium. **Confidence:** low (false positives
  on menus and nav lists are likely; would be settled by running a draft
  rule over homebase).
- **Track:** design language (a guardrail).
- **What it would do:** for the agent, the conventions' "never a bare
  stack of links" caught by the package's ESLint config: a `<ul>` whose
  every `<li>` holds only a router `<Link>` or `<a>` is reported, with
  FactList as the fix.
- **Evidence:** five hand-rolled link lists in homebase (I4), each a rule
  the docs state in prose only.
- **Where:** `packages/ui-foundation/eslint/`.
- **Contract:** additive for the package; a new warning in apps.
- **Direction:** try it as a warning on homebase first and count the hits
  that are menus or nav; keep it only if they're few.
- **Outcome:** #568

### I7. A long list folds: `initial` and "Show All N"

- **Value:** low. **Effort:** small. **Confidence:** low (no list seen is
  long; would be settled by a record whose related list runs past ten).
- **Track:** structure, no app yet. Revisit when a record's list of
  related things is long enough that the rail or a box scrolls past it.
- **What it would do:** the first N items, then a "Show All N" button, as
  Timeline does, so a long list doesn't push the rest of the rail away.
- **Evidence:** Timeline already folds after five; nothing in the apps
  asks for it in a FactList yet.
- **Where:** `fact-list.tsx`.
- **Contract:** additive.
- **Direction:** Timeline's fold (the button, `aria-expanded`,
  `aria-controls`) reused, not a second one.
- **Outcome:** Not now

### I8. A hint on an app's own box: export `FactHint`

- **Value:** low. **Effort:** small. **Confidence:** low (nothing asks for
  it; would be settled by an app box beside facts that needs an "about"
  line).
- **Track:** structure, no app yet. Revisit when an app's own section
  wants the info button the rail's facts have.
- **What it would do:** `FactHint`, `FactAction` and `FactSwitch` are the
  rail's and KeyStats' internals; exported, an app's own box beside the
  facts could carry the same info button and touch-screen line.
- **Evidence:** none in the apps: homebase uses `hint` about eight times
  and `action` through two wrappers, all on EntityView's facts. Recorded so a later
  review doesn't propose it without a screen.
- **Where:** `fact-extras.tsx`, `index.ts`.
- **Contract:** additive.
- **Direction:** export as is, once a screen wants it.
- **Outcome:** Not now

## Questions for the Developer

- **Q1. Key/value blocks outside EntityView.** Homebase hand-rolls five
  `<dl>` blocks of labelled values where there's no EntityView to hold
  facts: a table row's expanded details (each value editable in place), a
  static spec card, a keyboard shortcuts legend, a phase panel and a
  notification's details. Drawing EntityView's facts outside EntityView (a
  `Facts` part) would be a new export across EntityView and KeyStats, so
  it's beyond this review. **Recommendation:** an `/improve-fable` look at
  "facts outside a record's view", with these five screens as the
  evidence. Fable · high.
- **Q2. One title-link look for every app.** Cell pattern 16 tells each app
  to define its own `TITLE_LINK_CLASS`; homebase has twelve copies, the
  package five more (`LINK_CLASS` in the facts, `ROW_LINK_CLASS` and
  `HEADER_LINK_CLASS` in WidgetCard, ModuleCard's and the bottom bar's), and #466 has to fix the hover-only
  underline in each. An exported look (a class constant or a `TitleLink`)
  would change DataTable's cell pattern, the facts and FactList at once.
  **Recommendation:** decide it with #466, since that issue's fix is the
  same lines; I2 doesn't wait on it. Fable · high.

## How This Was Done

- **Harness** on :6184: `app-factlist--links-box` at 800px and 375px, light
  (no palette) and dark under Graphite and Amber and Graphite and Silver;
  tabbed through its links from the keyboard. Nothing broke at either
  width; a long title wraps under itself after the icon as designed.
- **Package:** `fact-list.tsx`, `fact-extras.tsx`, the `list` and `count`
  facts in `entity-view-facts.tsx`, `e2e/fact-list.spec.ts`, the fixture.
- **Conventions:** `design-language.md` "Several items in one fact" (the
  only mention), the facts rail sections of `add-an-entity.md`.
- **Apps:** homebase's `main` (its checkout is on an older branch; `main`
  was read with `git show`), quick-jot, palm-datebook and the template:
  imports, props passed, wrappers (`RecordLinks`, a linked-notes list, a
  page list), hand-rolled `<ul>` and `<dl>` blocks, `className`
  overrides. Only homebase uses FactList; the template has none.
- **Libraries:** Mantine's List (a default icon per list, an item's own
  icon), Ant Design's List (an item's meta and its actions). Ideas only.
- **Queue checked:** no `DEFERRED.md` row, issue or earlier review covers
  FactList; #466 covers the fact's link class (I2, Q2).
- **Fault found on the way:** none in FactList. (EntityView's `count` fact
  draws a zero with a `to` as a link and doesn't use CountLink; that's in
  the CountLink review.)
