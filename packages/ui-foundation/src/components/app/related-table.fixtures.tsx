import type { Meta, StoryObj } from '@/fixtures/types'
import { useRef, useState, type ReactNode } from 'react'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { Trash2Icon } from 'lucide-react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Input } from '@/components/ui/input'
import { DateField } from './date-field'
import { EditableValue } from './editable-value'
import { inPlace } from './edit-in-place-presets'
import { RelatedTable } from './related-table'
import { DateCell } from './row-edit-cells'
import type { CategorySlot } from './module-card'
import { Button } from '@/components/ui/button'

// RelatedTable drawing a record's own rows (cell pattern 26, "A record's
// own rows"; e2e/related-table.spec.ts): an account's balances, all of
// them, newest first. Each day and amount is edited in its cell, Delete is
// the row's action, and the add row at the foot adds one (Enter or Add
// Balance). The row from the account's funds is read-only. A blank amount
// is refused before sending; an amount of 0 is refused as a server would.
// On a phone, Source folds under As Of (`meta.phoneUnder`).
// - OwnRows: five balances.
// - OwnRowsEmpty: none yet: the empty title in a row, then the add row.
// - GroupedLines: an invoice's lines by kind, each heading a colour dot,
//   its line count and its sums under Amount and Tax (`groupTotals`; on a
//   phone Rate folds under Qty and Tax under Amount, so it fits), then two totals rows: the total, then
//   what's due after the deposit. Named "Invoice Lines" (`aria-label`).
// - LinesWithPanel: the same lines, ungrouped and wider (they scroll
//   sideways on a phone, the scroll box a tab stop while they do); a
//   line's More opens it in the wide panel (`detailWidth="wide"`,
//   controlled by `detailRow`), its payments a table of their own.
// - PanelInNarrowCard: the same lines and panel, Fitting open, in a card
//   area 38.75rem wide (narrower than a laptop's screen): the panel takes at
//   most half the card, the lines the rest (e2e/related-table-widths.spec.ts).
// - PanelInNarrowCardFull: the same with `width="full"`.
// - AddRowDate: the balances with Dec 12, 2026 in the add row's day, as an
//   app's Finance has it: on a phone the whole day shows, and the page
//   doesn't scroll sideways (e2e/related-table-widths.spec.ts).
// A record's related lists (capped, View all) are app/DataTable tools'
// Related story.
const meta: Meta = {
  title: 'app/RelatedTable',
  parameters: { controls: { disable: true } },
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

const REFUSED: AppError = { kind: 'validation', message: 'A balance of $0.00 isn’t taken: delete the account instead.' }

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const dayFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' })
const formatDay = (day: string) => dayFormat.format(new Date(`${day}T00:00:00Z`))
const newestFirst = (rows: Balance[]) => [...rows].sort((a, b) => b.asOf.localeCompare(a.asOf))

const later = <T,>(apply: () => T) => new Promise<T>((resolve) => setTimeout(() => resolve(apply()), 300))

type Update = (id: number, change: Partial<Balance>) => Promise<unknown>

// Each cell is its own component, as in an app, where it calls the
// record's save hook.
function AsOfCell({ row, update }: { row: Balance; update: Update }) {
  if (row.source === 'funds') return <span className="whitespace-nowrap">{formatDay(row.asOf)}</span>
  return <DateCell label={`Day of the ${formatDay(row.asOf)} balance`} value={row.asOf} save={(asOf) => update(row.id, { asOf: asOf ?? row.asOf })} />
}

function AmountCell({ row, update }: { row: Balance; update: Update }) {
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

function balanceColumns(update: Update): LegacyColumnDef<Balance, unknown>[] {
  return [
    { id: 'asOf', header: 'As Of', cell: ({ row }) => <AsOfCell row={row.original} update={update} /> },
    { id: 'amount', header: 'Balance', meta: { align: 'right' }, cell: ({ row }) => <AmountCell row={row.original} update={update} /> },
    // On a phone, under the day: the table fits instead of scrolling sideways.
    { id: 'source', header: 'Source', meta: { phoneUnder: 'asOf' }, cell: ({ row }) => <span className="text-muted-foreground">{SOURCE_LABELS[row.original.source]}</span> },
  ]
}

function Balances({ initial, day = '2026-12-11' }: { initial: Balance[]; day?: string }) {
  const [rows, setRows] = useState(initial)
  const next = useRef(Math.max(0, ...initial.map((row) => row.id)) + 1)
  const [columns] = useState(() =>
    balanceColumns((id, change) => later(() => setRows((all) => newestFirst(all.map((row) => (row.id === id ? { ...row, ...change } : row)))))),
  )
  const [asOf, setAsOf] = useState(day)
  const [amount, setAmount] = useState('')

  const add = () => {
    const text = amount.trim().replace(/[$,]/g, '')
    if (!text) return 'Enter the balance.'
    const value = Number(text)
    if (!Number.isFinite(value)) return 'The balance is dollars and cents, like 1234.56.'
    if (value === 0) return new Promise((_, reject) => setTimeout(() => reject(REFUSED), 300))
    return later(() => {
      setRows((all) => newestFirst([{ id: next.current++, asOf, amount: value, source: 'typed' }, ...all]))
      setAmount('')
    })
  }

  return (
    <section aria-labelledby="balances-heading" className="flex max-w-3xl flex-col gap-3">
      <h2 id="balances-heading" className="type-section-title">
        Balances
      </h2>
      <RelatedTable
        columns={columns}
        data={rows}
        total={rows.length}
        limit={null}
        isLoading={false}
        emptyTitle="No balances yet: add the first below."
        rowName={(row) => `the ${formatDay(row.asOf)} balance`}
        rowActions={(row) =>
          row.source === 'funds'
            ? []
            : [{ label: 'Delete', icon: Trash2Icon, tone: 'destructive', delete: { kind: 'hard', onDelete: () => later(() => setRows((all) => all.filter((other) => other.id !== row.id))) } }]
        }
        add={{
          label: 'Add Balance',
          cells: {
            asOf: (
              <>
                <label htmlFor="new-balance-as-of" className="sr-only">
                  New balance: day
                </label>
                <DateField id="new-balance-as-of" value={asOf} onChange={setAsOf} />
              </>
            ),
            amount: (
              <Input
                aria-label="New balance: amount"
                placeholder="$"
                inputMode="decimal"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                className="ms-auto w-24 text-right md:w-32"
              />
            ),
          },
          onAdd: add,
        }}
      />
    </section>
  )
}

// Editing in place asks before leaving mid-edit, which needs a router.
function InRouter({ children }: { children: ReactNode }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: children }]))
  return <RouterProvider router={router} />
}

