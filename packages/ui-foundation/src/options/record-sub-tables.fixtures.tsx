import type { Meta, StoryObj } from '@/fixtures/types'
import { useState, type FormEvent, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { PencilIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { DataTable } from '@/components/app/data-table'
import { DateField } from '@/components/app/date-field'
import { DeleteAction } from '@/components/app/delete-action'
import { EditableValue } from '@/components/app/editable-value'
import { inPlace } from '@/components/app/edit-in-place-presets'
import { DateCell } from '@/components/app/row-edit-cells'
import { ListEditor } from '@/components/app/list-editor'
import { useListRows } from '@/hooks/use-list-rows'
import { OptionFrame } from './option-frame'

// Options page: what a record's own rows are drawn in. Every option is the
// same sub-table, an account's balances (homebase's balance history, the
// commonest shape of the ten): newest first, each a day, an amount and
// where it came from, corrected or deleted in its row, one row read-only
// (it comes from the account's funds), and a way to add one. "Today" is
// homebase's hand-built table; options 1 to 3 are drawn from today's parts
// (DataTable, ListEditor, the table primitives) where the part would grow,
// with no change to any component.
const meta: Meta = {
  title: 'Options/Record sub-tables',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

type Source = 'statement' | 'typed' | 'funds'

type Balance = { id: number; asOf: string; amount: number; source: Source }

const SOURCE_LABELS: Record<Source, string> = { statement: 'Statement', typed: 'Typed', funds: 'From funds' }

const BALANCES: Balance[] = [
  { id: 5, asOf: '2026-12-01', amount: 84210.55, source: 'statement' },
  { id: 4, asOf: '2026-11-01', amount: 82977.1, source: 'statement' },
  { id: 3, asOf: '2026-10-15', amount: 81400, source: 'typed' },
  { id: 2, asOf: '2026-10-01', amount: 80112.42, source: 'funds' },
  { id: 1, asOf: '2026-09-01', amount: 79018.66, source: 'statement' },
]

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`))

// DateField takes an id, not an aria-label: a hidden label names it.
function NamedDate({ id, name, value, onChange, readOnly }: { id: string; name: string; value: string; onChange: (day: string) => void; readOnly?: boolean }) {
  return (
    <span className="contents">
      <label htmlFor={id} className="sr-only">
        {name}
      </label>
      <DateField id={id} value={value} onChange={onChange} readOnly={readOnly} />
    </span>
  )
}

const later = <T,>(apply: () => T) => new Promise<T>((resolve) => setTimeout(() => resolve(apply()), 200))

function useBalances() {
  const [rows, setRows] = useState(BALANCES)
  const update = (id: number, change: Partial<Balance>) =>
    later(() => setRows((all) => all.map((row) => (row.id === id ? { ...row, ...change } : row)).sort((a, b) => b.asOf.localeCompare(a.asOf))))
  const remove = (id: number) => later(() => setRows((all) => all.filter((row) => row.id !== id)))
  const add = (value: { asOf: string; amount: number }) =>
    later(() => setRows((all) => [{ id: Math.max(0, ...all.map((row) => row.id)) + 1, source: 'typed' as const, ...value }, ...all].sort((a, b) => b.asOf.localeCompare(a.asOf))))
  return { rows, update, remove, add }
}

// The record's section around each option: its heading and a line on
// what the rows are, as an account's page has it.
function Section({ children }: { children: ReactNode }) {
  return (
    <section aria-labelledby="balances-heading" className="flex max-w-3xl flex-col gap-3 rounded-xl border border-border bg-card p-4 text-card-foreground max-sm:p-3">
      <div className="flex flex-col gap-0.5">
        <h2 id="balances-heading" className="type-section-title">
          Balances
        </h2>
        <p className="type-caption text-muted-foreground">A retirement account, newest first. A balance from its funds is changed through the funds.</p>
      </div>
      {children}
    </section>
  )
}

// ---------------------------------------------------------------------------
// Today: homebase's hand-built table. Add a Balance above the table opens a
// bordered form; a row's pencil turns the row into the same form.

function BalanceForm({ initial, submitLabel, onSave, onCancel, idPrefix }: { initial: { asOf: string; amount: string }; submitLabel: string; onSave: (value: { asOf: string; amount: number }) => Promise<unknown>; onCancel: () => void; idPrefix: string }) {
  const [asOf, setAsOf] = useState(initial.asOf)
  const [amount, setAmount] = useState(initial.amount)
  const submit = (event: FormEvent) => {
    event.preventDefault()
    void onSave({ asOf, amount: Number(amount) })
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 rounded-md border border-border p-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex flex-col gap-1.5 type-label">
          As Of
          <DateField id={`${idPrefix}-as-of`} value={asOf} onChange={setAsOf} />
        </label>
        <label className="flex flex-col gap-1.5 type-label">
          Balance
          <Input id={`${idPrefix}-amount`} inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="w-36" />
        </label>
      </div>
      <div className="flex gap-2">
        <Button type="submit" size="sm">
          {submitLabel}
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}

function TodayRow({ row, update, remove }: { row: Balance; update: (id: number, change: Partial<Balance>) => Promise<unknown>; remove: (id: number) => Promise<unknown> }) {
  const [editing, setEditing] = useState(false)
  const day = formatDay(row.asOf)
  if (editing)
    return (
      <TableRow>
        <TableCell colSpan={4}>
          <BalanceForm idPrefix={`balance-${row.id}`} initial={{ asOf: row.asOf, amount: String(row.amount) }} submitLabel="Save" onCancel={() => setEditing(false)} onSave={(change) => update(row.id, change).then(() => setEditing(false))} />
        </TableCell>
      </TableRow>
    )
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{day}</TableCell>
      <TableCell className="text-right tabular-nums">{money.format(row.amount)}</TableCell>
      <TableCell className="text-muted-foreground">{SOURCE_LABELS[row.source]}</TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {row.source !== 'funds' && (
          <>
            <Button size="icon-sm" variant="ghost" aria-label={`Edit the balance of ${day}`} onClick={() => setEditing(true)}>
              <PencilIcon />
            </Button>
            <DeleteAction kind="hard" size="sm" name={`the balance of ${day}`} onDelete={() => remove(row.id)} />
          </>
        )}
      </TableCell>
    </TableRow>
  )
}

function Today() {
  const { rows, update, remove, add } = useBalances()
  const [adding, setAdding] = useState(false)
  return (
    <Section>
      {adding ? (
        <BalanceForm idPrefix="new-balance" initial={{ asOf: '2026-12-11', amount: '' }} submitLabel="Add Balance" onCancel={() => setAdding(false)} onSave={(value) => add(value).then(() => setAdding(false))} />
      ) : (
        <div>
          <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
            <PlusIcon />
            Add a Balance
          </Button>
        </div>
      )}
      <Table aria-label="Balances">
        <TableHeader>
          <TableRow>
            <TableHead>As Of</TableHead>
            <TableHead className="text-right">Balance</TableHead>
            <TableHead>Source</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TodayRow key={row.id} row={row} update={update} remove={remove} />
          ))}
        </TableBody>
      </Table>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Option 1: RelatedTable grown. DataTable's rows, each value edited in its
// own cell (cell pattern 18), Delete a row action, and an add row at the
// foot under the columns it fills. Drawn with DataTable; its totals row
// stands in for the add row the option would add.

type UpdateBalance = (id: number, change: Partial<Balance>) => Promise<unknown>

function AsOfCell({ row, update }: { row: Balance; update: UpdateBalance }) {
  if (row.source === 'funds') return <span className="whitespace-nowrap">{formatDay(row.asOf)}</span>
  return <DateCell label={`Date of the ${formatDay(row.asOf)} balance`} value={row.asOf} save={(asOf) => update(row.id, { asOf: asOf ?? row.asOf })} />
}

function AmountCell({ row, update }: { row: Balance; update: UpdateBalance }) {
  if (row.source === 'funds') return <span className="tabular-nums">{money.format(row.amount)}</span>
  return (
    <EditableValue
      layout="inline"
      keepPencilRoom
      label={`Amount of the ${formatDay(row.asOf)} balance`}
      edit={inPlace.money({ value: row.amount, required: true, save: (amount) => update(row.id, { amount: Number(amount) }) })}
    />
  )
}

function grownColumns(update: UpdateBalance): LegacyColumnDef<Balance, unknown>[] {
  return [
    { id: 'asOf', header: 'As Of', cell: ({ row }) => <AsOfCell row={row.original} update={update} /> },
    { id: 'amount', header: 'Balance', meta: { align: 'right' }, cell: ({ row }) => <AmountCell row={row.original} update={update} /> },
    { id: 'source', header: 'Source', cell: ({ row }) => <span className="text-muted-foreground">{SOURCE_LABELS[row.original.source]}</span> },
  ]
}

const noop = () => {}

function useAddRowCells({ add }: { add: (value: { asOf: string; amount: number }) => Promise<unknown> }) {
  const [asOf, setAsOf] = useState('2026-12-11')
  const [amount, setAmount] = useState('')
  return {
    asOf: <NamedDate id="grown-new-as-of" name="New balance: as of" value={asOf} onChange={setAsOf} />,
    amount: <Input aria-label="New balance: balance" placeholder="$" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} className="ms-auto w-32 text-right font-normal" />,
    source: (
      <Button size="sm" onClick={() => amount && void add({ asOf, amount: Number(amount) }).then(() => setAmount(''))}>
        Add Balance
      </Button>
    ),
  }
}

function Grown() {
  const { rows, update, remove, add } = useBalances()
  const [columns] = useState(() => grownColumns(update))
  const addCells = useAddRowCells({ add })
  return (
    <Section>
      <DataTable
        columns={columns}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={rows.length || 1}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        limit={50}
        rowName={(row) => `the balance of ${formatDay(row.asOf)}`}
        rowActions={(row) =>
          row.source === 'funds' ? [] : [{ label: 'Delete', icon: Trash2Icon, tone: 'destructive', delete: { kind: 'hard', onDelete: () => remove(row.id) } }]
        }
        totals={{ label: <span className="flex items-center gap-2 font-normal">{addCells.asOf}</span>, cells: { amount: addCells.amount, source: addCells.source } }}
      />
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Option 2: ListEditor grown. Every row's fields open at once, under
// column headings, with Remove beside each; Add appends a blank row and
// the list saves together. Drawn with ListEditor and useListRows; its
// move buttons are hidden, as the option's `reorder={false}` would.

type Draft = { asOf: string; amount: string; source: Source }

const HIDE_ORDER = '[&_[data-slot=list-editor-row-buttons]_button:not([data-remove])]:hidden'

function Grid() {
  const [saved, setSaved] = useState<Draft[]>(() => BALANCES.map((row) => ({ asOf: row.asOf, amount: row.amount.toFixed(2), source: row.source })))
  const [draft, setDraft] = useState(saved)
  const rows = useListRows(draft, setDraft, { newItem: (): Draft => ({ asOf: '2026-12-11', amount: '', source: 'typed' }) })
  const set = (index: number, change: Partial<Draft>) => setDraft((all) => all.map((row, at) => (at === index ? { ...row, ...change } : row)))
  const changed = JSON.stringify(saved) !== JSON.stringify(draft)
  return (
    <Section>
      <div className={`flex flex-col gap-2 ${HIDE_ORDER}`}>
        <div aria-hidden="true" className="grid grid-cols-[10rem_8rem_minmax(0,1fr)] gap-2 pe-9 type-label text-muted-foreground max-sm:hidden">
          <span>As Of</span>
          <span className="text-right">Balance</span>
          <span>Source</span>
        </div>
        <ListEditor
          {...rows}
          aria-label="Balances"
          itemName={(index) => `the balance of ${formatDay(draft[index]?.asOf ?? '2026-12-11')}`}
          addLabel="Add a balance"
          renderItem={(index) => {
            const row = draft[index]
            if (!row) return null
            // A row from the funds reads as text: it's changed through the funds.
            if (row.source === 'funds')
              return (
                <div className="grid w-full grid-cols-[10rem_8rem_minmax(0,1fr)] items-center gap-2 px-3 type-body max-sm:grid-cols-2">
                  <span>{formatDay(row.asOf)}</span>
                  <span className="text-right tabular-nums">{money.format(Number(row.amount))}</span>
                  <span className="text-muted-foreground max-sm:col-span-2">{SOURCE_LABELS[row.source]}</span>
                </div>
              )
            return (
              <div className="grid w-full grid-cols-[10rem_8rem_minmax(0,1fr)] items-center gap-2 max-sm:grid-cols-2">
                <NamedDate id={`grid-as-of-${rows.items[index]?.id}`} name={`As of, row ${index + 1}`} value={row.asOf} onChange={(asOf) => set(index, { asOf })} />
                <Input aria-label={`Balance, row ${index + 1}`} inputMode="decimal" value={row.amount} onChange={(event) => set(index, { amount: event.target.value })} className="text-right" />
                <span className="type-body text-muted-foreground max-sm:col-span-2">{SOURCE_LABELS[row.source]}</span>
              </div>
            )
          }}
        />
        <div className="flex gap-2 pt-1">
          <Button size="sm" disabled={!changed} onClick={() => setSaved(draft)}>
            Save Balances
          </Button>
          <Button size="sm" variant="outline" disabled={!changed} onClick={() => setDraft(saved)}>
            Undo Changes
          </Button>
        </div>
      </div>
    </Section>
  )
}

// ---------------------------------------------------------------------------
// Option 3: a part of its own. Rows read as text; Edit turns one row's
// cells into fields where they stand, with Save and Cancel in its last
// cell, one row at a time. The add row sits at the foot and opens the
// same way. Drawn with the table primitives, as the part would be.

function RowFields({ id, asOf, amount, setAsOf, setAmount, name }: { id: string; asOf: string; amount: string; setAsOf: (day: string) => void; setAmount: (text: string) => void; name: string }) {
  return (
    <>
      <TableCell className="py-1.5">
        <NamedDate id={`own-${id}-as-of`} name={`${name}: as of`} value={asOf} onChange={setAsOf} />
      </TableCell>
      <TableCell className="py-1.5 text-right">
        <Input aria-label={`${name}: balance`} inputMode="decimal" placeholder="$" value={amount} onChange={(event) => setAmount(event.target.value)} className="ms-auto w-32 text-right" />
      </TableCell>
    </>
  )
}

function OwnRow({ row, open, onOpen, onClose, update, remove }: { row: Balance; open: boolean; onOpen: () => void; onClose: () => void; update: UpdateBalance; remove: (id: number) => Promise<unknown> }) {
  const [asOf, setAsOf] = useState(row.asOf)
  const [amount, setAmount] = useState(row.amount.toFixed(2))
  const day = formatDay(row.asOf)
  if (open)
    return (
      <TableRow className="bg-muted/50 hover:bg-muted/50">
        <RowFields id={String(row.id)} name={`The balance of ${day}`} asOf={asOf} amount={amount} setAsOf={setAsOf} setAmount={setAmount} />
        <TableCell className="text-muted-foreground">{SOURCE_LABELS[row.source]}</TableCell>
        <TableCell className="py-1.5 text-right whitespace-nowrap">
          <Button size="sm" onClick={() => void update(row.id, { asOf, amount: Number(amount) }).then(onClose)}>
            Save
          </Button>
          <Button size="sm" variant="ghost" className="ms-1" onClick={onClose}>
            Cancel
          </Button>
        </TableCell>
      </TableRow>
    )
  return (
    <TableRow>
      <TableCell className="whitespace-nowrap">{day}</TableCell>
      <TableCell className="text-right tabular-nums">{money.format(row.amount)}</TableCell>
      <TableCell className="text-muted-foreground">{SOURCE_LABELS[row.source]}</TableCell>
      <TableCell className="text-right whitespace-nowrap">
        {row.source !== 'funds' && (
          <>
            <Button size="icon-sm" variant="ghost" aria-label={`Edit the balance of ${day}`} onClick={onOpen}>
              <PencilIcon />
            </Button>
            <DeleteAction kind="hard" size="sm" name={`the balance of ${day}`} onDelete={() => remove(row.id)} />
          </>
        )}
      </TableCell>
    </TableRow>
  )
}

function Own() {
  const { rows, update, remove, add } = useBalances()
  const [open, setOpen] = useState<number | 'new' | null>(null)
  const [asOf, setAsOf] = useState('2026-12-11')
  const [amount, setAmount] = useState('')
  return (
    <Section>
      <Table aria-label="Balances">
        <TableHeader>
          <TableRow>
            <TableHead>As Of</TableHead>
            <TableHead className="text-right">Balance</TableHead>
            <TableHead>Source</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <OwnRow key={row.id} row={row} open={open === row.id} onOpen={() => setOpen(row.id)} onClose={() => setOpen(null)} update={update} remove={remove} />
          ))}
        </TableBody>
        <TableFooter className="bg-transparent">
          {open === 'new' ? (
            <TableRow className="bg-muted/50 hover:bg-muted/50">
              <RowFields id="new" name="New balance" asOf={asOf} amount={amount} setAsOf={setAsOf} setAmount={setAmount} />
              <TableCell className="font-normal text-muted-foreground">Typed</TableCell>
              <TableCell className="py-1.5 text-right whitespace-nowrap">
                <Button size="sm" onClick={() => amount && void add({ asOf, amount: Number(amount) }).then(() => (setAmount(''), setOpen(null)))}>
                  Add
                </Button>
                <Button size="sm" variant="ghost" className="ms-1" onClick={() => setOpen(null)}>
                  Cancel
                </Button>
              </TableCell>
            </TableRow>
          ) : (
            <TableRow className="hover:bg-transparent">
              <TableCell colSpan={4} className="py-1.5 font-normal">
                <Button size="sm" variant="ghost" onClick={() => setOpen('new')}>
                  <PlusIcon />
                  Add a Balance
                </Button>
              </TableCell>
            </TableRow>
          )}
        </TableFooter>
      </Table>
    </Section>
  )
}

// ---------------------------------------------------------------------------

// Editing in place asks before leaving a page mid-edit, which needs a router.
function InRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: children }]))
  return <RouterProvider router={router} />
}

export const TodayStory: StoryObj = {
  name: "Today: homebase's hand-built table",
  render: () => (
    <OptionFrame
      className="max-sm:p-3"
      number={0}
      name="A hand-built Table"
      what="For reference. Each page draws Table, TableRow and TableCell itself: Add a Balance above opens a bordered form, a row's pencil turns the row into the same form, Delete confirms. About ninety lines a page, and each page differs a little."
    >
      <InRouter>
        <Today />
      </InRouter>
    </OptionFrame>
  ),
}

export const Option1: StoryObj = {
  name: 'Option 1: RelatedTable grown',
  render: () => (
    <OptionFrame
      className="max-sm:p-3"
      number={1}
      name="RelatedTable grown: each value edited in its cell"
      recommended
      what="DataTable's rows, as every list's: each value is an editable value in its cell (cell pattern 18), one cell open at a time; Delete is the row's action; the add row sits at the foot under the columns it fills. A read-only row simply has no pencils."
      code={`<RelatedTable columns={BALANCE_COLUMNS} data={rows} total={rows.length} limit={null}
  rowActions={(b) => b.fromFunds ? [] : [deleteRow(b)]}
  add={{ label: 'Add Balance', fields: { asOf: addField.date({ initial: today }), amount: addField.money() },
         create: (draft) => add.mutateAsync(draft) }} />`}
    >
      <InRouter>
        <Grown />
      </InRouter>
    </OptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: ListEditor grown',
  render: () => (
    <OptionFrame
      className="max-sm:p-3"
      number={2}
      name="ListEditor grown: every row open, saved together"
      what="ListEditor's rows under column headings, every row's fields open at once, Remove beside each, Add a blank row; the list is a draft saved with Save Balances. Made for a list that saves as one (a form's field array, a paycheck's lines), so each balance's own save is lost."
      code={`const rows = useListRows(draft, setDraft, { newItem })
<ListEditor {...rows} layout="table" reorder={false} itemNoun="balance"
  columns={[{ id: 'asOf', header: 'As Of' }, { id: 'amount', header: 'Balance', align: 'end' }, …]}
  renderCell={(index, column) => …} />`}
    >
      <InRouter>
        <Grid />
      </InRouter>
    </OptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: a part of its own',
  render: () => (
    <OptionFrame
      className="max-sm:p-3"
      number={3}
      name="A part of its own: a row opens to its fields"
      what="Rows read as text; a row's pencil turns its cells into fields where they stand, Save and Cancel in its last cell, one row at a time. Add a Balance at the foot opens a blank row the same way. Today's pages, made one part."
      code={`<RecordRows label="Balances" rows={rows} isLoading={…} error={…}
  columns={[{ id: 'asOf', header: 'As Of', value: (b) => formatDay(b.asOf), field: rowField.date('asOf') }, …]}
  locked={(b) => b.fromFunds} save={(b, change) => update.mutateAsync({ id: b.id, change })}
  add={{ label: 'Add a Balance', create: (draft) => add.mutateAsync(draft) }}
  remove={{ kind: 'hard', name: (b) => \`the balance of \${formatDay(b.asOf)}\`, run: (b) => remove.mutateAsync(b.id) }} />`}
    >
      <InRouter>
        <Own />
      </InRouter>
    </OptionFrame>
  ),
}
