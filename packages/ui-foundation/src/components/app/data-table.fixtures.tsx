import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { BookOpenIcon, BriefcaseIcon, FileTextIcon, HeartIcon, HouseIcon, MusicIcon, PlaneIcon, Trash2Icon, VideoIcon, WalletIcon, type LucideIcon } from 'lucide-react'
import { cn } from 'cn'
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { createMemoryRouter, Link, RouterProvider } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { byDay } from '@/lib/group-by-day'
import { DataTable, type DataTableTotals } from './data-table'
import { EditInPlaceScope } from './edit-in-place-scope'
import { InlineCreate } from './inline-create'
import { PillFilter } from './pill-filter'
import { ChoiceCell, LinkCell, NameCell, RatingCell } from './row-edit-cells'

// DataTable's two opt-ins for a small entity, in a real browser
// (e2e/data-table.spec.ts), with axe and the token check in both themes:
// - EditInTheRows: saves take ~0.4s; a name another category has is refused
//   the way a server's 422 is. "Elsewhere" is a link that leaves the page,
//   for the leave prompt.
// - Sticky groups: the first and the wide one also sit below a bar the page
//   pins (`stickyTop`), taller on a phone. The framed ones pin the card's
//   own top bar too (`stickyToolbar`), the header and headings below it.
// - Grouped: six rows a page, so This week's group carries on to page 2.
//   Today is pinned (15 Oct 2026, UTC) so the headings never drift.
//   GroupedNoMatches opens on a type with no items: the empty state with
//   a way to take the filter off.
// - SeveralTables: the second table loads a moment after the first has its
//   rows, for the testing helper that waits on every data view of a page
//   (`expectDataViewsLoaded`).
// - Highlighted: `striped`, so the wash is measured over a stripe (cell
//   pattern 22). HighlightedHandBuilt: the same rows in a hand-built Table,
//   its next-up rows marked with TableRow's `highlighted`.
// - ListLook: the list defaults (content width, no stripes, row hover with
//   the hand cursor, a Notes column cut with `meta.clip`, `pageSizes`).
//   ListLookInRows is edited in place (`opens: rows`), so the arrow cursor.
// - RatedRows: rows that open a record, each with its stars (RatingCell):
//   a star saves and the row stays closed.
// - TitleColumn: long topics are cut at 24rem at every width, the whole
//   topic in a tooltip on hover and on the link's focus; TitleColumnWrap
//   wraps them at 24rem instead.
// - Totals: sums cover every matching row (eight, over two pages), not the
//   page; a Weight column hidden by `visibleColumns` hides its total too.

const ICONS = { house: HouseIcon, wallet: WalletIcon, briefcase: BriefcaseIcon, heart: HeartIcon, plane: PlaneIcon, book: BookOpenIcon } satisfies Record<string, LucideIcon>
type IconKey = keyof typeof ICONS
const ICON_LABELS: Record<IconKey, string> = { house: 'House', wallet: 'Wallet', briefcase: 'Briefcase', heart: 'Heart', plane: 'Plane', book: 'Book' }

// Whole class names: Tailwind only generates the ones written out.
const COLOURS = {
  blue: { label: 'Blue', className: 'text-category-1' },
  orange: { label: 'Orange', className: 'text-category-2' },
  green: { label: 'Green', className: 'text-category-3' },
  purple: { label: 'Purple', className: 'text-category-4' },
  navy: { label: 'Navy', className: 'text-category-10' },
} as const
type ColourKey = keyof typeof COLOURS

type Category = { id: number; name: string; colour: ColourKey; icon: IconKey; widgets: number; notes?: string; website?: string | null }

const SEED: Category[] = [
  { id: 1, name: 'Home', colour: 'blue', icon: 'house', widgets: 12, notes: 'Everything for the house, the garden shed and the garage loft', website: 'https://example.com/home' },
  { id: 2, name: 'Finance', colour: 'orange', icon: 'wallet', widgets: 4 },
  { id: 3, name: 'Work', colour: 'green', icon: 'briefcase', widgets: 27 },
  { id: 4, name: 'Health', colour: 'navy', icon: 'heart', widgets: 3 },
  { id: 5, name: 'Travel', colour: 'purple', icon: 'plane', widgets: 8 },
]

function Name({ category }: { category: Category }) {
  const Icon = ICONS[category.icon]
  return (
    <span className="inline-flex items-center gap-2 font-medium">
      <Icon aria-hidden="true" className={`size-4 shrink-0 ${COLOURS[category.colour].className}`} />
      {category.name}
    </span>
  )
}

function Colour({ colour }: { colour: ColourKey }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`size-2.5 rounded-full bg-current ${COLOURS[colour].className}`} />
      {COLOURS[colour].label}
    </span>
  )
}

