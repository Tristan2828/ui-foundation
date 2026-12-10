import type { Meta, StoryObj } from '@/fixtures/types'
import { useRef, useState, type ReactElement } from 'react'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { LayoutGridIcon } from 'lucide-react'
import { createBrowserRouter, createMemoryRouter, Link, RouterProvider, useLocation } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useTableLayout } from '@/hooks/use-table-layout'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { DataTable, type DataTableGrouping, type SortingState } from './data-table'
import { editInPlace } from './edit-in-place'
import { EntityView, type EntityViewSection } from './entity-view'

// Editing in place and tables, the states between the usual ones (e2e/edit-and-tables.spec.ts):
// - Leave mid-save: Enter saves the owner (slowly); a link away waits for
//   the save and goes. "refuse" is refused, and leaving then asks.
// - Refetch error: "Fail The Refetch" fails the record's background
//   refetch; the record stays, an open field's draft with it.
// - Table refetch error: the same for a list's rows.
// - Panel links: a panel table whose rows hold a title link, an email, a
//   site and another record. Only the title link picks the row.
// - Double remove: a list of four, saved slowly.
// - Shift-click sort, groups that keep their place, and a layout and a
//   page written in one handler (a browser router, so the address bar is
//   this router's).

const DROPPED: AppError = { kind: 'network', message: 'The connection dropped.' }
const REFUSED: AppError = { kind: 'server', message: 'Refused, as a server would.' }

const slow = <T,>(apply: () => T, ms = 600) => new Promise<T>((resolve) => setTimeout(() => resolve(apply()), ms))

function ownerField(owner: string, setOwner: (next: string) => void) {
  return editInPlace<string>({
    kind: 'text',
    value: owner,
    save: (next) =>
      next.trim() === 'refuse'
        ? new Promise((_, reject) => setTimeout(() => reject(REFUSED), 600))
        : slow(() => setOwner(next)),
    control: (props) => (
      <Input
        id={props.id}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        readOnly={props.disabled}
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
}

function OwnerRecord({ error, onRetry, actions }: { error?: AppError | null; onRetry?: () => void; actions?: ReactElement }) {
  const [owner, setOwner] = useState('Ada Lovelace')
  const sections: EntityViewSection[] = [
    { title: 'Summary', fields: [{ label: 'Owner', value: owner, edit: ownerField(owner, setOwner) }, { label: 'Floor', value: 'Third' }] },
  ]
  return (
    <EntityView
      isLoading={false}
      error={error}
      onRetry={onRetry}
      back={{ to: '/projects', label: 'Projects' }}
      title="Office move"
      actions={actions}
      sections={sections}
    />
  )
}

function LeaveMidSaveDemo() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '/',
        element: (
          <OwnerRecord
            actions={
              <Link to="/elsewhere" className="type-label text-link underline underline-offset-4">
                Go Elsewhere
              </Link>
            }
          />
        ),
      },
      { path: '/elsewhere', element: <p className="type-body">Somewhere else</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

function RefetchErrorRecord() {
  const [error, setError] = useState<AppError | null>(null)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setError(DROPPED)}>
          Fail The Refetch
        </Button>
      </div>
      <OwnerRecord error={error} onRetry={() => setError(null)} />
    </div>
  )
}

function RefetchErrorDemo() {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <RefetchErrorRecord /> }]))
  return <RouterProvider router={router} />
}

type Chore = { id: number; title: string; status: string; minutes: number }

const CHORES: Chore[] = [
  { id: 1, title: 'Descale the kettle', status: 'doing', minutes: 10 },
  { id: 2, title: 'Rake the leaves', status: 'doing', minutes: 40 },
  { id: 3, title: 'Take the bins out', status: 'done', minutes: 5 },
]

const choreColumns: LegacyColumnDef<Chore, unknown>[] = [
  { id: 'title', accessorKey: 'title', header: 'Chore' },
  { id: 'minutes', accessorKey: 'minutes', header: 'Minutes' },
]