export const OwnRows: StoryObj = {
  render: () => (
    <InRouter>
      <Balances initial={BALANCES} />
    </InRouter>
  ),
}

export const AddRowDate: StoryObj = {
  render: () => (
    <InRouter>
      <Balances initial={BALANCES} day="2026-12-12" />
    </InRouter>
  ),
}

export const OwnRowsEmpty: StoryObj = {
  render: () => (
    <InRouter>
      <Balances initial={[]} />
    </InRouter>
  ),
}

type LineKind = 'labour' | 'parts' | 'travel'

type Line = { id: number; what: string; kind: LineKind; quantity: number; rate: number; tax: number }

const KINDS: Record<LineKind, { label: string; category: CategorySlot }> = {
  labour: { label: 'Labour', category: 1 },
  parts: { label: 'Parts', category: 3 },
  travel: { label: 'Travel', category: 2 },
}

const LINES: Line[] = [
  { id: 1, what: 'Survey and plan', kind: 'labour', quantity: 3, rate: 85, tax: 51 },
  { id: 2, what: 'Fitting', kind: 'labour', quantity: 6.5, rate: 85, tax: 110.5 },
  { id: 3, what: 'Copper pipe, 15 mm', kind: 'parts', quantity: 12, rate: 7.4, tax: 17.76 },
  { id: 4, what: 'Valves', kind: 'parts', quantity: 4, rate: 18.25, tax: 14.6 },
  { id: 5, what: 'Brackets', kind: 'parts', quantity: 20, rate: 1.1, tax: 4.4 },
  { id: 6, what: 'Call-out', kind: 'travel', quantity: 1, rate: 45, tax: 9 },
  { id: 7, what: 'Mileage', kind: 'travel', quantity: 38, rate: 0.45, tax: 3.42 },
]

const DEPOSIT = 250

const amountOf = (line: Line) => line.quantity * line.rate
const sum = (lines: readonly Line[], value: (line: Line) => number) => lines.reduce((all, line) => all + value(line), 0)
const countOf = (lines: readonly Line[]) => `${lines.length} ${lines.length === 1 ? 'line' : 'lines'}`

const LINE_COLUMNS: LegacyColumnDef<Line, unknown>[] = [
  { id: 'what', header: 'Line', cell: ({ row }) => row.original.what },
  { id: 'quantity', header: 'Qty', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.quantity}</span> },
  { id: 'rate', header: 'Rate', meta: { align: 'right', phoneUnder: 'quantity' }, cell: ({ row }) => <span className="tabular-nums">{money.format(row.original.rate)}</span> },
  { id: 'amount', header: 'Amount', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{money.format(amountOf(row.original))}</span> },
  // On a phone, under the amount (and Rate under Qty): the lines fit instead of scrolling.
  { id: 'tax', header: 'Tax', meta: { align: 'right', phoneUnder: 'amount' }, cell: ({ row }) => <span className="tabular-nums">{money.format(row.original.tax)}</span> },
]

