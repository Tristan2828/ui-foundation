# Board: Improvement Review

**Status:** `/improve` (Opus 5.5 · high) of `Board` (`board.tsx`,
`board-order.ts`) at package 6.22.1. Sources: the package's code, fixtures
and specs; the fixtures harness running; the apps' code (homebase,
quick-jot, palm-datebook, the template); kanban boards in dnd-kit's
examples, Atlassian's drag-and-drop guidance, Jira, Trello, Linear and
GitHub Projects.

## Summary

Board has one user: homebase's task board, a column per status with each
column loaded by its own query. A second board in the same app, the
Roadmap, is still its own 350-line fork. Board's ordering, groups and
header slots were built so it could move over, and that move is waiting
in homebase. So the ideas worth the most are the ones the task board
already works around. Its five queries share one loading and one error
state, because Board has only board-wide states (**I1**). It draws its own
saving mark inside each card (**I2**). It keeps a registry of per-card
save hooks, because Board calls one `onMove` for every card (**I3**). For
people using it, the board takes two Tab stops per card and has no
arrow-key movement, so a full board is a long walk by keyboard (**I4**).
The Roadmap's server code that turns "before this card" into a stored
order is the backend half of `ordered`, and every ordered board will write
it again (**I5**, a question for the developer).

## Ideas

### I1. Each column loads and fails on its own

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. App screen: homebase's task board.
- **What it would do:** a column could say it's loading (skeleton cards
  under its heading) or failed (a compact error with Retry inside the
  column) while the other columns show their cards. This is for the person
  using the board: one slow or failing column no longer blanks the rest.
- **Evidence:** the task board runs one query per column (a column's 100
  cards is the API's cap). It passes Board `isLoading={all.some(…)}` and
  `error={all.find(…)?.error}`, and a Retry that refetches all five. So one
  slow column skeletons the whole board, and one failed column replaces
  every loaded card with the error. The board-wide states in `board.tsx`
  (lines 284–303) have no per-column form. Paging per column (`count`,
  `footer` "Showing 100 of 240") is already per column, so loading per
  column fits the same shape.
- **Where:** the `Board` composite (`BoardColumn`).
- **Contract:** additive: optional `isLoading`, `error` and `onRetry` on
  `BoardColumn`. The board-wide props stay for a board loaded by one query.
- **Direction:** a column's own states take precedence inside that column,
  and the board-wide ones over the whole board. A loading column still
  takes a drop. Its heading's count waits for its cards.
- **Outcome:** #532.

### I2. A card shows its move is saving, and a refusal says so

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's
  settled by reading what homebase's `Saving` mark shows, and whether a
  refused move's toast already covers the second half.
- **Track:** structure (the mark's look is design language). App screen:
  homebase's task board.
- **What it would do:** while a card's `onMove` save is in flight, the card
  shows the foundation's saving mark. If the save is refused, the status
  line says the card went back. This is for the person using the board:
  they see that a drag took and is saving, and why a card jumped back. It
  also saves the agent building the screen from adding the mark itself.
- **Evidence:** every task card renders the app's own
  `<Saving pending={save.isPending} />` inside `renderCard`. Board's status
  line announces "Moved X to Done" at the drop, before the save settles.
  Nothing is announced when an optimistic move is undone. Linear-style
  boards dim or mark a card while it saves.
- **Where:** the `Board` composite.
- **Contract:** additive: an optional `isSaving?: (item) => boolean`, or
  `onMove` returning a promise the board waits on.
- **Direction:** decide between a promise and a predicate. A promise would
  also let the board announce a refusal and put focus back where it was.
  Needs a look: the mark on a card.
- **Outcome:** #533.

### I3. One save for every card's move

- **Value:** medium. **Effort:** medium. **Confidence:** medium. It's
  settled by checking whether the December plan's `useRecordUpdate` step
  (step 3) changes how a save is keyed. It
  landed as #526 while this review was open: each record's saves now have
  their own mutation key, but a save is still a per-record hook.
- **Track:** structure. App screen: homebase's task board.
- **What it would do:** a board's `onMove` could call one save that takes
  the record at call time, instead of each card registering its own per-id
  hook. This is for the agent building a board: less wiring, and one
  pattern the playbook can show.
- **Evidence:** `task-board.tsx` keeps a `MoversContext` (a `Map<id, save>`
  in a ref): each card mounts its own `useSaveTaskField(id)` and registers
  it, so the board's single `onMove` can look the save up by id. Its
  comment says why: "Board calls one onMove for every card, but a task's
  save is a hook of its own". The Roadmap fork saves the same way through
  its own `onPlace`.
- **Where:** the hooks (`useRecordUpdate` or a sibling), plus a Board
  recipe in `design-language.md`'s Board section.
- **Contract:** additive: a hook, or an option on the existing one.
- **Direction:** a save that is optimistic for any record of a list
  (status, group, neighbours), rolls back that record on refusal, and is
  what `onMove` calls. Then show it in the Board section.
- **Outcome:** `DEFERRED.md`, "Board's `onMove` has no save to call".

### I4. Arrow keys move around the board

- **Value:** medium. **Effort:** medium. **Confidence:** medium. It's
  settled by counting the Tab stops on the real task board, and by trying
  a roving grid with a screen reader.
- **Track:** structure. App screen: homebase's task board (five columns of
  up to 100 cards).
- **What it would do:** the board becomes one Tab stop. Arrow keys move
  between cards in a column and across columns, and Tab leaves the board.
  Optionally, keys on the focused card move it (to the next or previous
  column, up, down) without opening its menu. This is for the person using
  the board by keyboard.
- **Evidence:** in the harness (`app/Board`, Ordered, 1280px, dark, Amber)
  each card is two Tab stops (its title link, then its menu), so a full
  task board is several hundred stops before what follows it. The Move menu
  is the non-drag way to move, as Atlassian's guidance asks, and Board
  already announces each move. What's missing is getting around.
  dnd-kit's keyboard sensor and GitHub Projects' board both move a focused
  card with keys.
- **Where:** the `Board` composite.
- **Contract:** additive (behaviour). A roving tabindex changes the Tab
  order, which an app's e2e specs may rely on.
- **Direction:** a grid pattern with roving focus over the cards' menu
  buttons or links. Home and End within a column. Keys to move a card that
  match the menu's words. Keep the menu as the discoverable route.
- **Outcome:** Not now.

### I5. The server half of `ordered`: put a record between two others (Fable · high, see Q1)

- **Value:** medium. **Effort:** medium. **Confidence:** low. It's settled
  by reading the Roadmap's `place` code and asking whether it's generic.
- **Track:** structure. App screen: homebase's Roadmap (and any ordered
  board or list after it).
