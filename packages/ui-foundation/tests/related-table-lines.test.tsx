// RelatedTable's pass-throughs to DataTable and what they draw as markup:
// the table's name, a hidden header, a group's summary, its sums under
// their columns and its colour dot, several totals rows, and the detail
// panel opened from `detailRow` at the wide width. Where they sit on screen,
// a phone's fold and the scroll box's tab stop are e2e/related-table.spec.ts's.
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { RelatedTable, type RelatedTableProps } from '../src/components/app/related-table'
import { groupRuns } from '../src/components/app/table-groups'

type Line = { id: number; what: string; kind: 'labour' | 'parts'; amount: number; tax: number }

const columns: LegacyColumnDef<Line, unknown>[] = [
  { id: 'what', header: 'Line', cell: ({ row }) => row.original.what },
  { id: 'kind', header: 'Kind', cell: ({ row }) => row.original.kind },
  { id: 'amount', header: 'Amount', meta: { align: 'right' }, cell: ({ row }) => row.original.amount.toFixed(2) },
  { id: 'tax', header: 'Tax', meta: { align: 'right' }, cell: ({ row }) => row.original.tax.toFixed(2) },
]

const lines: Line[] = [
  { id: 1, what: 'Fitting', kind: 'labour', amount: 552.5, tax: 110.5 },
  { id: 2, what: 'Survey', kind: 'labour', amount: 255, tax: 51 },
  { id: 3, what: 'Valves', kind: 'parts', amount: 73, tax: 14.6 },
]

const sum = (rows: readonly Line[], value: (line: Line) => number) => rows.reduce((all, line) => all + value(line), 0).toFixed(2)

function render(props: Partial<RelatedTableProps<Line>> = {}) {
  return renderToStaticMarkup(
    <RelatedTable<Line>
      columns={columns}
      data={lines}
      total={lines.length}
      limit={null}
      isLoading={false}
      emptyTitle="No lines yet"
      {...props}
    />,
  )
}

const KINDS = { labour: { label: 'Labour', category: 1 }, parts: { label: 'Parts', category: 3 } } as const
const grouped: Partial<RelatedTableProps<Line>> = {
  groupBy: (line) => ({ key: line.kind, ...KINDS[line.kind] }),
}

// Each heading row's cells, as [tag, colspan, text].
function headingCells(html: string) {
  return [...html.matchAll(/<tr[^>]*data-slot="table-group-heading"[^>]*>(.*?)<\/tr>/g)].map(([, row]) =>
    [...row!.matchAll(/<(th|td)([^>]*)>(.*?)<\/\1>/g)].map(([, tag, attributes, inner]) => [
      tag,
      attributes!.match(/colSpan="(\d+)"/i)?.[1] ?? null,
      inner!.replace(/<[^>]+>/g, ''),
    ]),
  )
}

