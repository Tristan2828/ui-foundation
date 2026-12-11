# A Record's Own Sub-Tables

The DataTable review's Q2
([`2026-12-09-data-table-improvements.md`](2026-12-09-data-table-improvements.md)),
taken up now that `useListRows` has shipped: about ten homebase record
pages draw a hand-built `Table` for a record's own rows, while
`RelatedTable` is used in 2 files. Is a record's sub-table `RelatedTable`'s
job, `ListEditor`'s, or a part of its own?

**Track:** structure. Homebase's pages are the real need.
**Pictures:** [`../options/record-sub-tables.md`](../options/record-sub-tables.md),
each option at 1280px and 375px in both themes, drawn on one real-shaped
sub-table (an account's balances).
**Recommendation:** option 1, RelatedTable grown. **Outcome:** the
developer picked option 1; built in 6.31.0 (`CHANGELOG.md`). The phone
shape is `DEFERRED.md`, "A record's own rows scroll sideways on a phone".

## What the Pages Do

Read from homebase's `src/modules/**`, counts and shapes only.

| Page (file) | Rows | How a row changes | Add | Order |
|---|---|---|---|---|
| An account's balances (`finance/accounts/balance-history.tsx`) | day, amount, source; one kind read-only | pencil turns the row into a form | a button above opens a form | newest first |
| A fund's balances (`finance/holdings/fund-history.tsx`) | day, amount, shares, source | the same | — (added with the account's) | newest first |
| A purchase's listings (`finance/purchases/price-history.tsx`) | checked, store, price, listing | Remove only (hard) | a form below | newest first |
| An item's prices (`finance/price-book/grocery-item-view.tsx`) | rank, store, product, quantity, price, per unit | each value an `EditableValue` in its cell; a preferred toggle; More folds out four more values and actions | a blank row at the foot (two lines) | cheapest first |
| An account's funds (`finance/holdings/holdings-section.tsx`) | nine columns | cells edited in place (`NameCell`, `ChoiceCell`); balances fold out; Mark sold, Delete | Add fund form; a batch "fund balances" form | as held; sold ones collapsed |
| A paycheck's lines (`finance/paycheck/paycheck-page.tsx`) | line, goes to, three money columns, grouped by kind | read-only; New Version edits a draft of every line | Add Line, Save Lines | grouped |
| A program's items (`health/protocols/protocol-item-editor.tsx`) | exercise, dose, block and times | a row opens to its fields, one at a time | a search box | by hand, by phase |
| Items naming an exercise (`health/protocols/protocol-item-list.tsx`) | program, dose, time | read-only, linked | — | — |
| A reading list's comics (`media/reading-lists/reading-list-comics.tsx`) | number, title, six facts, read | a tick; Edit order is already `ListEditor` | `ListEditor`'s add | by hand |
| A source's last fetches (`news/source-view.tsx`) | when, found, kept, why not | read-only | — | newest first |
| `RelatedTable` (`health/providers/provider-related.tsx`, `health/shared/bears-on.tsx`) | other records, each opening its page | — | — | newest ten, View all |

Left out as not a record's rows: the training overview's grids, the
printed sheets, the timer's setup.

