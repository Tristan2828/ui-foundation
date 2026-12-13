import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { DataTable } from './data-table'

// Two DataTables on one page with the same columns and no `aria-label`
// (a watch list and what it left out), wider than a phone, so each
// scrolls sideways in its box (e2e/data-table-side-scroll.spec.ts). Each
// box is a tab stop named from its columns; the two names are the same,
// so neither may be a landmark (axe's landmark-unique).
// LabelledPair is the same two with `aria-label`s: regions, named for them.

type Stock = { id: number; ticker: string; company: string; sector: string; price: number; note: string }

const COLUMNS: LegacyColumnDef<Stock, unknown>[] = [
  { id: 'ticker', header: 'Ticker', cell: ({ row }) => row.original.ticker },
  { id: 'company', header: 'Company', cell: ({ row }) => <span className="whitespace-nowrap">{row.original.company}</span> },
  { id: 'sector', header: 'Sector', cell: ({ row }) => <span className="whitespace-nowrap">{row.original.sector}</span> },
  { id: 'price', header: 'Price', cell: ({ row }) => <span className="tabular-nums">{row.original.price.toFixed(2)}</span> },
  { id: 'note', header: 'Note', cell: ({ row }) => <span className="whitespace-nowrap">{row.original.note}</span> },
]

const WATCHED: Stock[] = [
  { id: 1, ticker: 'NWLD', company: 'Northwind Lighting Group', sector: 'Consumer goods', price: 42.1, note: 'Waiting for the next quarterly report' },
  { id: 2, ticker: 'CTSO', company: 'Contoso Rail and Freight', sector: 'Transport', price: 118.75, note: 'Bought a first small position in March' },
]

const LEFT_OUT: Stock[] = [
  { id: 3, ticker: 'FABR', company: 'Fabrikam Textiles', sector: 'Manufacturing', price: 9.6, note: 'Too much debt for its size this year' },
  { id: 4, ticker: 'ADVW', company: 'Adventure Works Outdoor', sector: 'Retail', price: 27.3, note: 'Margins falling three years running' },
]

const noop = () => {}

function StockTable({ title, rows, label }: { title: string; rows: Stock[]; label?: string }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="type-section-title text-foreground">{title}</h2>
      <DataTable<Stock>
        columns={COLUMNS}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="Nothing here yet"
        getRowId={(row) => String(row.id)}
        aria-label={label}
      />
    </section>
  )
}

function TwoTables({ labelled = false }: { labelled?: boolean }) {
  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="type-page-title text-foreground">Watch list</h1>
      <StockTable title="Watching" rows={WATCHED} label={labelled ? 'Watching' : undefined} />
      <StockTable title="Left out" rows={LEFT_OUT} label={labelled ? 'Left out' : undefined} />
    </main>
  )
}

const meta: Meta = {
  title: 'app/DataTableSideScroll',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}
export default meta

export const TwoAlike: StoryObj = { render: () => <TwoTables /> }

export const LabelledPair: StoryObj = { render: () => <TwoTables labelled /> }
