// DataTable, EntityView, Board (and its columns) and the charts take the
// query they show: loading, the error with Try Again, and (for the lists
// and charts) empty come from it, the lists' rows and totals from its
// data, and a flag given beside it wins. In a browser, with Try Again
// refetching, they are e2e/query-states.spec.ts's.
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { UseQueryResult } from '@tanstack/react-query'
import type { AppError, Page } from '../src/api/contracts'
import { Board, type BoardColumn } from '../src/components/app/board'
import { DataTable, type DataTableProps } from '../src/components/app/data-table'
import { EntityView } from '../src/components/app/entity-view'
import { LineChart } from '../src/components/app/line-chart'
import { MultiLineChart } from '../src/components/app/multi-line-chart'
import { RelatedTable } from '../src/components/app/related-table'
import { StackedAreaChart } from '../src/components/app/stacked-area-chart'
import { rowsOf, totalOf, type QueryState } from '../src/components/app/query-state'

const ERROR: AppError = { kind: 'network', message: 'No connection.' }
const NOT_FOUND: AppError = { kind: 'notfound', message: 'Not found.' }
const noop = () => {}
const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)

type Item = { id: number; name: string; stage: 'a' | 'b' }
const ITEMS: Item[] = [
  { id: 1, name: 'Desk lamp', stage: 'a' },
  { id: 2, name: 'Bookshelf', stage: 'b' },
]
const columns: LegacyColumnDef<Item, unknown>[] = [{ id: 'name', header: 'Item', cell: ({ row }) => row.original.name }]

const table = (query: QueryState<{ items: Item[]; total?: number } | Item[]>, extra: Partial<DataTableProps<Item>> = {}) =>
  render(
    <DataTable<Item>
      query={query}
      columns={columns}
      page={1}
      pageSize={25}
      onPageChange={noop}
      sorting={[]}
      onSortingChange={noop}
      emptyTitle="Nothing yet"
      {...extra}
    />,
  )

describe('DataTable query', () => {
  it('loading from the query', () => {
    expect(table({ isLoading: true })).toContain('data-state="loading"')
  })

  it('the error from the query, with Try Again', () => {
    const html = table({ isLoading: false, error: ERROR, refetch: () => Promise.resolve() })
    expect(html).toContain('Connection problem')
    expect(html).toContain('Try Again')
  })

  it('empty from a page with no items', () => {
    expect(table({ isLoading: false, data: { items: [], total: 0 } })).toContain('Nothing yet')
  })

  it("the rows from the page's items, the pager's total from its total", () => {
    const html = table({ isLoading: false, data: { items: ITEMS, total: 42 } })
    expect(html).toContain('data-state="success"')
    expect(html).toContain('Desk lamp')
    expect(html).toMatch(/of 42/)
  })

  it("a plain list's rows, the total its length", () => {
    const html = table({ isLoading: false, data: ITEMS })
    expect(html).toContain('Bookshelf')
    expect(html).toMatch(/of 2/)
  })

  it('props given beside the query win', () => {
    expect(table({ isLoading: true }, { isLoading: false, data: ITEMS, total: 2 })).toContain('Desk lamp')
    expect(table({ isLoading: false, error: ERROR, data: { items: ITEMS } }, { error: null })).toContain('Desk lamp')
    const other = table({ isLoading: false, data: { items: ITEMS, total: 42 } }, { data: [ITEMS[1]], total: 7 })
    expect(other).not.toContain('Desk lamp')
    expect(other).toMatch(/of 7/)
  })

  it('a refetch that failed under rows keeps them, the error above', () => {
    const html = table({ isLoading: false, error: ERROR, data: { items: ITEMS, total: 2 } })
    expect(html).toContain('Desk lamp')
    expect(html).toContain('data-state="success"')
  })
})

describe('RelatedTable query', () => {
  it("a record's rows from its query, every one with limit null; loading and the error from it", () => {
    const rows = render(<RelatedTable<Item> query={{ isLoading: false, data: { items: ITEMS, total: 2 } }} columns={columns} limit={null} emptyTitle="None" />)
    expect(rows).toContain('Desk lamp')
    expect(rows).toContain('Bookshelf')
    expect(render(<RelatedTable<Item> query={{ isLoading: true }} columns={columns} emptyTitle="None" />)).toContain('data-state="loading"')
    expect(render(<RelatedTable<Item> query={{ isLoading: false, error: ERROR, refetch: noop }} columns={columns} emptyTitle="None" />)).toContain('Try Again')
  })
})