**The pattern:** a record's rows are mostly the server's collection (each
row its own record, saved alone, newest or cheapest first), not a list the
record saves as one. They read as a table and change in place. Two pages
are the other kind: a draft list saved together (a paycheck's lines) and a
list ordered by hand (a program's items, a reading list's order).

## The Options

### 1. RelatedTable Grown: Each Value Edited in Its Cell (Recommended)

```tsx
<RelatedTable
  columns={BALANCE_COLUMNS}          // cells are pattern 18's (DateCell, EditableValue over inPlace.money)
  data={balances.data?.items ?? []} total={balances.data?.total ?? 0}
  isLoading={…} error={…} onRetry={…}
  limit={null}                       // new: every row, no View all
  // opens left out: new, the rows open nothing
  rowActions={(b) => (b.fromFunds ? [] : [{ label: 'Delete', icon: Trash2Icon, tone: 'destructive', delete: { kind: 'hard', onDelete: () => remove.mutateAsync(b.id) } }])}
  add={{                             // new, on DataTable: a row at the foot
    label: 'Add Balance',
    fields: { asOf: addField.date({ initial: today }), amount: addField.money({ required: true }) },
    create: (draft) => add.mutateAsync(draft),
  }}
  detailPanel={(price) => <PriceMore price={price} />}   // already DataTable's: an item's More
/>
```

- **Covers:** 9 of the 10 pages. Balances, fund balances, listings,
  prices (More is `detailPanel`, the preferred toggle a cell), funds (the
  balances fold-out is `detailPanel`; the batch form stays the page's),
  the paycheck's read table (`groupBy`, `totals`), items naming an
  exercise and a source's fetches (read-only, `opens` optional), a reading
  list's read table (`highlightRow`). Not a program's items, which are
  ordered by hand.
- **Costs:** DataTable's `add` row (fields under their columns, Enter or
  Add, a refusal under the row, the box keeping the caret); `opens`
  optional on RelatedTable; `limit={null}`; a phone shape for rows whose
  cells stay editable (`phoneRow` is a link today), else the table scrolls
  sideways as the hand-built ones do. Specs for each. Pattern 26 grows a
  "the record's own rows" half.
- **Additive:** yes. New optional props; a required prop made optional.
- **Against it:** the name. "Related" reads as other records; it would now
  draw the record's own rows too. Keeping one part for "a table inside a
  record" is simpler than a second name for the same DataTable.

### 2. ListEditor Grown: Every Row Open, Saved Together

```tsx
const rows = useListRows(draft, setDraft, { newItem: () => ({ asOf: today, amount: '' }) })
<ListEditor {...rows} layout="table" reorder={false} itemNoun="balance"
  columns={[{ id: 'asOf', header: 'As Of' }, { id: 'amount', header: 'Balance', align: 'end' }, { id: 'source', header: 'Source' }]}
  renderCell={(index, column) => …} />
<Button onClick={() => save(draft)}>Save Balances</Button>
```

- **Covers:** 3 of the 10, one already ListEditor: a paycheck's lines
  (its New Version editor), a program's items (with `summary`, one row
  open at a time), a reading list's order (today).
- **Costs:** `layout="table"`, `columns`, `renderCell` and
  `reorder={false}` on ListEditor; a phone shape (rows stack today).
- **Additive:** yes.
- **Against it:** ListEditor is for a value saved as one. The server's
  rows would need a diff to turn one Save into creates, updates and
  deletes; each row's own refusal and Delete's confirm are lost; and a
  record shows a form, every value boxed, where it reads elsewhere as text.

### 3. A Part of Its Own: A Row Opens to Its Fields

```tsx
<RecordRows label="Balances" rows={balances.data?.items} isLoading={…} error={…} onRetry={…}
  columns={[
    { id: 'asOf', header: 'As Of', value: (b) => formatDay(b.asOf), field: rowField.date('asOf') },
    { id: 'amount', header: 'Balance', align: 'end', value: (b) => formatMoney(b.amount), field: rowField.money('amount') },
    { id: 'source', header: 'Source', value: (b) => SOURCE_LABELS[b.source] },
  ]}
  locked={(b) => b.fromFunds}
  save={(b, change) => update.mutateAsync({ id: b.id, change })}
  add={{ label: 'Add a Balance', create: (draft) => add.mutateAsync(draft) }}
  remove={{ kind: 'hard', name: (b) => `the balance of ${formatDay(b.asOf)}`, run: (b) => remove.mutateAsync(b.id) }} />
```

- **Covers:** 4 of the 10 fully (balances, fund balances, listings, a
  program's items without its order), 2 in part (prices and funds edit
  each value alone today; a row of eight fields is wide).
- **Costs:** a new composite: loading, empty, error, the leave prompt,
  one row open at a time, a refused save in its row, a phone shape,
  specs, a conventions entry. The most to build.
- **Additive:** yes.
- **Against it:** a second way to edit a table's rows beside cell pattern
  18, which every list and record view already uses; homebase's own
  newer pages (prices, funds) chose per-cell editing.

## Recommendation

**Option 1.** Most of these rows are the server's, each saved alone, and
the package already edits such rows in place, cell by cell, on every list
(pattern 18). What's missing is small: an add row, rows that open nothing,
and no cap. It covers 9 of the 10 pages, adds only optional props, and
leaves ListEditor to what it's for (a list saved as one, ordered by
hand). The phone is the open part: an editable row on a phone needs its own
shape, which the build would show as its own options.

Not now, whichever is picked: the paycheck's draft editor and a program's
items stay as they are (option 2's ground), and so does the batch "fund
balances" form.

## How This Was Done

- **Apps:** homebase's `src/modules/**`, every file drawing `TableRow`
  or `RelatedTable`, read for its shape. Counts and patterns only.
- **Package:** `related-table.tsx`, `list-editor.tsx`, `use-list-rows.ts`,
  `data-table.tsx`'s props, `row-edit-cells.tsx`, cell patterns 18 and 26.
- **Harness:** `Options/Record sub-tables`, each option at 1280px and
  375px, light and dark, plus a correction in progress; axe passes on each
  story in both themes.