const noop = () => {}

// --- width="content" -------------------------------------------------------

const READ_COLUMNS: LegacyColumnDef<Category, unknown>[] = [
  { id: 'name', header: 'Name', cell: ({ row }) => <Name category={row.original} /> },
  { id: 'colour', header: 'Colour', cell: ({ row }) => <Colour colour={row.original.colour} /> },
  { id: 'widgets', header: 'Widgets', cell: ({ row }) => <span className="tabular-nums">{row.original.widgets}</span> },
  // Long enough that the loaded table is wider than the 36rem minimum.
  { id: 'notes', header: 'Notes', cell: ({ row }) => row.original.notes ?? <span className="text-muted-foreground">—</span> },
  {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.original.name}`}>
        <Trash2Icon />
      </Button>
    ),
  },
]

type State = 'loaded' | 'loading' | 'empty' | 'error'
const LOAD_ERROR: AppError = { kind: 'server', message: 'The server had a problem. Try again in a moment.' }

function ContentWidthTable() {
  const [state, setState] = useState<State>('loaded')
  return (
    <div className="flex flex-col gap-4 p-6">
      <div role="group" aria-label="State" className="flex gap-1.5">
        {(['loaded', 'loading', 'empty', 'error'] as const).map((each) => (
          <Button key={each} size="sm" variant={each === state ? 'default' : 'outline'} aria-pressed={each === state} onClick={() => setState(each)}>
            {each}
          </Button>
        ))}
      </div>
      <h1 className="type-page-title text-foreground">Categories</h1>
      <DataTable<Category>
        width="content"
        columns={READ_COLUMNS}
        data={state === 'loaded' ? SEED : []}
        total={state === 'loaded' ? SEED.length : 0}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={state === 'loading'}
        error={state === 'error' ? LOAD_ERROR : null}
        onRetry={noop}
        emptyTitle="No categories yet"
        getRowId={(row) => String(row.id)}
        pinFirstColumn
        pinLastColumn
        toolbar={<Input className="w-64" placeholder="Search categories" aria-label="Search categories" />}
      />
    </div>
  )
}

// --- highlightRow ---------------------------------------------------------------

// Two rows marked to look at (one odd, one striped even), each also saying
// why in words, with muted text inside them and pinned first and last
// columns, so the wash, the darker muted grey and the bar are measured on
// both kinds of row and on the opaque pinned cells.
const NEXT_UP = new Set([2, 3])

const HIGHLIGHT_COLUMNS: LegacyColumnDef<Category, unknown>[] = [
  { id: 'name', header: 'Name', cell: ({ row }) => <Name category={row.original} /> },
  {
    id: 'state',
    header: 'State',
    cell: ({ row }) =>
      NEXT_UP.has(row.original.id) ? 'Next up' : <span className="text-muted-foreground">Waiting</span>,
  },
  {
    id: 'notes',
    header: 'Notes',
    cell: ({ row }) => <span className="text-muted-foreground">{row.original.notes ?? 'No notes'}</span>,
  },
  READ_COLUMNS[4],
]

function HighlightedTable() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Categories</h1>
      <DataTable<Category>
        columns={HIGHLIGHT_COLUMNS}
        data={SEED}
        total={SEED.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No categories yet"
        getRowId={(row) => String(row.id)}
        pinFirstColumn
        pinLastColumn
        striped
        highlightRow={(row) => NEXT_UP.has(row.id)}
      />
    </div>
  )
}

function HighlightedHandBuiltTable() {
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Categories</h1>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>State</TableHead>
            <TableHead>Notes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {SEED.map((category) => (
            <TableRow key={category.id} highlighted={NEXT_UP.has(category.id)}>
              <TableCell>{category.name}</TableCell>
              <TableCell>{NEXT_UP.has(category.id) ? 'Next up' : <span className="text-muted-foreground">Waiting</span>}</TableCell>
              <TableCell>
                <span className="text-muted-foreground">{category.notes ?? 'No notes'}</span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

// --- totals --------------------------------------------------------------------

type Item = { id: number; name: string; room: string; quantity: number; priceCents: number; targetCents: number; weightGrams: number }

const ITEMS: Item[] = [
  { id: 1, name: 'Desk lamp', room: 'Study', quantity: 2, priceCents: 3450, targetCents: 2900, weightGrams: 1200 },
  { id: 2, name: 'Bookshelf', room: 'Living room', quantity: 1, priceCents: 18900, targetCents: 15000, weightGrams: 32000 },
  { id: 3, name: 'Standing mat', room: 'Study', quantity: 1, priceCents: 4999, targetCents: 4000, weightGrams: 2100 },
  { id: 4, name: 'Coat hooks', room: 'Hall', quantity: 6, priceCents: 1275, targetCents: 1000, weightGrams: 900 },
  { id: 5, name: 'Bath towels', room: 'Bathroom', quantity: 4, priceCents: 5600, targetCents: 4800, weightGrams: 2400 },
  { id: 6, name: 'Pot rack', room: 'Kitchen', quantity: 1, priceCents: 8900, targetCents: 7500, weightGrams: 4300 },
  { id: 7, name: 'Shoe bench', room: 'Hall', quantity: 1, priceCents: 12900, targetCents: 11000, weightGrams: 9800 },
  { id: 8, name: 'Curtain rail', room: 'Bedroom', quantity: 2, priceCents: 3800, targetCents: 3000, weightGrams: 1600 },
]

const ITEMS_PAGE_SIZE = 5
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const kilograms = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })
const usd = (cents: number) => money.format(cents / 100)
const kg = (grams: number) => `${kilograms.format(grams / 1000)} kg`
const sum = (field: 'quantity' | 'priceCents' | 'targetCents' | 'weightGrams') => ITEMS.reduce((total, item) => total + item[field], 0)

// What the list endpoint sends beside `total`, for all eight items, not
// the page's five: the client only lays it out.
const ITEM_TOTALS: DataTableTotals = {
  label: `Total · ${ITEMS.length} items`,
  cells: {
    quantity: sum('quantity'),
    price: usd(sum('priceCents')),
    target: usd(sum('targetCents')),
    weight: kg(sum('weightGrams')),
  },
}

const ITEM_COLUMNS: LegacyColumnDef<Item, unknown>[] = [
  { id: 'name', header: 'Item', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  { id: 'room', header: 'Room', cell: ({ row }) => row.original.room },
  // Counts and money right-aligned (cell pattern 11), so the digits and
  // the sums under them line up. Price sorts, for its header's arrow.
  { id: 'quantity', header: 'Quantity', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.quantity}</span> },
  { id: 'price', accessorKey: 'priceCents', header: 'Price', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{usd(row.original.priceCents)}</span> },
  { id: 'target', header: 'Target Price', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{usd(row.original.targetCents)}</span> },
  { id: 'weight', header: 'Weight', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{kg(row.original.weightGrams)}</span> },
  {
    id: 'actions',
    header: () => <span className="sr-only">Actions</span>,
    cell: ({ row }) => (
      <Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.original.name}`}>
        <Trash2Icon />
      </Button>
    ),
  },
]

