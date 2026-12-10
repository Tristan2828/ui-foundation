# EditableValue: Improvement Review

**Status:** `/improve` (Opus · high), package 6.22.1. Covers
`EditableValue` and the edit-in-place pieces it stands on
(`editInPlace`, the `inPlace` presets, `EditInPlaceScope`, the row-edit
cells). Drawn from the package's code (`editable-value.tsx`,
`edit-in-place.ts`, `edit-in-place-presets.tsx`, `row-edit-cells.tsx`),
the conventions (`cell-patterns.md` §18, `add-an-entity.md` "The record
view", `ARCHITECTURE.md` editing in place), the fixtures harness running,
the three apps' code and the template, and similar apps (Notion, Airtable,
Linear).

## Summary

Editing in place is how homebase's record pages work: 55 EditableValues,
43 editable titles, and rail facts edited in place on nearly every view.
The biggest thing an app builds around it is the bridge from its form.
Homebase wrote `recordEdits` (205 lines, used in 24 files). For each
field it takes the record's form values, the form's zod schema, the
form's conversion to the wire and its save, and gives back an
edit-in-place setup that refuses what the form refuses and sends only the
keys that changed. The playbook asks for exactly that ("a field edited in
place and the same field in the form refuse the same things"), and every
app would otherwise write it again (I1). Next come the row-edit cells
homebase wrote for itself (text, a day, a rating, several choices; I2),
and the hidden pencil that leaves a gap inside a line of text (I3).

## Ideas

### I1. A Record's Edits From Its Form

- **Value:** high. **Effort:** medium. **Confidence:** high.
- **Track:** structure. Homebase's record views need it (24 files), and
  the template builds the same thing by hand.
- **What it would do:** for the agent building a record view, one call
  takes the form's values, schema, wire conversion and save, and returns
  each field's edit-in-place setup:
  - each field is checked by the form's own rule, with its words;
  - the save sends only the wire keys that changed;
  - fields that must travel together go together.

  The view and the form then can't drift apart.
- **Evidence:**
  - homebase's `components/record-edits/record-edits.tsx` and
    `form-presets.ts` (`recordEdits`, `formInPlace`) do this, and are
    used in 24 files. The header says every module's record views use it.
    One module's own copy was folded into it.
  - The template's `widget-view.tsx` calls `editInPlace` seven times with
    controls shared from `widget-fields.tsx`, wiring each save by hand.
- **Where:** the edit-in-place module (a new export beside
  `editInPlace`), with a step in `add-an-entity.md` "The record view".
- **Contract:** additive (a new export).
- **Direction:**
  - start from homebase's shape, rewritten for the package (copy no app
    code);
  - a form value's "none" is `''` while a preset's draft is `null`;
    handle that once;
  - the generic part only: an app's own controls (a markdown note, a few
    picks) stay its own.
- **Outcome:** #639.

### I2. Row-Edit Cells for Text, a Day, a Rating and Several Choices

- **Value:** medium. **Effort:** medium. **Confidence:** high.
- **Track:** structure. Homebase's media lists need it (4 files).
- **What it would do:** for the agent, the cells a list edited in its
  rows needs beyond `NameCell`, `ChoiceCell` and `LinkCell`:
  - a text cell;
  - a day cell, using `DateField`;
  - a rating cell;
  - a cell for several choices;
  - a choice that can be empty.
- **Evidence:** homebase's `media/shared/watchlist-cells.tsx` was written
  "beside" the package's row-edit cells and holds `TextValueCell` (13
  uses in 4 files), `OptionalChoiceCell` (4), `RatingCell` (3),
  `MultiChoiceCell` (3) and `DateCell` (2). Its `DateCell` uses a native
  `type="date"` input, not `DateField`, so those cells look and type
  differently from every other day in the app.
- **Where:** `row-edit-cells.tsx`.
- **Contract:** additive (new exports).
- **Direction:** each cell is a thin `EditableValue` over the matching
  `inPlace` preset, named for its column, as the three today are.
- **Outcome:** #640.

