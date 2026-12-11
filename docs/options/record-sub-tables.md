# A Record's Own Rows: What Draws Them

**The question:** a record's own rows (an account's balances, a fund's
balances, a purchase's listings, an item's prices, an account's funds) are
drawn today in a `Table` each page builds by hand, with rows edited in
place and an add row. What should draw them: `RelatedTable` grown,
`ListEditor` grown, or a part of its own?

Every option is the same sub-table: an account's balances, homebase's
commonest shape of the ten. Newest first, each a day, an amount and where
it came from, corrected or deleted in its row; one row is read-only (it
comes from the account's funds); and a way to add one. The `-edit`
screenshots show the Nov 1 balance being corrected. The `phone-` ones are
375px wide. Each option is drawn from today's parts where the part would
grow (DataTable, ListEditor, the table primitives), with no component
changed. The review behind it, with the survey of every page:
[`../reviews/2026-12-11-record-sub-tables.md`](../reviews/2026-12-11-record-sub-tables.md).

Harness while deciding: `Options/Record sub-tables`
(`packages/ui-foundation/src/options/record-sub-tables.fixtures.tsx`).

## Today: A Hand-Built Table (For Reference)

![](record-sub-tables/0-light.png) ![](record-sub-tables/0-dark.png) ·
editing: ![](record-sub-tables/0-edit-light.png) ![](record-sub-tables/0-edit-dark.png) ·
phone: ![](record-sub-tables/0-phone-light.png) ![](record-sub-tables/0-phone-dark.png)

- **What it does:** Add a Balance above the table opens a bordered form; a
  row's pencil turns the row into the same form; Delete confirms.
- **What it costs:** about 90 lines a page, each page a little different
  (where Add sits, what a row's edit looks like, how the phone sees it).

## 1. RelatedTable Grown: Each Value Edited in Its Cell (Recommended)

![](record-sub-tables/1-light.png) ![](record-sub-tables/1-dark.png) ·
editing: ![](record-sub-tables/1-edit-light.png) ![](record-sub-tables/1-edit-dark.png) ·
phone: ![](record-sub-tables/1-phone-light.png) ![](record-sub-tables/1-phone-dark.png)

- **What it does:** DataTable's rows, as on every list. Each value is an
  editable value in its cell (cell pattern 18), one cell open at a time,
  "Saving…" and a refusal in the cell. Delete is the row's action. An add
  row sits at the foot, its fields under the columns they fill. A
  read-only row has no pencils.
- **What it costs:** an `add` row on DataTable (the screenshot uses its
  totals row as a stand-in), `opens` made optional on RelatedTable for rows
  that open nothing, and `limit={null}` for all of a record's rows. A
  phone shape that keeps the cells editable: on a phone the table scrolls
  sideways today, as the hand-built ones do. All additive.

## 2. ListEditor Grown: Every Row Open, Saved Together

![](record-sub-tables/2-light.png) ![](record-sub-tables/2-dark.png) ·
phone: ![](record-sub-tables/2-phone-light.png) ![](record-sub-tables/2-phone-dark.png)

- **What it does:** ListEditor's rows under column headings, every row's
  fields open at once, Remove beside each, Add a blank row. The list is a
  draft, saved with Save Balances.
- **What it costs:** `layout="table"` with columns and `reorder={false}` on
  ListEditor, additive. It fits a list that saves as one (a paycheck's
  lines, a program's items, a reading list's order), not rows the server
  saves one at a time: each balance's own save, its own refusal and its
  Delete's confirm are lost, and a page of open fields reads as a form, not
  a record.

## 3. A Part of Its Own: A Row Opens to Its Fields

![](record-sub-tables/3-light.png) ![](record-sub-tables/3-dark.png) ·
editing: ![](record-sub-tables/3-edit-light.png) ![](record-sub-tables/3-edit-dark.png) ·
phone: ![](record-sub-tables/3-phone-light.png) ![](record-sub-tables/3-phone-dark.png)

- **What it does:** rows read as text. A row's pencil turns its cells into
  fields where they stand, with Save and Cancel in its last cell, one row
  at a time. Add a Balance at the foot opens a blank row the same way.
  Today's pages, made one part.
- **What it costs:** a new composite (`RecordRows`) with its own states,
  phone shape, specs and conventions entry. Additive, but the most to
  build, and a second way to edit a table's rows beside cell pattern 18.
  A row of many values (an item's eight) makes a wide row of fields.

**Recommended: 1.** It covers the most pages (9 of the 10 hand-built tables, against
3 for option 2, one of them already ListEditor, and 4 fully for option 3), it's the editing in place every
list and record already has, and it adds to parts apps know rather than
making a new one.