function TableRefetchErrorDemo() {
  const [error, setError] = useState<AppError | null>(null)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={() => setError(DROPPED)}>
          Fail The Refetch
        </Button>
      </div>
      <DataTable<Chore>
        columns={choreColumns}
        data={CHORES}
        total={CHORES.length}
        page={1}
        pageSize={25}
        onPageChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        isLoading={false}
        error={error}
        onRetry={() => setError(null)}
        emptyTitle="No chores yet"
        getRowId={(row) => String(row.id)}
      />
    </div>
  )
}

const linkClass = 'text-link underline underline-offset-4'

const panelColumns: LegacyColumnDef<Chore, unknown>[] = [
  {
    id: 'title',
    header: 'Chore',
    cell: ({ row }) => (
      <Link to={`/chores/${row.original.id}`} className={linkClass}>
        {row.original.title}
      </Link>
    ),
  },
  {
    id: 'contact',
    header: 'Contact',
    cell: ({ row }) => (
      <a href={`mailto:chores-${row.original.id}@example.com`} className={linkClass}>
        Email {row.original.id}
      </a>
    ),
  },
  {
    id: 'site',
    header: 'Guide',
    cell: ({ row }) => (
      <a href={`https://example.com/guides/${row.original.id}`} className={linkClass}>
        Guide {row.original.id}
      </a>
    ),
  },
  {
    id: 'owner',
    header: 'Owner',
    cell: ({ row }) => (
      <Link to={`/people/${row.original.id}`} className={linkClass}>
        Owner {row.original.id}
      </Link>
    ),
  },
]

function PanelTable() {
  return (
    <DataTable<Chore>
      columns={panelColumns}
      data={CHORES}
      total={CHORES.length}
      page={1}
      pageSize={25}
      onPageChange={() => {}}
      sorting={[]}
      onSortingChange={() => {}}
      isLoading={false}
      emptyTitle="No chores yet"
      getRowId={(row) => String(row.id)}
      detailLabel="Chore"
      detailPanel={(chore) => <p className="type-body text-foreground">{chore.title}, {chore.minutes} minutes</p>}
    />
  )
}

function PanelLinksDemo() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <PanelTable /> },
      { path: '/people/:id', element: <p className="type-body">A person's page</p> },
      { path: '/chores/:id', element: <p className="type-body">A chore's page</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

type Task = { text: string; done: boolean }

// A list held in state, saved after a short wait like a server would.
function useSavedList(initial: Task[]) {
  const [items, setItems] = useState(initial)
  const latest = useRef(initial)
  const save = (change: (current: Task[]) => Task[]) =>
    slow(() => {
      latest.current = change(latest.current)
      setItems(latest.current)
    }, 300)
  return { items, save }
}

function DoubleRemoveRecord() {
  const { items, save } = useSavedList([
    { text: 'Book the lift', done: false },
    { text: 'Label the boxes', done: false },
    { text: 'Pack the kitchen', done: false },
    { text: 'Return the keys', done: false },
  ])
  const list = editInPlace<Task>({
    kind: 'list',
    value: items,
    save,
    newItem: () => ({ text: '', done: false }),
    itemName: (index) => `Item ${index + 1}`,
    addLabel: 'Add Item',
    renderShown: (task) => <span>{task.text}</span>,
    renderItem: ({ value, onChange, disabled, invalid, describedBy, index }) => (
      <Input
        value={value.text}
        readOnly={disabled}
        aria-invalid={invalid || undefined}
        aria-label={`Item ${index + 1} text`}
        aria-describedby={describedBy}
        onChange={(event) => onChange({ ...value, text: event.target.value })}
      />
    ),
  })
  const sections: EntityViewSection[] = [{ title: 'Checklist', content: null, emptyLabel: 'No items', edit: list }]
  return <EntityView isLoading={false} back={{ to: '/', label: 'Projects' }} title="Office move" sections={sections} />
}

function DoubleRemoveDemo() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <DoubleRemoveRecord /> }]))
  return <RouterProvider router={router} />
}