// Weight is the hidden one: a saved view that leaves it out.
const ITEM_VISIBLE_COLUMNS = ['name', 'room', 'quantity', 'price', 'target', 'actions']

function TotalsTable() {
  const [state, setState] = useState<State>('loaded')
  const [page, setPage] = useState(1)
  const loaded = state === 'loaded'
  return (
    <div className="flex flex-col gap-4 p-6">
      <div role="group" aria-label="State" className="flex gap-1.5">
        {(['loaded', 'loading', 'empty', 'error'] as const).map((each) => (
          <Button key={each} size="sm" variant={each === state ? 'default' : 'outline'} aria-pressed={each === state} onClick={() => setState(each)}>
            {each}
          </Button>
        ))}
      </div>
      <h1 className="type-page-title text-foreground">Shopping list</h1>
      <DataTable<Item>
        columns={ITEM_COLUMNS}
        data={loaded ? ITEMS.slice((page - 1) * ITEMS_PAGE_SIZE, page * ITEMS_PAGE_SIZE) : []}
        total={loaded ? ITEMS.length : 0}
        page={page}
        pageSize={ITEMS_PAGE_SIZE}
        onPageChange={setPage}
        sorting={[]}
        onSortingChange={noop}
        isLoading={state === 'loading'}
        error={state === 'error' ? LOAD_ERROR : null}
        onRetry={noop}
        emptyTitle="Nothing on the list yet"
        getRowId={(row) => String(row.id)}
        visibleColumns={ITEM_VISIBLE_COLUMNS}
        pinFirstColumn
        pinLastColumn
        // As an app passes it: the server's totals whatever the state;
        // the table shows them only beside rows.
        totals={ITEM_TOTALS}
      />
    </div>
  )
}

// --- Editing in the rows -------------------------------------------------------

