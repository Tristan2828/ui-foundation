# DeleteAction: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Drawn from the
package's code (`delete-action.tsx`), the conventions (`add-an-entity.md`
"One delete" and soft and hard deletes, `design-language.md`), the
fixtures harness running, the three apps' code and the template, and
similar apps (Linear, Notion, GitHub).

## Summary

DeleteAction is the one delete in homebase (58) and quick-jot (2). Its
confirm, its failure kept in the dialog and its Undo toast are not copied
anywhere. Two things are written around it each time. The first is the
sentence under the question. Homebase writes its own in 37 of 58 deletes,
nearly always to say what stays or that Undo is the way back. Quick-jot
writes its own because the soft default ("It goes to Deleted, and Restore
brings it back") names a Deleted view the app doesn't have. The second is
the wiring of two mutations, `() => remove.mutateAsync(id)`, 51 times,
which five app wrappers exist to save. Building the sentence from a few
facts (I1) and taking the mutations directly (I2) would make most deletes
three props long.

## Ideas

### I1. The Confirm's Sentence From What the App Knows

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** structure. Homebase's and quick-jot's deletes need it.
- **What it would do:** for the agent, the sentence under "Delete X?"
  comes from facts rather than free text:
  - whether the list has a Deleted view, so a soft delete says "Undo
    brings it back" when there is none;
  - what stays ("Its items stay");
  - what to do instead ("To keep it, archive it instead").

  For the person, every delete across the apps reads the same way.
- **Evidence:**
  - homebase passes `description` on 37 of 58 deletes. 14 of them end
    "You can undo this right after.", after a clause saying what stays.
  - Several hard deletes add "To put it away and keep it, archive it
    instead".
  - quick-jot's snippet delete replaces the soft default because "Snippets
    have no Deleted view to restore from". The default sentence promises
    a Deleted view whatever the app has.
- **Where:** the DeleteAction composite and the wording rules in
  `add-an-entity.md` "One delete".
- **Contract:** additive. Optional props; `description` still wins.
- **Direction:** the soft sentence depends on whether `onRestore` comes
  with a Deleted view. "What stays" and "instead" are short fragments the
  component joins in a fixed order, so the words stay the package's.
- **Outcome:** #627.

### I2. DeleteAction Takes the Mutations

- **Value:** medium. **Effort:** small. **Confidence:** medium. Whether
  the gateway's generated mutations share one shape across apps would
  settle it.
- **Track:** structure. Homebase's and quick-jot's deletes need it.
- **What it would do:** for the agent, `remove` and `restore` (anything
  with `mutateAsync`) and the record's id, in place of `onDelete={() =>
  remove.mutateAsync(id)}` and an async `onRestore`. The pitfall
  quick-jot documents in two comments becomes the package's to handle:
  a mutation's `onSuccess` callbacks don't run once the page or row is
  gone, so Undo must use `mutateAsync`.
- **Evidence:**
  - 51 of homebase's 58 `onDelete`s are `() => remove.mutateAsync(id)`.
  - Five wrappers across the two apps exist mostly to pass the mutations:
    `SoftDeleteAction` (5 uses), `DeleteWatchlistAction` (5),
    `SoftDeleteRowAction` (3), and quick-jot's `DeleteNoteAction` and
    `DeleteSnippetAction`.
- **Where:** the DeleteAction composite.
- **Contract:** additive. `onDelete` and `onRestore` stay; the new props
  are the other way to give them.
- **Direction:** a structural type (`{ mutateAsync(id) }`) so the package
  doesn't depend on TanStack's types. The gateway's own hooks already
  satisfy it.
- **Outcome:** #628.

### I3. Delete in a Row's ⋯ Menu, Built In

- **Value:** medium. **Effort:** medium. **Confidence:** high.
- **Track:** structure. quick-jot's lists need it, and homebase's row
  deletes would use it.
- **What it would do:** for the agent, a Delete entry in DataTable's
  `rowActions` that opens DeleteAction for that row, with no
  `trigger={null}`, no `open` state and no wrapper per entity.
- **Evidence:** this is `DEFERRED.md`'s "A table row's delete is the app's
  to wire", waiting for "two apps write the same row-menu Delete". What
  has changed since that row was written:
  - quick-jot writes the row-menu Delete twice (notes and snippets), each
    a wrapper holding `open` state that its `rowActions` sets;
  - homebase writes its row deletes as a cell instead
    (`SoftDeleteRowAction`, 3 uses, `size="sm"`).

  That is two apps writing a row delete, though in two ways.
- **Where:** DataTable's `rowActions` and DeleteAction.
- **Contract:** additive (a new row action kind).
- **Direction:** the row action takes the same props as DeleteAction
  (with I2's mutations), and the row's name for "Delete <name>?".
- **Outcome:** #629, which replaces `DEFERRED.md`'s row.

### I4. On a Phone, the Reason Field Waits to Be Tapped

- **Value:** low. **Effort:** small. **Confidence:** medium. Trying it on
  an iPhone would settle it.
- **Track:** design language (how the sheet opens).
- **What it would do:** for the person on a phone, the delete sheet opens
  without raising the keyboard when its reason is optional, so the Delete
  and Cancel buttons are in view.
- **Evidence:** the harness's `app/DeleteAction` Open With Reason fixture
  at 375px: the optional "Why" field has focus as the sheet opens. On a
  phone that brings up the keyboard over the sheet's buttons.
- **Where:** DeleteAction.
- **Contract:** additive.
- **Direction:** on a touch device, focus the sheet itself. The field
  takes focus when tapped.
- **Outcome:** Not now.

### Already Queued, Left Out

- **Landing on the list as it was after a delete:** homebase's 38
  `onDeleted` navigate to a remembered list path. That is the DataTable
  review's I4 (#600), which gives the list's address to `onDeleted` as
  well as `back.to`.
- **A required reason, or a choice of reasons:** `DEFERRED.md`, "`DeleteAction
  reason` is one optional textarea". One homebase delete passes `reason`.

## Questions for the Developer

None.

## How This Was Done

- **Harness** (`npm run harness` on :6185): `app/DeleteAction` Soft, Hard,
  Refused and Open With Reason. At 1366px and 375px (the bottom sheet),
  light and dark, on the Silver and Amber palettes, with the keyboard.
- **Apps:**
  - homebase: 58 DeleteActions in 57 files, every prop counted. 34 are
    soft and 24 hard. `verbDone` is never passed, and `reason` once.
    Its three wrappers were read.
  - quick-jot: its two row-menu deletes.
  - palm-datebook: deletes with its own dialog, to keep the app's own
    look. The developer chose that (its `BLOCKERS.md`, resolved), so it
    isn't an idea here.
- **Template:** `delete-widget-action.tsx`, read.
- **Similar apps** (ideas only):
  - Linear and Notion: a toast with Undo in place of a confirm for things
    that can come back.
  - GitHub: typing the name to confirm a large hard delete.
  - Neither is proposed. The package's confirm before Undo is a choice
    the dialogs standard made, and no app's hard delete is large enough
    for the second.
- **Faults found:** none. The soft default sentence promising a Deleted
  view is I1, not a fault: it is right for every app that has the view.