const view = (query: QueryState, extra: object = {}) =>
  render(
    <EntityView
      query={query}
      back={{ to: '/items', label: 'Items' }}
      title="Desk lamp"
      documentTitle={false}
      sections={[{ title: 'Details', fields: [{ label: 'Room', value: 'Study' }] }]}
      {...extra}
    />,
  )

describe('EntityView query', () => {
  it('loading from the query', () => {
    expect(view({ isLoading: true })).toContain('data-state="loading"')
  })

  it('the error from the query, with Try Again', () => {
    const html = view({ isLoading: false, error: ERROR, refetch: noop })
    expect(html).toContain('Connection problem')
    expect(html).toContain('Try Again')
  })

  it('not found from its notfound error, with the way back and no Try Again', () => {
    const html = view({ isLoading: false, error: NOT_FOUND, refetch: noop })
    expect(html).toContain('Items')
    expect(html).not.toContain('Try Again')
  })

  it('loaded', () => {
    expect(view({ isLoading: false, data: {} })).toContain('data-state="success"')
  })

  it('flags given beside the query win', () => {
    expect(view({ isLoading: true }, { isLoading: false })).toContain('data-state="success"')
    expect(view({ isLoading: false, error: ERROR }, { error: null })).toContain('data-state="success"')
  })
})

const COLUMNS: BoardColumn<Item['stage']>[] = [
  { value: 'a', label: 'A', empty: 'No A' },
  { value: 'b', label: 'B', empty: 'No B' },
]
const board = (props: Partial<React.ComponentProps<typeof Board<Item, Item['stage']>>>) =>
  render(
    <Board<Item, Item['stage']>
      aria-label="Items"
      columns={COLUMNS}
      getId={(item) => item.id}
      getColumn={(item) => item.stage}
      getName={(item) => item.name}
      renderCard={(item) => <span>{item.name}</span>}
      emptyTitle="Nothing on the board"
      {...props}
    />,
  )

describe('Board query', () => {
  it('loading, the error with Try Again, empty and the cards from the query', () => {
    expect(board({ query: { isLoading: true } })).toContain('data-state="loading"')
    const failed = board({ query: { isLoading: false, error: ERROR, refetch: noop } })
    expect(failed).toContain('data-state="error"')
    expect(failed).toContain('Try Again')
    expect(board({ query: { isLoading: false, data: { items: [] } } })).toContain('Nothing on the board')
    const loaded = board({ query: { isLoading: false, data: { items: ITEMS } } })
    expect(loaded).toContain('Desk lamp')
    expect(loaded).toContain('Bookshelf')
  })

  it('items and flags given beside the query win', () => {
    expect(board({ query: { isLoading: false, data: ITEMS }, items: [ITEMS[1]] })).not.toContain('Desk lamp')
    expect(board({ query: { isLoading: true }, isLoading: false, items: ITEMS })).toContain('Desk lamp')
  })

  it("a column's query: its loading, error and count, the others as they are", () => {
    const html = board({
      columns: [
        { ...COLUMNS[0], query: { isLoading: true } },
        { ...COLUMNS[1], query: { isLoading: false, error: ERROR, refetch: noop } },
      ],
      items: [],
    })
    expect(html).toContain('data-state="loading"')
    expect(html).toContain('Try Again')
    expect(html).not.toContain('Nothing on the board')
    const counted = board({ columns: [COLUMNS[0], { ...COLUMNS[1], query: { isLoading: false, data: { items: [ITEMS[1]], total: 40 } } }] })
    expect(counted).toContain('40')
    expect(counted).toContain('Bookshelf')
  })

  it('every column query\'s rows, each card once, the copy from the column it says it\'s in', () => {
    // Column A's rows hold a copy that says B; B's rows hold the copy from the column it's in.
    const elsewhere = { ...ITEMS[0], stage: 'b' as const, name: 'Lamp from A' }
    const moved = { ...ITEMS[0], stage: 'b' as const }
    const html = board({
      columns: [
        { ...COLUMNS[0], query: { isLoading: false, data: { items: [elsewhere] } } },
        { ...COLUMNS[1], query: { isLoading: false, data: { items: [ITEMS[1], moved] } } },
      ],
    })
    expect(html.match(/Desk lamp/g)).toHaveLength(1)
    expect(html).not.toContain('Lamp from A')
    expect(html).toContain('No A')
  })

  it("a card both columns' copies place in their own column is the later column's", () => {
    const html = board({
      columns: [
        { ...COLUMNS[0], query: { isLoading: false, data: { items: [{ ...ITEMS[0], name: 'Lamp before' }] } } },
        { ...COLUMNS[1], query: { isLoading: false, data: { items: [{ ...ITEMS[0], stage: 'b', name: 'Lamp after' }] } } },
      ],
    })
    expect(html).toContain('Lamp after')
    expect(html).not.toContain('Lamp before')
  })

  it('column flags given beside their query win', () => {
    const html = board({ columns: [{ ...COLUMNS[0], query: { isLoading: true }, isLoading: false }, COLUMNS[1]], items: ITEMS })
    expect(html).not.toContain('data-state="loading"')
  })
})

