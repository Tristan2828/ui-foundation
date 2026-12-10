# ListEditor: Improvement Review

**Status:** `/improve` (Opus 5.5 · high) of `ListEditor` (`list-editor.tsx`,
`list-editor-rows.ts`) at package 6.22.1. Sources: the package's code,
fixtures and specs; the fixtures harness running; the apps' code
(homebase, quick-jot, palm-datebook, the template); form repeaters in
react-hook-form's `useFieldArray`, Mantine's form lists, Ant Design's
`Form.List`, and the checklists in Notion, Todoist and Google Keep.

## Summary

ListEditor is the most used of the four parts reviewed today: 20 uses in
15 homebase files and 2 in the template's Widget form. Apps don't fork it,
but they wrap it, and they repeat themselves around it.

- Half of homebase's lists aren't react-hook-form field arrays. They are
  a controlled value, so each one writes the same glue (ids from keys, a
  splice for Remove, a move helper). It is copy-pasted between files
  (**I1**).
- Every use names its rows with the same `` (i) => `thing ${i + 1}` ``
  (**I2**).
- Four more places in homebase hand-roll ListEditor's Up and Down buttons
  for rows ListEditor doesn't own: settings tables and lists edited in
  place (**I3**).

For the person using a form:

- moving an item ten places takes ten presses, or ten menu opens on a
  phone (**I4**);
- a checklist of one text field could take Enter for the next item, as
  every checklist app does (**I5**).

On the way, two keyboard faults turned up: Remove, and a move that
reaches either end, drop the focus to the page.

## Ideas

### I1. A controlled list in one line

- **Value:** high. **Effort:** small. **Confidence:** high.
- **Track:** structure. App screen: homebase's sub-record fields bound to a
  controlled value (the four wrapped fields in two record editors, a
  phone-bar setting, an in-place list).
- **What it would do:** an exported hook, `useListRows(value, onChange,
  { newItem })`, gives back what ListEditor takes: `items` with stable
  ids, `onAdd`, `onRemove`, `onMove` and `onDuplicate`. For a list that
  isn't a react-hook-form field array, the editor becomes
  `<ListEditor {...rows} …/>`. This is for the agent: no glue to write,
  and keys that stay stable through a move, which hand-written glue gets
  wrong.
- **Evidence:**
  - At least 9 of homebase's 20 uses, in four files, bind ListEditor to a
    value and `onChange`, not `useFieldArray`. Three more pass an `add`
    control over a list the app holds.
  - The same `useRows` helper is copy-pasted in two record editors.
  - A settings field and an in-place list each write their own splice and
    `moved()` helper.
  - The dominant shape is `items={value.map((r) => ({ id: r.key }))}`, so
    each value has to carry a key the app invented.
  - The package's own `EditableList` binds ListEditor the same way, by
    index (`id: String(index)`).
- **Where:** a new hook beside `list-editor.tsx`, exported, and a line in
  `add-an-entity.md`'s sub-records step.
- **Contract:** additive (a new export).
- **Direction:** the hook keeps a key per item beside the value (in a ref,
  carried through moves and removes), so the value needs no key of its
  own. A key by index remounts a row's fields when it moves. `newItem` is
  the blank row. Duplicate copies an item and gives it a new key.
- **Outcome:** #570.

### I2. Rows named from a noun

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. App screen: every ListEditor in homebase and the
  template.
- **What it would do:** `itemNoun="link"` names rows "link 1", "link 2" for
  the row buttons ("Move link 2 up") and gives `addLabel` a default
  ("Add link"). `itemName` stays for anything else. This is for the agent:
  two required props become one optional one.
- **Evidence:** all 20 homebase uses and both template uses pass an
  `itemName` of the form `` (i) => `<noun> ${i + 1}` ``, and an `addLabel`
  of "Add <noun>".
- **Where:** `ListEditor`.
- **Contract:** additive. `itemName` and `addLabel` become optional when
  `itemNoun` is given (typed as one or the other).
- **Direction:** the noun is lower case, as the names are now.
- **Outcome:** #571.

### I3. The row's order buttons for rows ListEditor doesn't own

- **Value:** medium. **Effort:** medium. **Confidence:** medium. It's
  settled by reading the four hand-rolled copies for what each needs (a
  table cell, a menu).
- **Track:** structure. App screen: homebase's settings tables (two sets
  of Up and Down in a combo's members table and in a settings list), a
  question list edited in place, and a list whose rows open inline with
  Move Up and Down in a ⋯ menu.
