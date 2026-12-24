// A column's `meta.phoneUnder`: under 48rem its header isn't drawn and its
// value is a muted second line under the named column's, in the same row,
// with its totals value under that column's too and the add row's fields
// one line across the row; at a
// laptop's width the table is as without it. The width is useIsPhone's
// answer, set here; e2e/related-table.spec.ts measures it in a browser.
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable, type DataTableProps } from '../src/components/app/data-table'
import { RelatedTable, type RelatedTableProps } from '../src/components/app/related-table'

const width = vi.hoisted(() => ({ phone: false }))
vi.mock('../src/hooks/use-is-phone', () => ({ useIsPhone: () => width.phone }))

type Balance = { id: number; asOf: string; amount: string; source: string }

const columns: LegacyColumnDef<Balance, unknown>[] = [
  { id: 'asOf', header: 'As Of', cell: ({ row }) => row.original.asOf },
  { id: 'amount', header: 'Balance', meta: { align: 'right' }, cell: ({ row }) => row.original.amount },
  { id: 'source', header: 'Source', meta: { phoneUnder: 'asOf' }, cell: ({ row }) => row.original.source },
]

const balances: Balance[] = [
  { id: 2, asOf: 'Dec 1, 2026', amount: '$84,210.55', source: 'Statement' },
  { id: 1, asOf: 'Nov 1, 2026', amount: '$82,977.10', source: 'Typed' },
]

const noop = () => {}

function renderTable(props: Partial<DataTableProps<Balance>> = {}) {
  return renderToStaticMarkup(
    <DataTable<Balance>
      columns={columns}
      data={balances}
      total={balances.length}
      page={1}
      pageSize={25}
      onPageChange={noop}
      sorting={[]}
      onSortingChange={noop}
      isLoading={false}
      emptyTitle="No balances yet"
      {...props}
    />,
  )
}

function renderRelated(props: Partial<RelatedTableProps<Balance>> = {}) {
  return renderToStaticMarkup(
    <RelatedTable<Balance> columns={columns} data={balances} total={balances.length} limit={null} isLoading={false} emptyTitle="No balances yet" {...props} />,
  )
}

const ADD: DataTableProps<Balance>['add'] = {
  label: 'Add Balance',
  cells: {
    asOf: <input aria-label="New balance: day" />,
    amount: <input aria-label="New balance: amount" />,
    source: <input aria-label="New balance: source" />,
  },
  onAdd: noop,
}

const tag = (html: string, name: string) => html.match(new RegExp(`<${name}[^>]*>(.*?)</${name}>`))?.[1] ?? ''
const headers = (html: string) => [...tag(html, 'thead').matchAll(/<th[^>]*>(.*?)<\/th>/g)].map(([, inner]) => inner.replace(/<[^>]+>/g, ''))
const cells = (row: string) => [...row.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(([, inner]) => inner)
const bodyRows = (html: string) => [...tag(html, 'tbody').matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, inner]) => inner)
const text = (html: string) => html.replace(/<[^>]+>/g, '')

