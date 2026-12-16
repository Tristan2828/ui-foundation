import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { LayoutListIcon } from 'lucide-react'
import { useRef, useState, type KeyboardEvent } from 'react'
import { createMemoryRouter, Link, RouterProvider, useParams } from 'react-router'
import { Input } from '@/components/ui/input'
import { useFocusOnArrival } from '@/hooks/use-focus-on-arrival'
import { DataTable, type DataTableCardLayout } from './data-table'
import type { DataTableHandle } from './data-table-rows'
import { FilterBar } from './filter-bar'

// A list's search box and the keyboard (e2e/data-table-search-keys.spec.ts):
// arriving, the caret is in the box (not on a touch screen), and ↓ in it
// moves focus to the first row, where the list's ↑ and ↓ take over.
// - SearchToRows: FilterBar's search (`autoFocus`) in DataTable's toolbar,
//   rows that open their page, a phone row list under 48rem.
// - LinksOnly: rows that don't open, each name a link: ↓ goes to the first.
// - Cards: a card layout, each card a link: ↓ goes to the first.
// - OwnSearchBox: a search box of the app's own in the toolbar, with
//   `useFocusOnArrival` and the table's `ref`.

type Book = { id: number; title: string; author: string }

const BOOKS: Book[] = [
  { id: 1, title: 'Harbour Lights', author: 'M. Okafor' },
  { id: 2, title: 'Winter Orchard', author: 'L. Brandt' },
  { id: 3, title: 'The Salt Road', author: 'A. Moreau' },
  { id: 4, title: 'Paper Lanterns', author: 'K. Ito' },
]

const noop = () => {}

const linkedTitle: LegacyColumnDef<Book, unknown> = {
  id: 'title',
  header: 'Title',
  cell: ({ row }) => (
    <Link to={`/books/${row.original.id}`} className="font-medium text-foreground underline-offset-4 hover:underline">
      {row.original.title}
    </Link>
  ),
}
const author: LegacyColumnDef<Book, unknown> = { id: 'author', header: 'Author', cell: ({ row }) => row.original.author }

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

function useSearch() {
  const [search, setSearch] = useState('')
  const rows = BOOKS.filter((book) => book.title.toLowerCase().includes(search.toLowerCase()))
  return { search, setSearch, rows }
}

function tableProps(rows: Book[]) {
  return {
    data: rows,
    total: rows.length,
    page: 1,
    pageSize: 25,
    onPageChange: noop,
    sorting: [],
    onSortingChange: noop,
    isLoading: false,
    emptyTitle: 'No books match',
    getRowId: (book: Book) => String(book.id),
  }
}

function SearchToRowsList({ opens = true, cards = false }: { opens?: boolean; cards?: boolean }) {
  const { search, setSearch, rows } = useSearch()
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title text-foreground">Books</h1>
      <DataTable<Book>
        columns={[linkedTitle, author]}
        opens={opens ? { kind: 'page', to: (book) => `/books/${book.id}` } : undefined}
        phoneRow={{ title: (book) => book.title, facts: (book) => [book.author] }}
        layouts={cards ? [CARDS] : undefined}
        layout={cards ? 'cards' : undefined}
        toolbar={
          <FilterBar search={{ value: search, onChange: setSearch, placeholder: 'Search titles', label: 'Search books', autoFocus: true }} />
        }
        {...tableProps(rows)}
      />
    </main>
  )
}

function OwnSearchBoxList() {
  const { search, setSearch, rows } = useSearch()
  const table = useRef<DataTableHandle>(null)
  const searchBox = useFocusOnArrival<HTMLInputElement>()
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' && table.current?.focusRows()) event.preventDefault()
  }
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title text-foreground">Books</h1>
      <DataTable<Book>
        ref={table}
        columns={[linkedTitle, author]}
        opens={{ kind: 'page', to: (book) => `/books/${book.id}` }}
        phoneRow={{ title: (book) => book.title, facts: (book) => [book.author] }}
        toolbar={
          <Input
            ref={searchBox}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search titles"
            aria-label="Search books"
            className="max-w-64"
          />
        }
        {...tableProps(rows)}
      />
    </main>
  )
}

function BookPage() {
  const { id } = useParams()
  return <h1 className="type-page-title p-4 text-foreground">{BOOKS.find((book) => String(book.id) === id)?.title}</h1>
}

function InRouter({ element }: { element: React.ReactNode }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element },
      { path: '/books/:id', element: <BookPage /> },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/DataTableSearchKeys',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}
export default meta

export const SearchToRows: StoryObj = { render: () => <InRouter element={<SearchToRowsList />} /> }

export const LinksOnly: StoryObj = { render: () => <InRouter element={<SearchToRowsList opens={false} />} /> }

export const Cards: StoryObj = { render: () => <InRouter element={<SearchToRowsList cards />} /> }

export const OwnSearchBox: StoryObj = { render: () => <InRouter element={<OwnSearchBoxList />} /> }