const POINTS = [
  { x: '2026-01-01', y: 1 },
  { x: '2026-02-01', y: 3 },
]

describe('chart query', () => {
  it('loading, the error with Try Again, empty and drawn, for each chart', () => {
    const charts = (query: QueryState, points: typeof POINTS) => [
      render(<LineChart label="L" query={query} points={points} />),
      render(<MultiLineChart label="M" query={query} series={[{ label: 'S', points }]} />),
      render(<StackedAreaChart label="S" query={query} xs={points.map((p) => p.x)} series={[{ label: 'S', values: points.map((p) => p.y) }]} />),
    ]
    for (const html of charts({ isLoading: true }, [])) expect(html).toContain('data-state="loading"')
    for (const html of charts({ isLoading: false, error: ERROR, refetch: noop }, [])) {
      expect(html).toContain('data-state="error"')
      expect(html).toContain('Try Again')
    }
    for (const html of charts({ isLoading: false, data: [] }, [])) expect(html).toContain('data-state="empty"')
    for (const html of charts({ isLoading: false, data: POINTS }, POINTS)) expect(html).toContain('data-state="success"')
  })

  it('the error and onRetry flags without a query; flags beside the query win', () => {
    expect(render(<LineChart label="L" points={[]} error={ERROR} onRetry={noop} />)).toContain('Try Again')
    expect(render(<LineChart label="L" query={{ isLoading: false, error: ERROR }} error={null} points={POINTS} />)).toContain('data-state="success"')
  })
})

describe('rowsOf and totalOf', () => {
  it("read a page's items and total, or a list and its length", () => {
    expect(rowsOf({ items: [1, 2], total: 9 })).toEqual([1, 2])
    expect(rowsOf([3])).toEqual([3])
    expect(rowsOf(undefined)).toBeUndefined()
    expect(rowsOf({ total: 9 })).toBeUndefined()
    expect(totalOf({ items: [1], total: 9 })).toBe(9)
    expect(totalOf([1, 2])).toBe(2)
    expect(totalOf({ items: [1] })).toBeUndefined()
  })
})

// A gateway query's result passes straight in, its row type inferred:
// type-checked by tsc, never run.
export function TypesOnly({ list, record }: { list: UseQueryResult<Page<Item>, AppError>; record: UseQueryResult<Item, AppError> }) {
  return (
    <>
      <DataTable query={list} columns={columns} page={1} pageSize={25} onPageChange={noop} sorting={[]} onSortingChange={noop} emptyTitle="x" />
      <EntityView query={record} back={{ to: '/', label: 'Items' }} sections={[]} />
      <Board
        aria-label="x"
        query={list}
        columns={[{ ...COLUMNS[0], query: list }]}
        getId={(item) => item.id}
        getColumn={(item) => item.stage}
        getName={(item) => item.name}
        renderCard={(item) => item.name}
      />
      <LineChart label="x" query={list} points={[]} />
    </>
  )
}
