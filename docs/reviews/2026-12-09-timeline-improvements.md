# Timeline: Improvements

**Status:** `/improve` (Opus · high), on `@tristan2828/ui-foundation` 6.22.1.
Drawn from the package's code (`timeline.tsx`, `change-history.tsx`), the
harness running, the conventions, the apps' code (homebase's `main`,
quick-jot, palm-datebook, the template), and similar libraries (Ant
Design's and MUI's Timeline, Linear's and GitHub's activity feeds).

## Summary

Timeline draws homebase's five dated histories well (dates in a column,
the newest five, Show All), and ChangeHistory is built on it. What every
use writes around it is the same each time: all five wrap it in their own
loading skeleton and error state (I1), four swap an entry's body for an
inline editor with their own `editing` state (I2), and three put an Add
button and a new entry's editor above it (I3). That's most of each file.
Together they're a dated log you can add to and edit, which is close to a
new composite, so Q1 asks where it belongs. Two of homebase's own "recent
runs" lists don't use Timeline at all, because an entry can't open to
show more or show its state (I4, I5).

## Ideas

### I1. Loading and error states: `isLoading`, `error`, `onRetry`

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. The screens: homebase's five histories.
- **What it would do:** for the agent, Timeline owns all four states, as
  it already owns the empty one: a skeleton shaped like its rows while
  loading, ErrorState with Try Again on an error.
- **Evidence:** all five homebase uses return
  `<ErrorState error onRetry>` before it and draw
  `<Skeleton className="h-24 w-full" />` in its place while loading; the
  playbook's required states ask for both.
- **Where:** `timeline.tsx`.
- **Contract:** additive.
- **Direction:** the props other data composites use, named the same;
  the skeleton two or three rows of the real grid, so nothing jumps.
- **Outcome:** #615

### I2. An entry edited in place

- **Value:** medium. **Effort:** medium. **Confidence:** medium (would be
  settled by moving two homebase histories onto it).
- **Track:** structure. The screens: four of homebase's histories.
- **What it would do:** for the person, Edit on an entry turns that entry
  into its form where it stands, the date column kept, one at a time,
  focus into the form and back to Edit after. For the agent, an
  `editor` per item (or a `renderEditor`) and no `editing` state.
- **Evidence:** four uses keep `const [editing, setEditing] =
  useState<number | null>(null)`, map the edited item to a different
  `body` (its form) with no `kind` or `edit`, and pass an `onEdit` into
  their own controls; focus after Save or Cancel is each site's to get
  right.
- **Where:** `timeline.tsx`.
- **Contract:** additive.
- **Direction:** Timeline holds which entry is open; an item gives its
  editor and Timeline gives it `onDone`. Decide with Q1.
- **Outcome:** #616

### I3. Adding an entry

- **Value:** medium. **Effort:** small. **Confidence:** medium (same as
  I2).
- **Track:** structure. The screens: three of homebase's histories.
- **What it would do:** for the person, Add opens the new entry's form at
  the top of the timeline, where it will land, with today in the date
  column. For the agent, an `add` prop (its label and its editor) and no
  `adding` state.
- **Evidence:** three uses draw an outline "Add a …" button above the
  timeline and swap it for the editor with their own `adding` state.
- **Where:** `timeline.tsx`.
- **Contract:** additive.
- **Direction:** with I2, one editing slot for both. Decide with Q1.
- **Outcome:** #616

### I4. An entry that opens to show more

- **Value:** low. **Effort:** small. **Confidence:** medium (would be
  settled by moving one "recent runs" list onto it).
- **Track:** structure. The screens: homebase's recent runs of a routine
  and of a timer.
- **What it would do:** for the person, an entry with more to it (a run's
  steps) opens under itself with a disclosure, the history still a
  timeline.
- **Evidence:** both "recent runs" lists are their own `<ul>` (one of
  `<details>` rows whose steps open under them), with their own loading,
  error and empty states, rather than a Timeline.