- **What it would do:** `foundation_backend` would give an app a helper
  that stores an order from `beforeId` (validate that the neighbour is in
  the same list, renumber or use gaps, refuse an order on an unordered
  column), and the MCP tools a matching move. This is for the agent
  building an ordered board: it writes the ordering once, not per app.
- **Evidence:** Board's `onMove` hands the app `beforeId`/`afterId`. The
  Roadmap's router (`roadmap/routers/items.py`) turns `before_id` into a
  position, renumbering the list and refusing an order for Done. The task
  board has no order. Neither the backend package nor the template has a
  `position` helper; the template's checklist positions are a child
  table's.
- **Where:** the backend package.
- **Contract:** additive (a new backend module): beyond this review's
  target.
- **Direction:** see Q1.
- **Outcome:** `DEFERRED.md`, "An ordered board's server writes its own ordering".

### I6. A board in the playbook

- **Value:** medium. **Effort:** small (the docs), medium (a template
  screen). **Confidence:** high.
- **Track:** structure. No app waits on it. It would come on when a Fresh
  UI Build of a plan with a board goes wrong.
- **What it would do:** `entity-plan-template.md` gets a "Screens: board by
  <field>" line, and `add-an-entity.md` a step: a board beside the list on
  its own page, `getColumn` from the field's choices, `onMove` through the
  record's save, the states. This is for the agent building an app: today
  the only guide is `design-language.md`'s Board section and one snippet in
  the playbook about links.
- **Evidence:** `add-an-entity.md` mentions Board twice (a link that opens
  over it, line 1019; the session check, 1804). The plan template doesn't
  mention it. The template has no board. An agent has to find the design
  language section and the fixtures on its own.
- **Where:** the conventions and playbook. A template screen is optional.
- **Contract:** additive (docs).
- **Direction:** the playbook step first. A template screen only when a
  Fresh UI Build needs one, as the queue's other "the template has no X"
  rows do.
- **Outcome:** `DEFERRED.md`, "No playbook step for a board".

### I7. Fold a column to a strip

- **Value:** low. **Effort:** medium. **Confidence:** medium. It's settled
  by whether the Roadmap, once on Board, still caps Done by hand.
- **Track:** structure. No app yet. The Roadmap fork caps its Done column
  at 10 cards (`DONE_SHOWN`), which is the same need.
- **What it would do:** a column (Done, Dropped) folds to a narrow strip
  with its name and count, remembered on the device, and still takes a
  drop. This is for the person using the board: the columns they work in
  get the width.
- **Evidence:** Jira and GitHub Projects fold columns this way. Board has
  `pageSize` per column, which shortens a column but doesn't narrow it.
- **Where:** the `Board` composite.
- **Contract:** additive: `collapsible`/`defaultCollapsed` on
  `BoardColumn`.
- **Direction:** needs a look (the strip, a vertical name).
- **Outcome:** `DEFERRED.md`, "A column can't fold".

### I8. Add a card at a column's foot

- **Value:** low. **Effort:** medium. **Confidence:** medium.
- **Track:** structure. No app yet: the task board adds from its page
  header. It would come on when a board's column needs quick capture.