- **What it would do:** export ListEditor's order control on its own, as a
  `RowOrder` part: Up and Down beside the row from md up, a ⋯ menu below
  md, and the focus kept at the ends. A table row, or a list the app draws
  itself, gets the same buttons, names and phone menu. This is for the
  person using the app (one behaviour everywhere) and the agent (no
  copies).
- **Evidence:** four homebase screens draw `ArrowUp`/`ArrowDown` buttons or
  Move Up and Move Down menu items by hand next to their own rows. One
  adds its own "N of M" caption. `WidgetLayoutSheet` has a third copy of
  the same control, with the focus kept at the ends (`aria-disabled`) and
  a live region.
- **Where:** a part shared by `ListEditor`, `WidgetLayoutSheet` and
  (optionally) `Board`'s Order items.
- **Contract:** additive (a new export).
- **Direction:** take `WidgetLayoutSheet`'s focus handling and
  announcement as the reference, since it already does what the
  ListEditor fault below lacks.
- **Outcome:** #572.

### I4. Move to Top and Move to Bottom

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's
  settled by how long homebase's lists get. 18 of 20 uses set a `max`, so
  the lists are bounded.
- **Track:** structure. App screen: homebase's longer lists, such as a
  playlist and a reading list with no `max`.
- **What it would do:** the row's ⋯ menu (and the md-up buttons' overflow)
  gets Move to Top and Move to Bottom. This is for the person using the
  form: moving the tenth item first is one choice, not nine.
- **Evidence:** ListEditor's phone menu holds Move Up and Move Down, so on
  a phone each step is a menu open and a choice. Board's card menu has
  Move to Top. react-hook-form's `move(from, to)`, which apps already pass
  as `onMove`, takes any target.
- **Where:** `ListEditor` (and I3's part).
- **Contract:** additive (behaviour).
- **Direction:** only in the menu; keep the md-up row to Up and Down.
- **Outcome:** Not now.

### I5. Typing a checklist: Enter adds the next item

- **Value:** medium. **Effort:** medium. **Confidence:** medium. It's
  settled by checking that Enter in an item's field can be kept from
  submitting the form without surprising anyone.
- **Track:** structure. App screen: the template's Widget checklist and
  homebase's task checklist (lists of one text field).
- **What it would do:** with `quickEntry`, Enter in an item's text adds an
  item after it and focuses it. Backspace in an empty item removes it and
  focuses the one before. Pasting several lines makes an item of each.
  This is for the person using the form: a checklist is typed, not
  clicked.
- **Evidence:** Notion, Todoist and Google Keep all work this way.
  ListEditor's Add is a button below the list, so each item is
  type-click-type. react-hook-form's `insert` and `append` (which take
  arrays) are what the app would pass.
- **Where:** `ListEditor`, with an `onInsert(index)` or the I1 hook.
- **Contract:** additive (an opt-in prop).
- **Direction:** opt-in, only for items with one text field. It must not
  change Enter's meaning in a form without it.
- **Outcome:** `DEFERRED.md`, "A checklist is clicked, not typed".

### I6. ListEditor's props in the playbook

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure (conventions). App screen: homebase's one list with
  rows that open, built from the source.
- **What it would do:** `add-an-entity.md`'s sub-records step names when
  to use `summary` and `invalid` (items of three or more fields, or many
  items), `onDuplicate` (items that repeat with small changes), `max`,
  and `add`. It also says what the phone does. This is for the agent:
  today these live in the CHANGELOG and the source only.
- **Evidence:** the conventions mention ListEditor in one sentence of the
  sub-records step (`add-an-entity.md:413`) and in the in-place list
  pattern (`cell-patterns.md`). `summary`, `invalid` and `onDuplicate` are
  used once in homebase, and not by the template.
- **Where:** the playbook.
- **Contract:** additive (docs).
- **Direction:** a short paragraph and the props' one-line rules, not a
  copy of the source's comments.
- **Outcome:** #573.

### I7. A minimum

- **Value:** low. **Effort:** small. **Confidence:** medium.
- **Track:** structure. No app yet. It would come on when a list must keep
  at least one item.
- **What it would do:** `min` disables Remove (with a reason) at the
  floor, as `max` disables Add.
- **Evidence:** Ant Design's `Form.List` rules and react-hook-form's
  `rules.minLength`. No app sets a floor today. Their schemas refuse on
  save instead.