function InvoiceLines() {
  const total = sum(LINES, amountOf)
  return (
    <section className="flex max-w-3xl flex-col gap-3">
      <h2 className="type-section-title">Lines</h2>
      <RelatedTable
        aria-label="Invoice Lines"
        columns={LINE_COLUMNS}
        data={LINES}
        total={LINES.length}
        limit={null}
        isLoading={false}
        emptyTitle="No lines yet"
        groupBy={(line) => ({ key: line.kind, ...KINDS[line.kind] })}
        groupSummary={countOf}
        groupTotals={(lines) => ({ amount: money.format(sum(lines, amountOf)), tax: money.format(sum(lines, (line) => line.tax)) })}
        totals={[
          { label: `Total · ${countOf(LINES)}`, cells: { amount: money.format(total), tax: money.format(sum(LINES, (line) => line.tax)) } },
          { label: 'Due after deposit', cells: { amount: money.format(total - DEPOSIT) } },
        ]}
      />
    </section>
  )
}

export const GroupedLines: StoryObj = {
  render: () => <InvoiceLines />,
}

type Payment = { id: number; on: string; amount: number }

const PAYMENTS: Record<number, Payment[]> = {
  2: [
    { id: 1, on: '2026-11-20', amount: 250 },
    { id: 2, on: '2026-12-04', amount: 302.5 },
  ],
}

const PAYMENT_COLUMNS: LegacyColumnDef<Payment, unknown>[] = [
  { id: 'on', header: 'Paid On', cell: ({ row }) => formatDay(row.original.on) },
  { id: 'amount', header: 'Amount', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{money.format(row.original.amount)}</span> },
]

function LineMore({ line }: { line: Line }) {
  const payments = PAYMENTS[line.id] ?? []
  return (
    <div className="flex flex-col gap-3">
      <p className="type-body">
        {line.what}: {line.quantity} at {money.format(line.rate)}, {money.format(amountOf(line))} before tax.
      </p>
      <RelatedTable
        aria-label={`Payments for ${line.what}`}
        columns={PAYMENT_COLUMNS}
        data={payments}
        total={payments.length}
        limit={null}
        isLoading={false}
        emptyTitle="No payments against this line yet"
        width="full"
      />
    </div>
  )
}

function LinesWithMore({ initialOpen = null, width }: { initialOpen?: string | null; width?: 'full' | 'content' }) {
  const [open, setOpen] = useState<string | null>(initialOpen)
  const [columns] = useState<LegacyColumnDef<Line, unknown>[]>(() => [
    ...LINE_COLUMNS.map((column) => ({ ...column, meta: { ...column.meta, phoneUnder: undefined } })),
    { id: 'kind', header: 'Kind', cell: ({ row }) => KINDS[row.original.kind].label },
    {
      id: 'more',
      header: () => <span className="sr-only">More</span>,
      cell: ({ row }) => (
        <Button variant="ghost" size="sm" aria-label={`More about ${row.original.what}`} onClick={() => setOpen(String(row.original.id))}>
          More
        </Button>
      ),
    },
  ])
  const line = LINES.find((candidate) => String(candidate.id) === open)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="type-section-title">Lines</h2>
      <p className="type-caption text-muted-foreground" data-testid="open-line">
        {line ? `Open: ${line.what}` : 'None open'}
      </p>
      <RelatedTable
        aria-label="Invoice Lines"
        columns={columns}
        data={LINES}
        total={LINES.length}
        limit={null}
        isLoading={false}
        emptyTitle="No lines yet"
        getRowId={(row) => String(row.id)}
        detailPanel={(row) => <LineMore line={row} />}
        detailLabel="Line"
        detailWidth="wide"
        detailRow={open}
        onDetailRowChange={setOpen}
        width={width}
      />
    </section>
  )
}

export const LinesWithPanel: StoryObj = {
  render: () => <LinesWithMore />,
}

// An area narrower than the screen, as a record's section is beside its
// facts: 38.75rem (620px) wide, the table's frame that width.
function NarrowCard({ children }: { children: ReactNode }) {
  return (
    <div data-testid="narrow-card" className="w-[38.75rem]">
      {children}
    </div>
  )
}

export const PanelInNarrowCard: StoryObj = {
  render: () => (
    <NarrowCard>
      <LinesWithMore initialOpen="2" />
    </NarrowCard>
  ),
}

export const PanelInNarrowCardFull: StoryObj = {
  render: () => (
    <NarrowCard>
      <LinesWithMore initialOpen="2" width="full" />
    </NarrowCard>
  ),
}
