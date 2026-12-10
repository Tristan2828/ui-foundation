# CountLink: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`count-link.tsx`, `entity-view-facts.tsx`,
`use-table-url-state.ts`), the harness running, cell pattern 20, the apps'
code (homebase's `main` and its backend, quick-jot, palm-datebook, the
template), and similar tables (Airtable's and Linear's counts of linked
records).

## Summary

CountLink is small and used as designed: homebase has 12 count columns
built on it (14 cells with its `OpenTasksCell` wrapper), all passing
`count`, `to` and `label`. What it leaves to each cell is where the cells
go wrong or repeat themselves. The biggest: a count's link can open a list
that doesn't show what was counted. A list's default view applies only at
its plain address, so `/tasks?categoryIds=3` lists every task in the row,
finished ones too, while the cell counts open ones; homebase's three
open-task columns do exactly that, though their comment says the two
agree (I1). Next, 11 of the 12 cells pluralise their own label, through
nine local `plural` helpers (I2), and on a phone the link is the digit
alone, 8 by 18 pixels (I3). A backend helper for the counted subquery
(I4) would take the rest of cell pattern 20's prose off each router.

## Ideas

### I1. The link opens what was counted

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's open-task columns on
  three lists (categories, requirements, triggers), and any count of a
  list that has a default view.
- **What it would do:** for the person, the number and the list it opens
  always agree. For the agent, the cell can't build a link that silently
  drops the list's default narrowing.
- **Evidence:** `readFilterState` uses a list's default view only when the
  URL names no filter, so a count link (which always names one) opens the
  list with none of the default's filters. Homebase's task list opens on
  a "Doing" view whose status filter is its default; `OpenTasksCell` links
  to `/tasks?<filter>=<id>` with no status, its comment saying "the list's
  default Status filter is the same open statuses, so the number and the
  list agree", and the tasks API returns every status when none is sent.
  Cell pattern 20 only says "prefer putting it in the link too".
- **Where:** cell pattern 20 (a rule, not a preference), and a helper
  beside `useTableUrlState` that builds a list's address from its filters
  (`tableHref('/tasks', { categoryIds: [3], status: ['todo', 'doing'] })`),
  encoding single and multi filters the way the hook reads them.
- **Contract:** additive (a helper; docs).
- **Direction:** the pattern says the counted condition is always in the
  link, with the reason (a named filter turns the default view off); the
  helper is what the pattern's example uses. Homebase's three columns are
  the first users.
- **Outcome:** #587

### I2. A label for one and for many

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's 12 count columns.
- **What it would do:** for the agent, `label` takes the two forms
  (`label={{ one: 'open task in Garden', other: 'open tasks in Garden' }}`)
  or a function of the count, and CountLink picks; no ternary in every
  cell.