- **Where:** `ListEditor`.
- **Contract:** additive.
- **Direction:** record only.
- **Outcome:** Not now.

### I8. Undo a Remove

- **Value:** low. **Effort:** small. **Confidence:** low. It's settled by
  whether a removed item with several fields is a real loss in practice:
  Cancel on the form undoes it.
- **Track:** structure. No app yet.
- **What it would do:** Remove shows a short notice with Undo that puts
  the item back where it was.
- **Evidence:** Gmail and Todoist undo this way. In a form, Cancel already
  throws every change away, which is a big hammer for one item.
- **Where:** `ListEditor`, with the package's notices.
- **Contract:** additive.
- **Direction:** record only.
- **Outcome:** Not now.

### I9. Drag to reorder

- **Value:** low. **Effort:** medium. **Confidence:** medium.
- **Track:** structure. No app yet: no homebase list drags, and the
  buttons serve the keyboard and the phone.
- **What it would do:** a grip to drag an item, beside the buttons.
- **Evidence:** Mantine's form list example drags. No app asked for it,
  and drag in a form repeater is rarely keyboard-accessible elsewhere.
- **Where:** `ListEditor`.
- **Contract:** additive.
- **Direction:** record only. Board's drop line would be the look.
- **Outcome:** Not now.

## Questions for the Developer

None. Each idea stays inside ListEditor or adds one export next to it.

## How This Was Done

- **Code and docs:** `list-editor.tsx` and `list-editor-rows.ts` in full,
  `list-editor.fixtures.tsx`, and `e2e/list-editor.spec.ts` (10 tests).
  The conventions' mentions (`add-an-entity.md:413` and `:1392`,
  `cell-patterns.md:1462–1560`). The CHANGELOG from 3.6.0 to 6.19.0.
  Issues #102, #187, #222 and #256. Nothing in `DEFERRED.md` or the
  December review's findings (`list-editor.tsx` was only skimmed there).
- **Harness** (on :6183): `app/ListEditor` Default at 1280px (light, no
  palette), by keyboard: Move Down on the first of two items, then Remove.
  The phone's ⋯ menu is covered by the spec at 390px.
- **Template:** run on :5183 (mock API). The Widget form at 375px wouldn't
  load in the app's browser pane: a dynamic import failed after a mock
  service worker error. The file itself served fine from the command line,
  so it looks like the pane, not the template. The form's two ListEditors
  are the same component as the fixture.
- **Apps** (origin/main of each): homebase has 15 files and 20 uses.
  - Every use passes `items`, `renderItem`, `onMove`, `onRemove`,
    `aria-label`, `itemName`, `addLabel` and `emptyText`. 18 pass `max`,
    16 `onAdd`, and 4 each pass `add` and `disabled`. `summary`, `invalid`
    and `onDuplicate` are passed once, together.
  - One wrapper is a generic sub-record section used six times. Four
    wrapped fields add a blank-row factory and a max.
  - Four screens hand-roll Up and Down, and two in-place lists are built
    without `EditableList`.
  
  The template uses ListEditor twice in the Widget form (a checklist and
  pairings). quick-jot and palm-datebook use none, and have no list of
  sub-records. No app has a `className` override or a workaround comment.
- **Libraries** (ideas only): react-hook-form's `useFieldArray` (`insert`,
  `prepend`, `move`, `replace`, `shouldFocus`), Mantine's form list with
  drag, Ant Design's `Form.List` rules, and Notion, Todoist and Google
  Keep's checklist keys.
- **Left out:**
  - an error marker on a folded row, which isn't needed because a row with
    an error opens (`invalid`);
  - a disabled row, since no app has one.
- **Faults found on the way:**
  - **Remove drops the focus to the page.** In `app/ListEditor` Default,
    Enter on "Remove item 1" leaves `document.activeElement` as `<body>`,
    and nothing is announced.
  - **A move that reaches either end drops the focus.** Move Down on the
    second-to-last item makes that button `disabled` in the item's new
    place, so the focus falls to `<body>`, and the next Tab starts from
    the top of the page. The same goes for Move Up reaching the first
    place. `WidgetLayoutSheet` avoids this with `aria-disabled` and a live
    region. ListEditor's buttons use `disabled` and announce nothing.
    These belong with the December plan's fixes, not in an idea. #572's
    part would take the sheet's handling, but the faults aren't filed on
    their own.
