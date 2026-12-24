import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { LayoutListIcon } from 'lucide-react'
import { createContext, useContext, useMemo, useState } from 'react'
import { createMemoryRouter, Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { DataTable, type DataTableCardLayout } from './data-table'

// DataTable's `onKeyOpen` (e2e/data-table-key-open.spec.ts): the app is told
// which row Enter is about to open, before it opens. "Told" under the
// screen lists the rows told of, in order. A phone row list under 48rem.
// - Told: the table opens the row after telling the app.
// - AppOpens: the app opens it itself (`event.preventDefault()`), at an
//   address of its own, so the page says who opened it.
// - Cards: a card layout, each card a link.
// - RowClick: `onRowClick` in place of `opens`.

type Book = { id: number; title: string; author: string }

const BOOKS: Book[] = [
  { id: 1, title: 'Harbour Lights', author: 'M. Okafor' },
  { id: 2, title: 'Winter Orchard', author: 'L. Brandt' },
  { id: 3, title: 'The Salt Road', author: 'A. Moreau' },
]

const noop = () => {}

const LINK_CLASS = 'font-medium text-foreground underline-offset-4 hover:underline'

const COLUMNS: LegacyColumnDef<Book, unknown>[] = [
  {
    id: 'title',
    header: 'Title',
    cell: ({ row }) => (
      <Link to={`/books/${row.original.id}`} className={LINK_CLASS}>
        {row.original.title}
      </Link>
    ),
  },
  {
    id: 'author',
    header: 'Author',
    cell: ({ row }) => (
      <Link to={`/authors/${row.original.id}`} className={LINK_CLASS}>
        {row.original.author}
      </Link>
    ),
  },
]

const CARDS: DataTableCardLayout<Book> = {
  id: 'cards',
  label: 'Cards',
  icon: LayoutListIcon,
  arrange: 'list',
  renderCard: (book) => (
    <Link to={`/books/${book.id}`} className="block rounded-md border border-border p-3 text-foreground">
      {book.title}
    </Link>
  ),
}

const Tell = createContext<(title: string) => void>(noop)

type ListProps = { appOpens?: boolean; cards?: boolean; rowClick?: boolean }

function BookList({ appOpens = false, cards = false, rowClick = false }: ListProps) {
  const tell = useContext(Tell)
  const navigate = useNavigate()
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title text-foreground">Books</h1>
      <DataTable<Book>
        columns={COLUMNS}
        opens={rowClick ? undefined : { kind: 'page', to: (book) => `/books/${book.id}` }}
        onRowClick={rowClick ? (book) => void navigate(`/books/${book.id}`) : undefined}
        onKeyOpen={(book, event) => {
          tell(book.title)
          if (!appOpens) return
          event.preventDefault()
          void navigate(`/books/${book.id}?by=app`, { flushSync: true })
        }}
        phoneRow={{ title: (book) => book.title, facts: (book) => [book.author] }}
        layouts={cards ? [CARDS] : undefined}
        layout={cards ? 'cards' : undefined}
        data={BOOKS}
        total={BOOKS.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No books yet"
        getRowId={(book) => String(book.id)}
      />
    </main>
  )
}

function OpenedPage({ kind }: { kind: 'Book' | 'Author' }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const byApp = search.get('by') === 'app'
  return (
    <div className="flex flex-col items-start gap-2 p-4 type-body">
      <h1 className="type-page-title text-foreground">
        {kind} {id}
        {byApp ? ' opened by the app' : ''}
      </h1>
      <button type="button" className="underline" onClick={() => void navigate(-1)}>
        Back
      </button>
    </div>
  )
}

function Screen(props: ListProps) {
  const [told, setTold] = useState<string[]>([])
  const tell = useMemo(() => (title: string) => setTold((titles) => [...titles, title]), [])
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <BookList {...props} /> },
      { path: '/books/:id', element: <OpenedPage kind="Book" /> },
      { path: '/authors/:id', element: <OpenedPage kind="Author" /> },
    ]),
  )
  return (
    <Tell value={tell}>
      <RouterProvider router={router} />
      <p className="px-4 type-caption text-muted-foreground" data-testid="told">
        Told: {told.join(', ') || 'none'}
      </p>
    </Tell>
  )
}

const meta: Meta = {
  title: 'app/DataTableKeyOpen',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}
export default meta

export const Told: StoryObj = { render: () => <Screen /> }

export const AppOpens: StoryObj = { render: () => <Screen appOpens /> }

export const Cards: StoryObj = { render: () => <Screen cards /> }

export const RowClick: StoryObj = { render: () => <Screen rowClick /> }