- **Evidence:** 11 of homebase's 12 cells write `count === 1 ? … : …` or
  call one of nine local `plural`/`pluralise` helpers (the twelfth's
  wording doesn't change with the count). Cell pattern 20's own example
  has the ternary. The package has no plural helper of its own.
- **Where:** `count-link.tsx`; an exported `plural(count, one, other)`
  could serve KeyStats and list headers too.
- **Contract:** additive (`label` widened from a string).
- **Direction:** keep a string working; `Intl.PluralRules` behind it so a
  later locale isn't a second change.
- **Outcome:** #588

### I3. A tap target on a phone

- **Value:** medium. **Effort:** small. **Confidence:** medium (would be
  settled by tapping a dense table on a phone at each density, and
  checking the larger area never covers a neighbour cell).
- **Track:** design language.
- **What it would do:** for the person on a phone, the count is easy to
  hit: on a coarse pointer its hit area grows to at least 24px (WCAG's
  minimum; the package's own small controls get 44px on touch) without
  the digit or the row changing.
- **Evidence:** measured in `app-countlink--default` at 375px: the links
  are 8×18px ("3", "1") and 17×18px ("12"). The phone's back arrow and
  fact actions get `pointer-coarse:min-h-11`; this link gets nothing.
- **Where:** `count-link.tsx` (an `after:` pseudo-element hit area),
  `design-language.md`'s touch targets.
- **Contract:** additive.
- **Direction:** an invisible hit area centred on the digit under
  `pointer-coarse`, with a harness check of its size and a negative
  control.
- **Outcome:** #589

### I4. The counted subquery from `foundation_backend`

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by writing two of homebase's count columns with it and seeing
  what's left in the router).
- **Track:** structure. The screens: homebase's 12 count columns, each a
  correlated count written in its own router.
- **What it would do:** for the agent, one call gives the column cell
  pattern 20 describes in prose: the scalar subquery (with the same
  condition as the list's), usable as a field and as a sort expression
  with the stable tiebreak, so the backend, the sort and the link count
  the same thing.
- **Evidence:** the pattern's backend half (the subquery, sort as a
  number, a tiebreak by name then id, an index on the foreign key) is
  prose; homebase writes each count column's `scalar_subquery()` by hand
  in the router that lists it.
- **Where:** `packages/backend-foundation/` (beside its list helpers).
- **Contract:** additive.
- **Direction:** `related_count(Child, Child.parent_id, where=…)` giving a
  labelled column and its sort expression; the pattern's example moves
  onto it. Leave the index to the migration, with a line in the pattern.
- **Outcome:** #590

### I5. The `count` fact draws a CountLink

- **Value:** low. **Effort:** small. **Confidence:** high.
- **Track:** structure, no app yet (no app has a `count` fact). Revisit
  when a record's view shows a related count in its facts.
- **What it would do:** a count on the rail looks and reads like the same
  count in the table: underlined at rest, zero plain, named "3 open tasks
  in Kitchen remodel".
- **Evidence:** cell pattern 20 says a record's view shows "the same
  `CountLink` beside its label", but the `count` fact draws its own link
  (hover-only underline, a bare number as its name, and a zero with `to`
  still a link). See the fault below.
- **Where:** `entity-view-facts.tsx`, the `count` kind (with an optional
  `label`).
- **Contract:** additive.
- **Direction:** the fact renders CountLink; its `label` defaults to the
  fact's label.
- **Outcome:** `DEFERRED.md` row "The facts' `count` kind doesn't draw a CountLink"

### I6. A count that asks for action

- **Value:** low. **Effort:** small. **Confidence:** low (one screen might
  want it; would be settled by a count column the developer wants to
  stand out, such as overdue or unread).
- **Track:** design language. Needs a look.
- **What it would do:** for the person, a count that's a call to act
  ("4 overdue", "12 unread") stands out from a count that's information,
  the way the nav's counts appear only on entries that ask you to act.
- **Evidence:** homebase's news sources table counts unread items with
  CountLink, drawn the same as a plain total. Linear and Airtable keep
  counts plain; an attention count there is a badge.
- **Where:** `count-link.tsx` (an optional `tone`), `design-language.md`.
- **Contract:** additive.
- **Direction:** an options page (a tinted digit, a small badge, a dot)
  in both themes and every palette at 3:1.
- **Outcome:** Not now

### I7. A counted column in the template

- **Value:** low. **Effort:** large. **Confidence:** high.
- **Track:** structure (the template).
- **What it would do:** for the agent, cell pattern 20 has a running
  demo: the count, its link, its sort and its backend, in one place to
  copy.
- **Evidence:** the template has one entity (Widgets), so it has no
  related records to count; only the harness fixture shows CountLink.
- **Where:** the template.
- **Contract:** none.
- **Direction:** only with a second entity in the template, if one is
  added for another reason.
- **Outcome:** Not now

## Questions for the Developer

None.

## How This Was Done

- **Harness** on :6184: `app-countlink--default` at 375px and 800px, light
  (no palette) and dark under Graphite and Periwinkle; the links' sizes
  measured in the page; tabbed through them.
- **Package:** `count-link.tsx`, the `count` fact in
  `entity-view-facts.tsx`, `readFilterState` in `table-url-changes.ts`,
  cell pattern 20, the fixture (its only coverage is the visual sweep's
  axe entry).
- **Apps:** homebase's `main`: all 12 CountLinks and the
  `OpenTasksCell` wrapper, its task list's default view
  (`task-views.ts`), the tasks API's status filter, and its count
  subqueries. quick-jot, palm-datebook and the template have none.
- **Libraries:** Airtable's count of linked records, Linear's issue
  counts on projects. Ideas only.
- **Queue checked:** no `DEFERRED.md` row or open issue covers CountLink
  (#97, its origin, is closed).
- **Faults found on the way:**
  - In the package: the `count` fact (`entity-view-facts.tsx`) links a
    zero when given `to`, which cell pattern 20 rules out, and names the
    link by the bare number. No app uses the fact yet (I5).
  - In homebase (an app's fault, reported for its own queue): the three
    open-task count columns link to lists that include finished tasks, so
    a "2" can open a list of five (I1 is the package's side).