describe('a column folded under another on a phone', () => {
  beforeEach(() => {
    width.phone = false
  })

  it('at a laptop width, is its own column', () => {
    for (const html of [renderTable(), renderRelated()]) {
      expect(headers(html)).toEqual(['As Of', 'Balance', 'Source'])
      expect(cells(bodyRows(html)[0]).map(text)).toEqual(['Dec 1, 2026', '$84,210.55', 'Statement'])
      expect(html).not.toContain('data-table-folded')
    }
  })

  it('on a phone, draws no header and its value as a muted second line under the named column, in the same row', () => {
    width.phone = true
    for (const html of [renderTable(), renderRelated()]) {
      expect(headers(html)).toEqual(['As Of', 'Balance'])
      const rows = bodyRows(html)
      expect(rows).toHaveLength(2)
      const [asOf, amount] = cells(rows[1])
      expect(cells(rows[1])).toHaveLength(2)
      expect(text(asOf)).toBe('Nov 1, 2026Typed')
      expect(asOf).toMatch(/Nov 1, 2026<\/span><div data-slot="data-table-folded" class="[^"]*text-muted-foreground[^"]*">Typed<\/div>$/)
      expect(text(amount)).toBe('$82,977.10')
    }
  })

  it("on a phone, puts the add row's fields on one line across the row, a folded one after its column's, and the button on a line of its own", () => {
    width.phone = true
    for (const html of [renderTable({ add: ADD }), renderRelated({ add: ADD })]) {
      const [fieldsRow, buttonRow] = [...tag(html, 'tfoot').matchAll(/<tr[^>]*>(.*?)<\/tr>/g)].map(([, inner]) => inner)
      const addCells = cells(fieldsRow)
      expect(addCells).toHaveLength(1)
      expect(fieldsRow).toMatch(/<td [^>]*colSpan="2"/)
      const order = ['New balance: day', 'New balance: source', 'New balance: amount'].map((name) => addCells[0].indexOf(name))
      expect(order.every((at) => at >= 0)).toBe(true)
      expect(order).toEqual([...order].sort((a, b) => a - b))
      // The amount's column is right-aligned: its field ends the line.
      expect(addCells[0]).toMatch(/<div data-slot="table-add-field" class="[^"]*ms-auto[^"]*"><input aria-label="New balance: amount"/)
      expect(fieldsRow).not.toContain('Add Balance')
      expect(buttonRow).toMatch(/<td [^>]*colSpan="2"[^>]*>.*Add Balance/)
    }
  })

  it('at a laptop width, the add row has a field under each column', () => {
    const addCells = cells(tag(renderRelated({ add: ADD }), 'tfoot'))
    expect(addCells).toHaveLength(3)
    expect(addCells[2]).toContain('New balance: source')
    expect(addCells[2]).toContain('Add Balance')
    expect(addCells.join('')).not.toContain('table-add-fields')
  })

  it("on a phone, puts a totals value under the named column's", () => {
    width.phone = true
    const footer = tag(renderTable({ totals: { label: 'Total', cells: { amount: '$167,187.65', source: '2 sources' } } }), 'tfoot')
    expect(footer).toMatch(/Total<div data-slot="data-table-folded"[^>]*>2 sources<\/div>/)
    expect(text(footer)).toContain('$167,187.65')
  })

  it('stays its own column when the named column is hidden, missing or folds itself', () => {
    width.phone = true
    const underAmount = columns.map((column) => (column.id === 'source' ? { ...column, meta: { phoneUnder: 'amount' } } : column))
    expect(headers(renderTable({ columns: underAmount }))).toEqual(['As Of', 'Balance'])
    expect(headers(renderTable({ columns: underAmount, visibleColumns: ['asOf', 'source'] }))).toEqual(['As Of', 'Source'])
    const missing = columns.map((column) => (column.id === 'source' ? { ...column, meta: { phoneUnder: 'nowhere' } } : column))
    expect(headers(renderTable({ columns: missing }))).toEqual(['As Of', 'Balance', 'Source'])
    const chained = columns.map((column) => (column.id === 'amount' ? { ...column, meta: { align: 'right' as const, phoneUnder: 'asOf' } } : column))
    const chainedSource = chained.map((column) => (column.id === 'source' ? { ...column, meta: { phoneUnder: 'amount' } } : column))
    expect(headers(renderTable({ columns: chainedSource }))).toEqual(['As Of', 'Source'])
  })

  it('on a phone, a `meta.fill` column with one folded under it has no least width; without, or at a laptop width, it keeps 12rem', () => {
    const filling = columns.map((column) => (column.id === 'asOf' ? { ...column, meta: { fill: true } } : column))
    const alone = filling.map((column) => (column.id === 'source' ? { ...column, meta: undefined } : column))
    // The header cell and each row's: class names of the filling column.
    const fills = (html: string) => [...html.matchAll(/<t[hd][^>]*class="([^"]*\bmax-w-0\b[^"]*)"/g)].map(([, names]) => names.split(' '))
    const widths = (props: Partial<DataTableProps<Balance>>) => {
      const cellsOf = fills(renderTable({ width: 'full', ...props }))
      expect(cellsOf).toHaveLength(3)
      return cellsOf.map((names) => names.includes('min-w-48'))
    }
    expect(widths({ columns: filling })).toEqual([true, true, true])
    width.phone = true
    expect(widths({ columns: filling })).toEqual([false, false, false])
    expect(widths({ columns: alone })).toEqual([true, true, true])
  })

  it('does nothing beside phoneRow, whose list replaces the table', () => {
    width.phone = true
    const html = renderTable({ phoneRow: { title: (row) => row.asOf, facts: (row) => [row.source] } })
    expect(html).not.toContain('data-table-folded')
  })
})