- **What it would do:** an "Add" row at the foot of a column opens a
  one-line box. Enter saves a record with that column's value and keeps
  the box open for the next one, and Esc closes it. This is for the person
  using the board.
- **Evidence:** Trello, Linear and GitHub Projects all have it. Board has
  `column.action` (a + in the header), which no app passes.
- **Where:** the `Board` composite, with the edit-in-place Add box's
  pieces.
- **Contract:** additive.
- **Direction:** reuse editing in place's Add box (`add` in
  `ListEditor`/`EditableList`) rather than a new input.
- **Outcome:** Not now.

### I9. A column's limit

- **Value:** low. **Effort:** small. **Confidence:** low. It's settled by
  whether any app asks for one.
- **Track:** design language (a tone on the count) and structure (a
  prop). No app yet.
- **What it would do:** `limit` on a column shows its count as "4 / 3" in
  the warning tone once over. This is for the person using the board: a
  Doing column that has grown too big shows it.
- **Evidence:** Jira's WIP limits. Board's `note` can say it in words
  today ("3 need review"), so an app can do this already.
- **Where:** the `Board` composite.
- **Contract:** additive.
- **Direction:** needs a look.
- **Outcome:** Not now.

### I10. Swimlanes and moving several cards

- **Value:** low. **Effort:** large. **Confidence:** low.
- **Track:** structure. No app yet. It would come on when an app groups a
  board by a second field across every column, or moves cards in bulk.
- **What it would do:** rows across all columns by a second field (Jira's
  swimlanes), and selecting several cards to move together (Linear).
- **Evidence:** libraries only. Board's `groups` are per column. No app
  has asked.
- **Where:** the `Board` composite.
- **Contract:** additive, but large.
- **Direction:** record only.
- **Outcome:** Not now.

## Questions for the Developer

- **Q1. Should the backend package own ordering (I5)?** Board's `ordered`
  hands the app neighbours, and the one app that orders (the Roadmap)
  turns them into a position in its own router. A `foundation_backend`
  helper (and an MCP move) would make every ordered board's server the
  same. It is a new backend module, so it is beyond this review.
  **Recommendation:** wait until the Roadmap is on Board (homebase's
  Roadmap 475), then lift its router code if a second ordered list
  appears. Record it in `DEFERRED.md` now. **The developer picked I5 for
  the queue:** recorded in `DEFERRED.md` as that recommendation.
- **Q2. Is anything still missing for the Roadmap's move to Board?**
  homebase's plan for it (`docs/plans/board-order-and-groups.md`) maps
  every part of the fork onto Board's props. The adoption hasn't been
  done, though homebase is on 6.22.1. **Recommendation:** do the adoption
  before adding more to Board, and let its gaps lead. I1 and I2 can go
  ahead, since the task board needs them already. **The developer
  agreed** (2026-12-09).

## How This Was Done

- **Code and docs:** `board.tsx`, `board-order.ts` and
  `board.fixtures.tsx` in full. The Board section of `design-language.md`
  (lines 1344–1450) and Board's two mentions in `add-an-entity.md`. The
  CHANGELOG entries (4.36.0, 4.50.1, 4.63.0, 4.131.0, 6.13.1).
  `e2e/board.spec.ts` (17 tests) and `tests/board.test.tsx`. `DEFERRED.md`
  and `REVIEW-2026-12.md`. No issues name Board.
- **Harness** (on :6183): `app/Board` Default, Grouped and Ordered at
  1280px (dark, Amber; dark, Periwinkle), and Slots at 390px (light, no
  palette): the phone's row of counts, one column, Show N More. Ordered by
  keyboard: Tab order, the menu. The template has no board, so it wasn't
  run for this one.
- **Apps** (origin/main of each): homebase imports Board in one file,
  `modules/tasks/tasks/task-board.tsx` (15 props). It never passes
  `ordered`, `getGroup`, `pageSize`, `pageKey`, `menu`, `phone` or
  `headingLevel`, and no column slots. homebase also has a fork,
  `modules/roadmap/roadmap-board.tsx` with its card, format and parts files
  (raw HTML drag, a drop line, a lead column, folding groups, paging, a
  phone row of counts, an Order menu), and its plan to adopt Board. It also
  has drag code that isn't a board: a week view and a floor-plan editor.
  quick-jot, palm-datebook and the template have no board. No app has
  `className` overrides or comments working around Board.
- **Libraries** (ideas only): dnd-kit's keyboard sensor and
  announcements; Atlassian's drag-and-drop accessibility guidance (a
  non-drag route to every outcome, announced); Jira (WIP limits,
  swimlanes, folded columns); Trello, Linear and GitHub Projects (quick
  add, bulk move, keys on a focused card).
- **Left out:**
  - a group section in the card's menu, already in `DEFERRED.md`
    ("Board's menu has no group section");
  - drag for touch, since the Move menu is the phone's route by design.
- **Faults found on the way:** none.