function Address() {
  const { search } = useLocation()
  return (
    <p className="type-caption text-muted-foreground" data-testid="address">
      {search || 'no query'}
    </p>
  )
}

function SortTable() {
  const { sorting, setSorting, page, setPage } = useTableUrlState([])
  return (
    <div className="flex flex-col gap-4">
      <Address />
      <DataTable<Chore>
        columns={choreColumns}
        data={CHORES}
        total={CHORES.length}
        page={page}
        pageSize={25}
        onPageChange={setPage}
        sorting={sorting}
        onSortingChange={(next: SortingState) => setSorting(next)}
        isLoading={false}
        emptyTitle="No chores yet"
        getRowId={(row) => String(row.id)}
      />
    </div>
  )
}

function ShiftClickSortDemo() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <SortTable /> }]))
  return <RouterProvider router={router} />
}

const STATUS: DataTableGrouping<Chore> = {
  id: 'status',
  label: 'Status',
  options: [
    { value: 'todo', label: 'To do' },
    { value: 'doing', label: 'Doing' },
    { value: 'done', label: 'Done' },
  ],
  value: (chore) => chore.status,
}

function GroupsKeepTheirPlaceDemo() {
  const [rows, setRows] = useState(CHORES)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => setRows([{ id: 9, title: 'Water the plants', status: 'todo', minutes: 5 }, ...CHORES])}
        >
          Add A To Do
        </Button>
      </div>
      <DataTable<Chore>
        columns={choreColumns}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={25}
        onPageChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        isLoading={false}
        emptyTitle="No chores yet"
        getRowId={(row) => String(row.id)}
        groupings={[STATUS]}
        grouping="status"
        onGroupingChange={() => {}}
      />
    </div>
  )
}

function LayoutAndPageTable() {
  const { page, setPage } = useTableUrlState([])
  const { layout, setLayout } = useTableLayout({ layouts: ['table', 'cards'] })
  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setPage(2)
            setLayout('cards')
          }}
        >
          Cards On Page Two
        </Button>
      </div>
      <Address />
      <DataTable<Chore>
        columns={choreColumns}
        data={CHORES}
        total={60}
        page={page}
        pageSize={25}
        onPageChange={setPage}
        sorting={[]}
        onSortingChange={() => {}}
        isLoading={false}
        emptyTitle="No chores yet"
        getRowId={(row) => String(row.id)}
        layouts={[{ id: 'cards', label: 'Cards', icon: LayoutGridIcon, renderCard: (chore) => <p className="type-body">{chore.title}</p> }]}
        layout={layout}
        onLayoutChange={setLayout}
      />
    </div>
  )
}

function LayoutAndPageDemo() {
  // The address bar's own router, so a write starts from the address bar.
  const [router] = useState(() => createBrowserRouter([{ path: '*', element: <LayoutAndPageTable /> }]))
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/EditingAndTables',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const LeaveMidSave: StoryObj = { render: () => <LeaveMidSaveDemo /> }

export const RefetchError: StoryObj = { render: () => <RefetchErrorDemo /> }

export const TableRefetchError: StoryObj = { render: () => <TableRefetchErrorDemo /> }

export const PanelLinks: StoryObj = { render: () => <PanelLinksDemo /> }

export const DoubleRemove: StoryObj = { render: () => <DoubleRemoveDemo /> }

export const ShiftClickSort: StoryObj = { render: () => <ShiftClickSortDemo /> }

export const GroupsKeepTheirPlace: StoryObj = { render: () => <GroupsKeepTheirPlaceDemo /> }

export const LayoutAndPage: StoryObj = { render: () => <LayoutAndPageDemo /> }
