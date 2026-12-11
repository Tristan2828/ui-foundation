import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { useState, type ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Badge } from '@/components/ui/badge'
import { Board, type BoardColumn } from './board'
import { DataTable } from './data-table'
import { EntityView } from './entity-view'
import { LineChart } from './line-chart'
import { MultiLineChart } from './multi-line-chart'
import type { QueryState } from './query-state'
import { StackedAreaChart } from './stacked-area-chart'

// Each composite drawn from the query it shows (`query={list}`) in place
// of the flags: loading, the error with Try Again (which refetches: the
// fixture's query then loads), empty and loaded, as DataTable, EntityView,
// Board (the board's query, and a query per column) and the charts.
// Axe and the token check are e2e/fixtures-visual.spec.ts's; the states
// and Try Again are e2e/query-states.spec.ts's.
const meta: Meta = {
  title: 'app/QueryStates',
  parameters: { controls: { disable: true } },
}

export default meta

type Kind = 'loading' | 'error' | 'empty' | 'loaded'
const KINDS: readonly Kind[] = ['loading', 'error', 'empty', 'loaded']
const TITLES: Record<Kind, string> = { loading: 'Loading', error: 'Error', empty: 'Empty', loaded: 'Loaded' }
const ERROR: AppError = { kind: 'network', message: "Couldn't reach the server." }
const NOT_FOUND: AppError = { kind: 'notfound', message: 'Not found.' }
const noop = () => {}

// A query in one state. The failing one loads `data` once its Try Again
// is pressed, after a moment, the way a refetch does.
function useQuery<D>(kind: Kind, data: D, none: D, error: AppError = ERROR): QueryState<D> {
  const [now, setNow] = useState(kind)
  if (now === 'loading') return { isLoading: true }
  if (now === 'error') {
    return {
      isLoading: false,
      error,
      refetch: () =>
        new Promise((resolve) =>
          setTimeout(() => {
            setNow('loaded')
            resolve(undefined)
          }, 300),
        ),
    }
  }
  return { isLoading: false, error: null, data: now === 'empty' ? none : data }
}

function Labelled({ kind, children }: { kind: Kind; children: ReactNode }) {
  return (
    <section aria-label={TITLES[kind]} data-query-kind={kind} className="flex flex-col gap-2">
      <h2 className="type-section-title text-foreground">{TITLES[kind]}</h2>
      {children}
    </section>
  )
}

type Book = { id: number; title: string; author: string }
const BOOKS: Book[] = [
  { id: 1, title: 'The Overstory', author: 'Richard Powers' },
  { id: 2, title: 'Piranesi', author: 'Susanna Clarke' },
  { id: 3, title: 'Klara and the Sun', author: 'Kazuo Ishiguro' },
]
const BOOK_COLUMNS: LegacyColumnDef<Book, unknown>[] = [
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'author', header: 'Author' },
]
const PAGE = { items: BOOKS, total: 42 }
const NO_PAGE = { items: [] as Book[], total: 0 }

function BooksTable({ kind }: { kind: Kind }) {
  const list = useQuery(kind, PAGE, NO_PAGE)
  return (
    <Labelled kind={kind}>
      <DataTable
        query={list}
        columns={BOOK_COLUMNS}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        emptyTitle="No books yet"
      />
    </Labelled>
  )
}

export const DataTableFromQuery: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-8">
      {KINDS.map((kind) => (
        <BooksTable key={kind} kind={kind} />
      ))}
    </div>
  ),
}

const RECORD_KINDS: readonly Kind[] = ['loading', 'error', 'empty', 'loaded']
const RECORD_TITLES: Record<Kind, string> = { loading: 'Loading', error: 'Error', empty: 'Not found', loaded: 'Loaded' }

// A record has no empty state: its fourth is not found (the query's
// `notfound` error), with a way back and no Try Again.
function BookView({ kind }: { kind: Kind }) {
  const query = useQuery(kind === 'empty' ? 'error' : kind, BOOKS[1], BOOKS[1], kind === 'empty' ? NOT_FOUND : ERROR)
  return (
    <section aria-label={RECORD_TITLES[kind]} data-query-kind={kind} className="flex flex-col gap-2">
      <h2 className="type-section-title text-foreground">{RECORD_TITLES[kind]}</h2>
      <EntityView
        query={query}
        back={{ to: '/books', label: 'Books' }}
        title={query.data?.title}
        documentTitle={false}
        badges={<Badge variant="outline">Reading</Badge>}
        sections={[{ title: 'Details', fields: [{ label: 'Author', value: query.data?.author }] }]}
      />
    </section>
  )
}