- **Where:** `timeline.tsx` (an item's `detail`).
- **Contract:** additive.
- **Direction:** a disclosure button on the entry's body, the detail in
  the body's column; printed, always open.
- **Outcome:** Not now

### I5. An entry's state at its dot

- **Value:** low. **Effort:** small. **Confidence:** low (would be
  settled by the second "recent runs" list, which marks finished and
  stopped runs).
- **Track:** design language. Needs a look.
- **What it would do:** for the person, an entry that ended differently
  (stopped, failed, skipped) shows it at its dot, in its tone, with the
  word in the entry for a screen reader.
- **Evidence:** the timer's recent runs carry a Finished or Stopped badge
  on each row; Timeline's dot is always `bg-primary`. Ant Design and
  MUI let each dot take a colour.
- **Where:** `timeline.tsx`, `design-language.md`.
- **Contract:** additive (an optional `tone` on an item).
- **Direction:** an options page of the dot in each tone, both themes,
  every palette, at 3:1 against the card.
- **Outcome:** Not now

### I6. A Timeline section in the conventions

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** design language (the conventions).
- **What it would do:** for the agent, the item's shape (`date`,
  `dateTime`, `dateTitle`, `kind`, `body`, `edit`), newest first, the
  fold after `initial`, the narrow layout, and when a dated history is a
  table instead, in the docs, not only in the code's header.
- **Evidence:** `design-language.md` has one line for it ("a record's
  dated history, its `items` newest first"); the record standard it's
  built for (R7) isn't in the conventions. One homebase use reverses the
  server's order itself; `dateTitle` is never passed.
- **Where:** `design-language.md`, beside ChangeHistory.
- **Contract:** additive (docs).
- **Direction:** written after I1 to I3 if they're picked, so it shows
  their shape.
- **Outcome:** #617

### I7. Headings by period

- **Value:** low. **Effort:** small. **Confidence:** low (no app asks).
- **Track:** structure, no app yet. Revisit when a history is long enough
  that "Show All" opens a wall of dates.
- **What it would do:** entries under "This week", "November", "2025"
  headings, the date column shortened under them.
- **Evidence:** Linear's and GitHub's activity feeds group by period;
  homebase's histories are short.
- **Where:** `timeline.tsx`.
- **Contract:** additive.
- **Direction:** against that screen.
- **Outcome:** Not now

### I8. More from the server

- **Value:** low. **Effort:** medium. **Confidence:** low (no app asks).
- **Track:** structure, no app yet. Revisit when a history is too long to
  load whole.
- **What it would do:** "Show All" becomes "Show More", loading the next
  page.
- **Evidence:** every use loads its whole history today.
- **Where:** `timeline.tsx` with the list query helpers.
- **Contract:** additive.
- **Direction:** against that screen.
- **Outcome:** Not now

## Questions for the Developer

- **Q1. Is "a dated log you add to and edit" Timeline's job, or a
  composite of its own?** I1 to I3 together turn Timeline from a display
  into an editor of a record's log: its states, its add form and its
  per-entry edit. Homebase writes that around it in four files of the
  same shape, and ListEditor (reviewed apart) edits lists in place too.
  **Recommendation:** I1 on Timeline now (states are a display's job);
  I2 and I3 decided by an `/improve-fable` look at "editing a record's
  dated log", with ListEditor's review beside it. Fable · high.

## How This Was Done

- **Harness** on :6184: `app-timeline--default` at 375px (dark, Graphite
  and Silver), `app-timeline--in-a-narrow-card` and
  `app-timeline--few-entries` at laptop width, light; Show All and Show
  Fewer from the keyboard. Under 24rem the date moves above its entry as
  designed.
- **Package:** `timeline.tsx`, ChangeHistory on it,
  `e2e/new-parts.spec.ts`'s Timeline tests, the fixtures.
- **Apps:** homebase's `main`: its five Timelines (props, item fields,
  the states and the add and edit state around each), its two
  "recent runs" lists, and four table-shaped histories (left to tables).
  quick-jot, palm-datebook and the template have none.
- **Libraries:** Ant Design's Timeline (a colour and a custom dot per
  item, a pending last item), MUI's (a dot's colour and variant, content
  opposite the line), Linear's and GitHub's activity feeds (headings by
  period). Ideas only.
- **Queue checked:** no `DEFERRED.md` row, issue or earlier review covers
  Timeline.
- **Fault found on the way:** none. (The header comment says "Show all
  N"; the button says "Show All N", the package's Title Case.)