### I3. An Inline Value's Pencil Takes No Room at Rest

- **Value:** medium. **Effort:** small. **Confidence:** high.
- **Track:** design language.
- **What it would do:** for the person, a value edited in place inside
  a line of text ("Pain specialist · Clinic") sits flush, with no gap
  where its hidden pencil waits.
- **Evidence:**
  - homebase's health docs record "a gap before the '·'" because "an
    inline `EditableValue` keeps its hidden pencil's width". Its stopgap
    hangs the pencil outside.
  - quick-jot's snippet page cancels the same room with
    `className="-mx-1.5 w-[calc(100%+var(--spacing)*3)]"`.
  - The code reserves the room on purpose, so nothing moves on hover
    (`InlinePencilRoom`).
- **Where:** EditableValue (`InlinePencilRoom`).
- **Contract:** additive (`keepPencilRoom` keeps today's behaviour).
- **Direction:** at rest the pencil overlays the space after the value
  rather than adding to it, and nothing beside it moves on hover. Needs
  a look.
- **Outcome:** #641.

### I4. An Empty Value Draws Its Own Empty Line

- **Value:** medium. **Effort:** small. **Confidence:** medium. It's worth
  checking why the apps pass children rather than relying on
  `edit.shown`.
- **Track:** structure. Homebase's record views need it.
- **What it would do:** for the agent, an `EditableValue` whose value is
  empty shows the package's empty text without the app writing a
  fallback.
- **Evidence:** homebase's EditableValues mostly pass children of the
  form `{x || <EmptyText className="…" />}` (30 or more uses) or
  `{x || <span className="italic">No …</span>}` (7). Each is a
  hand-written empty state, and two different looks.
- **Where:** EditableValue (children with an empty fallback) and the
  presets' `shown`.
- **Contract:** additive (an optional `empty`, or a rule that empty
  children show the empty text).
- **Direction:** the empty look is `EmptyText`'s, one style everywhere.
- **Outcome:** #642.

### Already Queued, Left Out

- **Leaving during a save drops the navigation:** `DEFERRED.md` "Next"
  step 13.
- **A strip figure takes `edit`:** #537.
- **A click-to-open value that unmounts with a changed draft drops it:**
  `DEFERRED.md`.
- **A preset for long text, a yes/no and more:** `DEFERRED.md`, "The
  `inPlace` presets cover the plain kinds only". I2's cells are row
  cells over presets that exist, except the several-choices cell.

## Questions for the Developer

### Q1. Inline as the Default Layout, at the Next Major

Homebase passes `layout="inline"` on 54 of its 55 EditableValues, and
quick-jot's three sit inline too. The default is `"block"`. Changing it
is breaking (every block value an app didn't mark would change shape),
so it waits for a major.

**Recommendation:** a `DEFERRED.md` row for the next major, with an
upgrade step ("pass `layout="block"` where you relied on the default").
**Fable · high.** **Outcome:** `DEFERRED.md`, "`EditableValue` is
`layout="block"` by default, though nearly every use is inline".

## How This Was Done

- **Harness** (`npm run harness` on :6185):
  - `app/EditableValue` Inline In A Line, `app/EditInPlacePresets` and
    `app/EntityView` Record Standard (its facts and title edited in
    place);
  - at 1366px and 375px, light and dark, with the keyboard (Enter to
    open, Escape to cancel).
- **Apps:**
  - homebase: 55 EditableValues in 29 files, every prop counted. Never
    passed: `look`, `keepPencilRoom` and `saveStatusPlace`. Also read:
    `record-edits/` (`recordEdits`, `formInPlace`) and
    `media/shared/watchlist-cells.tsx`.
  - quick-jot: 3 uses, with `saveStatusPlace` and a className that
    cancels the pencil's room.
  - palm-datebook: none.
- **Template:** `widget-view.tsx` and `widget-fields.tsx`, read.
- **Similar apps** (ideas only):
  - Notion and Airtable: a property edited where it's shown, with no
    reserved room.
  - Linear: properties saved on pick.
- **Faults found:** none.