export const EntityViewFromQuery: StoryObj = {
  render: () => (
    <MemoryRouter>
      <div className="flex flex-col gap-8">
        {RECORD_KINDS.map((kind) => (
          <BookView key={kind} kind={kind} />
        ))}
      </div>
    </MemoryRouter>
  ),
}

type Stage = 'reading' | 'next' | 'done'
type ShelfBook = Book & { stage: Stage }
const SHELF: ShelfBook[] = [
  { ...BOOKS[0], stage: 'reading' },
  { ...BOOKS[1], stage: 'next' },
  { ...BOOKS[2], stage: 'done' },
]
const STAGES: BoardColumn<Stage>[] = [
  { value: 'reading', label: 'Reading', empty: 'Nothing being read' },
  { value: 'next', label: 'Up Next', empty: 'Nothing up next' },
  { value: 'done', label: 'Done', empty: 'Nothing finished' },
]

function ShelfBoard({ kind }: { kind: Kind }) {
  const shelf = useQuery(kind, { items: SHELF }, { items: [] as ShelfBook[] })
  return (
    <Labelled kind={kind}>
      <Board
        aria-label={`Shelf, ${TITLES[kind].toLowerCase()}`}
        headingLevel={3}
        query={shelf}
        columns={STAGES}
        getId={(book) => book.id}
        getColumn={(book) => book.stage}
        getName={(book) => book.title}
        renderCard={(book) => <span className="font-medium">{book.title}</span>}
        emptyTitle="No books on the shelf"
      />
    </Labelled>
  )
}

export const BoardFromQuery: StoryObj = {
  render: () => (
    <div className="flex flex-col gap-8">
      {KINDS.map((kind) => (
        <ShelfBoard key={kind} kind={kind} />
      ))}
    </div>
  ),
}

// A query per column, the cards from their rows: Reading loads, Up Next
// failed (its Try Again loads it), Done has two of 9 (its count is the
// query's total). One book is in two columns' rows, moved between their
// refetches: its card shows once, in the column it says it's in.
const MOVED = { ...BOOKS[1], id: 4, title: 'Middlemarch' }
export const BoardColumnQueries: StoryObj = {
  render: function Render() {
    const reading = useQuery('loading', { items: [] as ShelfBook[], total: 0 }, { items: [], total: 0 })
    const next = useQuery('error', { items: [SHELF[1], { ...MOVED, stage: 'done' as const }], total: 2 }, { items: [], total: 0 })
    const done = useQuery('loaded', { items: [SHELF[2], { ...MOVED, stage: 'done' as const }], total: 9 }, { items: [], total: 0 })
    const columns: BoardColumn<Stage>[] = [
      { ...STAGES[0], query: reading },
      { ...STAGES[1], query: next },
      { ...STAGES[2], query: done },
    ]
    return (
      <Board<ShelfBook, Stage>
        aria-label="Shelf by stage"
        columns={columns}
        getId={(book) => book.id}
        getColumn={(book) => book.stage}
        getName={(book) => book.title}
        renderCard={(book) => <span className="font-medium">{book.title}</span>}
      />
    )
  },
}

const DAYS = ['2026-11-01', '2026-11-08', '2026-11-15', '2026-11-22']
const PAGES_READ = [{ x: DAYS[0], y: 40 }, { x: DAYS[1], y: 95 }, { x: DAYS[2], y: 60 }, { x: DAYS[3], y: 120 }]

function PagesChart({ kind }: { kind: Kind }) {
  const history = useQuery(kind, PAGES_READ, [])
  return (
    <Labelled kind={kind}>
      <LineChart label={`Pages read, ${TITLES[kind].toLowerCase()}`} query={history} points={history.data ?? []} />
    </Labelled>
  )
}

export const ChartsFromQuery: StoryObj = {
  render: function Render() {
    const failed = useQuery('error', PAGES_READ, [])
    const stackedFailed = useQuery('error', PAGES_READ, [])
    return (
      <div className="flex max-w-xl flex-col gap-8">
        {KINDS.map((kind) => (
          <PagesChart key={kind} kind={kind} />
        ))}
        <section aria-label="Multi-line error" className="flex flex-col gap-2">
          <h2 className="type-section-title text-foreground">MultiLineChart, error</h2>
          <MultiLineChart
            label="Pages and chapters"
            query={failed}
            series={[{ label: 'Pages', points: failed.data ?? [] }]}
          />
        </section>
        <section aria-label="Stacked error" className="flex flex-col gap-2">
          <h2 className="type-section-title text-foreground">StackedAreaChart, error</h2>
          <StackedAreaChart
            label="Pages by shelf"
            query={stackedFailed}
            xs={(stackedFailed.data ?? []).map((point) => point.x)}
            series={[{ label: 'Fiction', values: (stackedFailed.data ?? []).map((point) => point.y) }]}
          />
        </section>
      </div>
    )
  },
}