// A tiny in-memory server: each save answers after a wait, and a name
// another category has is a 422 on `name`.
class CategoryServer {
  items = SEED
  private nextId = 6
  private listeners = new Set<() => void>()
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => void this.listeners.delete(listener)
  }
  snapshot = () => this.items
  private set(items: Category[]) {
    this.items = items
    for (const listener of this.listeners) listener()
  }
  private refuseTaken(name: string | undefined, id?: number) {
    if (name === undefined) return
    if (this.items.some((other) => other.id !== id && other.name.toLowerCase() === name.toLowerCase())) {
      const error: AppError = { kind: 'validation', message: 'Check the highlighted fields.', fieldErrors: { name: ['A category with this name already exists'] } }
      throw error
    }
  }
  private later<T>(work: () => T) {
    return new Promise<T>((resolve, reject) =>
      setTimeout(() => {
        try {
          resolve(work())
        } catch (error) {
          reject(error)
        }
      }, 400),
    )
  }
  update = (id: number, change: Partial<Category>) =>
    this.later(() => {
      this.refuseTaken(change.name, id)
      this.set(this.items.map((item) => (item.id === id ? { ...item, ...change } : item)))
    })
  create = (name: string) =>
    this.later(() => {
      this.refuseTaken(name)
      this.set([...this.items, { id: this.nextId++, name, colour: 'blue', icon: 'house', widgets: 0 }])
    })
  remove = (id: number) => this.later(() => this.set(this.items.filter((item) => item.id !== id)))
}

// The form's rule for a name.
const NAME_RULE = {
  safeParse: (value: unknown) => {
    const name = String(value).trim()
    if (name === '') return { success: false as const, error: { issues: [{ message: 'Give the category a name' }] } }
    if (name.length > 40) return { success: false as const, error: { issues: [{ message: 'A name must be 40 characters or fewer' }] } }
    return { success: true as const, data: name }
  },
}

const COLOUR_KEYS = Object.keys(COLOURS) as ColourKey[]
const ICON_KEYS = Object.keys(ICONS) as IconKey[]

// Made once per table: new column definitions on every render would
// remount the cells, and an open one with them.
function editColumns(server: CategoryServer): LegacyColumnDef<Category, unknown>[] {
  return [
    {
      id: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <NameCell
          label={`Name of ${row.original.name}`}
          value={row.original.name}
          schema={NAME_RULE}
          save={(name) => server.update(row.original.id, { name })}
        >
          <Name category={row.original} />
        </NameCell>
      ),
    },
    {
      id: 'colour',
      header: 'Colour',
      cell: ({ row }) => (
        <ChoiceCell<ColourKey>
          label={`Colour of ${row.original.name}`}
          value={row.original.colour}
          options={COLOUR_KEYS}
          render={(colour) => <Colour colour={colour} />}
          save={(colour) => server.update(row.original.id, { colour })}
        />
      ),
    },
    {
      id: 'icon',
      header: 'Icon',
      cell: ({ row }) => (
        <ChoiceCell<IconKey>
          label={`Icon of ${row.original.name}`}
          value={row.original.icon}
          options={ICON_KEYS}
          render={(icon) => ICON_LABELS[icon]}
          save={(icon) => server.update(row.original.id, { icon })}
        />
      ),
    },
    {
      id: 'website',
      header: 'Website',
      cell: ({ row }) => (
        <LinkCell
          label={`Website of ${row.original.name}`}
          value={row.original.website ?? null}
          emptyLabel="No website"
          save={(website) => server.update(row.original.id, { website })}
        />
      ),
    },
    { id: 'widgets', header: 'Widgets', cell: ({ row }) => <span className="tabular-nums">{row.original.widgets}</span> },
    {
      id: 'actions',
      header: () => <span className="sr-only">Actions</span>,
      cell: ({ row }) => (
        <Button variant="ghost" size="icon-sm" aria-label={`Delete ${row.original.name}`} onClick={() => server.remove(row.original.id)}>
          <Trash2Icon />
        </Button>
      ),
    },
  ]
}

function EditInRowsTable() {
  const [server] = useState(() => new CategoryServer())
  const data = useSyncExternalStore(server.subscribe, server.snapshot)
  const columns = useMemo(() => editColumns(server), [server])
  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="type-page-title text-foreground">Categories</h1>
        <Link to="/elsewhere" className="type-label text-link underline underline-offset-4">
          Elsewhere
        </Link>
      </div>
      <DataTable<Category>
        width="content"
        columns={columns}
        data={data}
        total={data.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No categories yet"
        getRowId={(row) => String(row.id)}
        pinFirstColumn
        pinLastColumn
        toolbar={<InlineCreate label="New Category's Name" schema={NAME_RULE} create={server.create} />}
      />
    </div>
  )
}

function InRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <EditInRowsTable /> },
      { path: '/elsewhere', element: <p className="p-6 type-body text-foreground">Somewhere else.</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

// --- grouped under headings, with a pill filter ------------------------------

type Kind = 'video' | 'audio' | 'text'
type FeedItem = { id: number; title: string; kind: Kind; publishedAt: string; minutes: number }

const KIND_LABELS: Record<Kind, string> = { video: 'Video', audio: 'Audio', text: 'Text' }
const KIND_ICONS: Record<Kind, LucideIcon> = { video: VideoIcon, audio: MusicIcon, text: FileTextIcon }

// Newest first, as a server would send them. No text items, so that pill
// shows the empty state.
const FEED: FeedItem[] = [
  { id: 1, title: 'Morning briefing', kind: 'audio', publishedAt: '2026-10-15T07:30:00Z', minutes: 18 },
  { id: 2, title: 'How the bridge was built', kind: 'video', publishedAt: '2026-10-15T06:10:00Z', minutes: 42 },
  { id: 3, title: 'Kitchen garden, week 40', kind: 'video', publishedAt: '2026-10-14T19:00:00Z', minutes: 12 },
  { id: 4, title: 'Evening news', kind: 'audio', publishedAt: '2026-10-14T18:00:00Z', minutes: 30 },
  { id: 5, title: 'Interview: the new library', kind: 'audio', publishedAt: '2026-10-13T12:00:00Z', minutes: 55 },
  { id: 6, title: 'Bread at home', kind: 'video', publishedAt: '2026-10-13T09:00:00Z', minutes: 9 },
  { id: 7, title: 'Rail timetable changes', kind: 'audio', publishedAt: '2026-10-12T16:00:00Z', minutes: 7 },
  { id: 8, title: 'Autumn walks', kind: 'video', publishedAt: '2026-10-09T10:00:00Z', minutes: 21 },
  { id: 9, title: 'Weekend debate', kind: 'audio', publishedAt: '2026-10-07T20:00:00Z', minutes: 64 },
  { id: 10, title: 'Repairing a bicycle wheel', kind: 'video', publishedAt: '2026-09-30T08:00:00Z', minutes: 16 },
  { id: 11, title: 'Harvest festival', kind: 'video', publishedAt: '2026-08-22T13:00:00Z', minutes: 33 },
]

const FEED_PAGE_SIZE = 6
const FEED_NOW = new Date('2026-10-15T10:00:00Z')
const byPublished = byDay<FeedItem>('publishedAt', { now: FEED_NOW, timeZone: 'UTC' })

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  if (hours === 0) return `${rest} m`
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} m`
}

// A list's two columns: what the item is (its type's icon, title and
// length) takes the width, and its action sits at the end.
const FEED_COLUMNS: LegacyColumnDef<FeedItem, unknown>[] = [
  {
    id: 'title',
    header: 'Item',
    cell: ({ row }) => {
      const Icon = KIND_ICONS[row.original.kind]
      return (
        <span className="flex items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <span className="flex flex-col whitespace-normal">
            <span className="font-medium text-foreground">{row.original.title}</span>
            <span className="type-caption text-muted-foreground">
              {KIND_LABELS[row.original.kind]} · {duration(row.original.minutes)}
            </span>
          </span>
        </span>
      )
    },
  },
  {
    id: 'actions',
    header: 'Actions',
    meta: { align: 'center' },
    cell: ({ row }) => (
      <Button variant="outline" size="sm" aria-label={`Open ${row.original.title}`}>
        Open
      </Button>
    ),
  },
]

function FeedTable() {
  const { page, filters, setFilter, setPage } = useTableUrlState(['kind'])
  const matching = filters.kind ? FEED.filter((item) => item.kind === filters.kind) : FEED
  const rows = matching.slice((page - 1) * FEED_PAGE_SIZE, page * FEED_PAGE_SIZE)
  const kindLabel = filters.kind ? KIND_LABELS[filters.kind as Kind]?.toLowerCase() : null
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Feed</h1>
      <DataTable<FeedItem>
        header={false}
        groupBy={byPublished}
        groupSummary={(items) => `${items.length} · ${duration(items.reduce((sum, item) => sum + item.minutes, 0))}`}
        columns={FEED_COLUMNS}
        data={rows}
        total={matching.length}
        page={page}
        pageSize={FEED_PAGE_SIZE}
        onPageChange={setPage}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        getRowId={(row) => String(row.id)}
        emptyTitle={kindLabel ? `No ${kindLabel} items` : 'Nothing in the feed yet'}
        emptyAction={
          filters.kind ? (
            <Button variant="outline" onClick={() => setFilter('kind', '')}>
              Show All Types
            </Button>
          ) : undefined
        }
        toolbar={
          <PillFilter
            label="Type"
            options={(Object.keys(KIND_LABELS) as Kind[]).map((kind) => ({ value: kind, label: KIND_LABELS[kind] }))}
            value={filters.kind}
            onValueChange={(kind) => setFilter('kind', kind)}
          />
        }
      />
    </div>
  )
}

function FeedInRouter({ path }: { path: string }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <FeedTable /> }], { initialEntries: [path] }))
  return <RouterProvider router={router} />
}

// --- group headings pinned while scrolling ------------------------------------

type DayEntry = { id: number; title: string; area: string; detail: string; minutes: number; day: string }

const ENTRY_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday']
const ENTRIES: DayEntry[] = Array.from({ length: 48 }, (_, index) => ({
  id: index + 1,
  title: `Entry ${index + 1}`,
  area: ['Kitchen', 'Garden', 'Garage'][index % 3],
  detail: 'A longer description that takes up its own wide column',
  minutes: 5 + (index % 7) * 5,
  day: ENTRY_DAYS[Math.floor(index / 12)],
}))

const ENTRY_COLUMNS: LegacyColumnDef<DayEntry, unknown>[] = [
  { id: 'title', header: 'Entry', cell: ({ row }) => row.original.title },
  { id: 'area', header: 'Area', cell: ({ row }) => row.original.area },
  { id: 'minutes', header: 'Time', meta: { align: 'right' }, cell: ({ row }) => `${row.original.minutes} m` },
  {
    id: 'actions',
    header: 'Actions',
    meta: { align: 'center' },
    cell: ({ row }) => (
      <Button variant="outline" size="sm" aria-label={`Open ${row.original.title}`}>
        Open
      </Button>
    ),
  },
]

const WIDE_ENTRY_COLUMNS: LegacyColumnDef<DayEntry, unknown>[] = [
  ...ENTRY_COLUMNS.slice(0, 3),
  ...['First note', 'Second note', 'Third note'].map(
    (header): LegacyColumnDef<DayEntry, unknown> => ({
      id: header,
      header,
      cell: ({ row }) => <span className="inline-block w-96">{row.original.detail}</span>,
    }),
  ),
  ENTRY_COLUMNS[3],
]

function StickyGroupsTable({
  wide = false,
  header,
  pinFirstColumn,
  pageBar = false,
  framed = false,
}: {
  wide?: boolean
  header?: boolean
  pinFirstColumn?: boolean
  pageBar?: boolean
  framed?: boolean
}) {
  const title = <h1 className="type-page-title text-foreground">Entries</h1>
  return (
    // With `pageBar`, the page pins a bar of its own, taller on a phone (its
    // height a variable set per breakpoint), and the table sits below it.
    <main className={cn('flex flex-col gap-4 p-6', pageBar && 'pt-0 [--page-bar:3.5rem] md:[--page-bar:3rem]')}>
      {pageBar ? (
        <div
          data-testid="page-bar"
          className="sticky top-0 z-40 -mx-6 flex h-(--page-bar) items-center border-b border-border bg-background px-6"
        >
          {title}
        </div>
      ) : (
        title
      )}
      <DataTable<DayEntry>
        stickyGroupHeadings
        stickyTop={pageBar ? 'var(--page-bar)' : undefined}
        {...(framed
          ? {
              look: 'framed' as const,
              stickyToolbar: true,
              toolbar: <Input className="w-64" placeholder="Search entries" aria-label="Search entries" />,
            }
          : {})}
        groupBy={(row) => ({ key: row.day, label: row.day })}
        groupSummary={(rows) => `${rows.length} entries`}
        columns={wide ? WIDE_ENTRY_COLUMNS : ENTRY_COLUMNS}
        header={header}
        pinFirstColumn={pinFirstColumn}
        data={ENTRIES}
        total={ENTRIES.length}
        page={1}
        pageSize={ENTRIES.length}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        getRowId={(row) => String(row.id)}
        emptyTitle="Nothing logged yet"
      />
    </main>
  )
}

// --- several tables on one page ------------------------------------------------

function ReadTable({ title, rows, isLoading }: { title: string; rows: Category[]; isLoading: boolean }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <h2 className="type-section-title text-foreground">{title}</h2>
      <DataTable<Category>
        columns={READ_COLUMNS}
        data={isLoading ? [] : rows}
        total={isLoading ? 0 : rows.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={isLoading}
        emptyTitle="Nothing here yet"
        getRowId={(row) => String(row.id)}
      />
    </section>
  )
}

function SeveralTablesPage() {
  const [secondLoading, setSecondLoading] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setSecondLoading(false), 1500)
    return () => clearTimeout(timer)
  }, [])
  return (
    <main className="flex flex-col gap-6 p-6">
      <h1 className="type-page-title text-foreground">Budget</h1>
      <ReadTable title="Spending" rows={SEED.slice(0, 3)} isLoading={false} />
      <ReadTable title="Saving" rows={SEED.slice(3)} isLoading={secondLoading} />
    </main>
  )
}

// --- a list's look -------------------------------------------------------

type Recipe = { id: number; name: string; course: string; minutes: number; notes: string }

const COURSES = ['Breakfast', 'Lunch', 'Dinner', 'Dessert']
const RECIPE_NOTES = [
  'Soak the oats overnight, then warm them through with a pinch of salt and top with whatever fruit is in season',
  'Quick',
  'Roast the vegetables first so they brown, then fold them into the grain with the dressing while still warm',
  '',
  'Double the batch and freeze half',
]
const RECIPES: Recipe[] = Array.from({ length: 120 }, (_, index) => ({
  id: index + 1,
  name: `Recipe ${index + 1}`,
  course: COURSES[index % COURSES.length]!,
  minutes: 10 + ((index * 7) % 50),
  notes: RECIPE_NOTES[index % RECIPE_NOTES.length]!,
}))

const RECIPE_COLUMNS: LegacyColumnDef<Recipe, unknown>[] = [
  {
    id: 'name',
    header: 'Name',
    cell: ({ row }) => (
      <Link to={`/recipes/${row.original.id}`} className="font-medium text-foreground">
        {row.original.name}
      </Link>
    ),
  },
  { id: 'course', header: 'Course', cell: ({ row }) => row.original.course },
  { id: 'minutes', header: 'Minutes', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.minutes}</span> },
  {
    id: 'notes',
    header: 'Notes',
    meta: { clip: true },
    cell: ({ row }) => row.original.notes || <span className="text-muted-foreground">No notes</span>,
  },
]

function RecipesTable({ variant }: { variant: 'opens' | 'rows' | 'striped' }) {
  const { page, setPage, pageSize, pageSizes, setPageSize } = useTableUrlState([], [], {}, {
    pageSizeStorageKey: `fixtures:recipes-${variant}:page-size`,
  })
  const rows = RECIPES.slice((page - 1) * pageSize, page * pageSize)
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Recipes</h1>
      <DataTable<Recipe>
        columns={RECIPE_COLUMNS}
        data={rows}
        total={RECIPES.length}
        page={page}
        pageSize={pageSize}
        pageSizes={pageSizes}
        onPageSizeChange={setPageSize}
        onPageChange={setPage}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No recipes yet"
        pinFirstColumn
        opens={variant === 'rows' ? { kind: 'rows' } : { kind: 'page', to: (row) => `/recipes/${row.id}` }}
        toolbar={<Input className="w-64" placeholder="Search recipes" aria-label="Search recipes" />}
        {...(variant === 'striped' ? { striped: true, width: 'full' as const } : {})}
      />
    </div>
  )
}

function RecipesInRouter({ variant }: { variant: 'opens' | 'rows' | 'striped' }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <RecipesTable variant={variant} /> },
      { path: '/recipes/:id', element: <p className="p-6 type-body text-foreground">A recipe's page.</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

// --- stars in rows that open a record -------------------------------------

type RatedRecipe = { id: number; name: string; rating: number | null }

const RATED: RatedRecipe[] = [
  { id: 1, name: 'Tomato soup', rating: 4 },
  { id: 2, name: 'Lemon tart', rating: null },
  { id: 3, name: 'Flatbread', rating: 2 },
]

function RatedRowsTable() {
  const [rows, setRows] = useState(RATED)
  const columns = useMemo<LegacyColumnDef<RatedRecipe, unknown>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <Link to={`/recipes/${row.original.id}`} className="font-medium text-foreground">
            {row.original.name}
          </Link>
        ),
      },
      {
        id: 'rating',
        header: 'Rating',
        cell: ({ row }) => (
          <RatingCell
            label={`Rating of ${row.original.name}`}
            value={row.original.rating}
            save={async (rating) => setRows((was) => was.map((one) => (one.id === row.original.id ? { ...one, rating } : one)))}
          />
        ),
      },
    ],
    [],
  )
  return (
    <EditInPlaceScope>
      <div className="flex flex-col gap-4 p-6">
        <h1 className="type-page-title text-foreground">Rated recipes</h1>
        <DataTable<RatedRecipe>
          columns={columns}
          data={rows}
          total={rows.length}
          page={1}
          pageSize={25}
          onPageChange={noop}
          sorting={[]}
          onSortingChange={noop}
          isLoading={false}
          emptyTitle="No recipes yet"
          getRowId={(row) => String(row.id)}
          opens={{ kind: 'page', to: (row) => `/recipes/${row.id}` }}
        />
      </div>
    </EditInPlaceScope>
  )
}

function RatedRowsInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <RatedRowsTable /> },
      { path: '/recipes/:id', element: <p className="p-6 type-body text-foreground">A recipe's page.</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

// --- the title column ----------------------------------------------------

type Discussion = { id: number; topic: string; started: string; replies: number; status: string }

const DISCUSSIONS: Discussion[] = [
  { id: 1, topic: 'Whether the morning stretches should move to the evening now that the days are shorter and the mornings colder', started: '2 Nov', replies: 14, status: 'Open' },
  { id: 2, topic: 'Shoes for the long walks', started: '29 Oct', replies: 3, status: 'Open' },
  { id: 3, topic: 'What to ask at the next visit about the plan for the rest of the winter, and how to track it week by week', started: '21 Oct', replies: 8, status: 'Resolved' },
  { id: 4, topic: 'A standing desk', started: '12 Oct', replies: 0, status: 'Open' },
]

const TITLE_LINK_CLASS =
  'rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline ' +
  'focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50'

type DiscussionsLook = 'cut' | 'wrap' | 'fill'

function discussionColumns(look: DiscussionsLook): LegacyColumnDef<Discussion, unknown>[] {
  return [
    {
      id: 'topic',
      header: 'Topic',
      ...(look === 'wrap' ? { meta: { wrap: true } } : look === 'fill' ? { meta: { fill: true } } : {}),
      cell: ({ row }) => (
        <Link to={`/discussions/${row.original.id}`} className={TITLE_LINK_CLASS}>
          {row.original.topic}
        </Link>
      ),
    },
    { id: 'started', header: 'Started', cell: ({ row }) => row.original.started },
    { id: 'replies', header: 'Replies', meta: { align: 'right' }, cell: ({ row }) => <span className="tabular-nums">{row.original.replies}</span> },
    { id: 'status', header: 'Status', cell: ({ row }) => row.original.status },
  ]
}

function DiscussionsTable({ look }: { look: DiscussionsLook }) {
  const columns = useMemo(() => discussionColumns(look), [look])
  return (
    <div className="flex flex-col gap-4 p-6">
      <h1 className="type-page-title text-foreground">Discussions</h1>
      <DataTable<Discussion>
        columns={columns}
        data={DISCUSSIONS}
        total={DISCUSSIONS.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No discussions yet"
        getRowId={(row) => String(row.id)}
        opens={{ kind: 'page', to: (row) => `/discussions/${row.id}` }}
        {...(look === 'fill' ? { width: 'full' as const } : {})}
      />
    </div>
  )
}

function DiscussionsInRouter({ look }: { look: DiscussionsLook }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <DiscussionsTable look={look} /> },
      { path: '/discussions/:id', element: <p className="p-6 type-body text-foreground">A discussion's page.</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/DataTable',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const ContentWidth: StoryObj = { render: () => <ContentWidthTable /> }

export const EditInTheRows: StoryObj = { render: () => <InRouter /> }

export const Grouped: StoryObj = { render: () => <FeedInRouter path="/" /> }

export const StickyGroups: StoryObj = { render: () => <StickyGroupsTable /> }

export const StickyGroupsNoHeader: StoryObj = { render: () => <StickyGroupsTable header={false} /> }

export const StickyGroupsWide: StoryObj = { render: () => <StickyGroupsTable wide pinFirstColumn /> }

export const StickyGroupsBelowABar: StoryObj = { render: () => <StickyGroupsTable pageBar /> }

export const StickyGroupsWideBelowABar: StoryObj = { render: () => <StickyGroupsTable wide pinFirstColumn pageBar /> }

export const StickyGroupsFramed: StoryObj = { render: () => <StickyGroupsTable framed /> }

export const StickyGroupsFramedBelowABar: StoryObj = { render: () => <StickyGroupsTable framed pageBar /> }

export const Highlighted: StoryObj = { render: () => <HighlightedTable /> }

export const HighlightedHandBuilt: StoryObj = { render: () => <HighlightedHandBuiltTable /> }

export const Totals: StoryObj = { render: () => <TotalsTable /> }

export const GroupedNoMatches: StoryObj = { render: () => <FeedInRouter path="/?kind=text" /> }

export const SeveralTables: StoryObj = { render: () => <SeveralTablesPage /> }

export const ListLook: StoryObj = { render: () => <RecipesInRouter variant="opens" /> }

export const ListLookInRows: StoryObj = { render: () => <RecipesInRouter variant="rows" /> }

export const ListLookStriped: StoryObj = { render: () => <RecipesInRouter variant="striped" /> }

export const RatedRows: StoryObj = { render: () => <RatedRowsInRouter /> }

export const TitleColumn: StoryObj = { render: () => <DiscussionsInRouter look="cut" /> }

export const TitleColumnWrap: StoryObj = { render: () => <DiscussionsInRouter look="wrap" /> }

export const TitleColumnFill: StoryObj = { render: () => <DiscussionsInRouter look="fill" /> }