describe('RelatedTable', () => {
  it('names the table with aria-label', () => {
    expect(render({ 'aria-label': 'Invoice Lines' })).toMatch(/<table[^>]*aria-label="Invoice Lines"/)
    expect(render()).not.toMatch(/<table[^>]*aria-label=/)
  })

  it('hides the header row, keeping the column names for a screen reader', () => {
    const html = render({ header: false })
    expect(html).toMatch(/<th[^>]*class="[^"]*h-0 p-0[^"]*"[^>]*><span class="sr-only">Line<\/span>/)
  })

  it('puts groupSummary after a heading label', () => {
    const html = render({ ...grouped, groupSummary: (rows) => `${rows.length} lines` })
    expect(headingCells(html).map((row) => row[0]![2])).toEqual(['Labour2 lines', 'Parts1 lines'])
  })

  it('draws a group’s category as a dot before its label', () => {
    const html = render(grouped)
    expect(html.match(/data-slot="table-group-dot"[^>]*class="[^"]*bg-category-(\d+)/g)?.map((dot) => dot.at(-1))).toEqual([
      '1',
      '3',
    ])
    expect(render({ groupBy: (line) => ({ key: line.kind, label: line.kind }) })).not.toContain('table-group-dot')
  })

  it('puts groupTotals under their columns, the label spanning the columns before the first', () => {
    const html = render({
      ...grouped,
      groupTotals: (rows) => ({ amount: sum(rows, (line) => line.amount), tax: sum(rows, (line) => line.tax) }),
    })
    expect(headingCells(html)).toEqual([
      [
        ['th', '2', 'Labour'],
        ['td', null, '807.50'],
        ['td', null, '161.50'],
      ],
      [
        ['th', '2', 'Parts'],
        ['td', null, '73.00'],
        ['td', null, '14.60'],
      ],
    ])
    // The sums take their column's alignment.
    expect(html).toMatch(/data-slot="table-group-total"[^>]*class="[^"]*text-right/)
  })

  it('leaves a column with no sum an empty cell, and spans every column when none has one', () => {
    const tax = render({ ...grouped, groupTotals: (rows) => ({ tax: sum(rows, (line) => line.tax) }) })
    expect(headingCells(tax)[0]).toEqual([
      ['th', '3', 'Labour'],
      ['td', null, '161.50'],
    ])
    const none = render({ ...grouped, groupTotals: () => ({}) })
    expect(headingCells(none)[0]).toEqual([['th', '4', 'Labour']])
  })

  it('draws one totals row per entry, in order', () => {
    const html = render({
      totals: [
        { label: 'Total', cells: { amount: '880.50', tax: '176.10' } },
        { label: 'Due after deposit', cells: { amount: '630.50' } },
      ],
    })
    const rows = [...html.matchAll(/<tr[^>]*data-slot="table-totals"[^>]*>(.*?)<\/tr>/g)].map(([, row]) =>
      [...row!.matchAll(/<(?:th|td)[^>]*>(.*?)<\/(?:th|td)>/g)].map(([, text]) => text),
    )
    expect(rows).toEqual([
      ['Total', '', '880.50', '176.10'],
      ['Due after deposit', '', '630.50', ''],
    ])
    // One totals object still draws one row.
    expect(render({ totals: { label: 'Total', cells: { amount: '880.50' } } }).match(/data-slot="table-totals"/g)).toHaveLength(1)
  })

  it('opens the panel on detailRow, at the wide width with detailWidth', () => {
    const panel = (line: Line) => <p>More about {line.what}</p>
    const wide = render({ detailPanel: panel, detailRow: '3', detailWidth: 'wide', detailLabel: 'Line' })
    expect(wide).toMatch(/<aside aria-label="Line"[^>]*>.*More about Valves/)
    // Half the area, not the screen: of `@container/data-table` while the
    // table fits its columns, of the grid itself at the full width.
    expect(wide).toMatch(/data-detail-width="wide"[^>]*class="[^"]*min\(40rem,calc\(50cqw-/)
    const full = render({ detailPanel: panel, detailRow: '3', detailWidth: 'wide', width: 'full' })
    expect(full).toMatch(/data-detail-width="wide"[^>]*class="[^"]*min\(40rem,calc\(50%-/)
    expect(wide + full).not.toContain('50vw')
    const narrow = render({ detailPanel: panel, detailRow: '3' })
    expect(narrow).toMatch(/data-detail-width="default"[^>]*class="[^"]*minmax\(18rem,26rem\)/)
    expect(render({ detailPanel: panel, detailRow: null })).not.toContain('<aside')
  })
})

describe('groupRuns', () => {
  it('keeps a group’s category, and leaves it off a group without one', () => {
    const runs = groupRuns(lines, (line) =>
      line.kind === 'labour' ? { key: 'labour', label: 'Labour', category: 4 } : { key: 'parts', label: 'Parts' },
    )
    expect(runs.map(({ key, category }) => ({ key, category }))).toEqual([
      { key: 'labour', category: 4 },
      { key: 'parts', category: undefined },
    ])
    expect('category' in runs[1]!).toBe(false)
  })
})
