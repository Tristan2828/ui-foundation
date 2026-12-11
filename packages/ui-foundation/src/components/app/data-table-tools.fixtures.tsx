import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { DropletIcon, MoveRightIcon, PlusIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { createMemoryRouter, Link, RouterProvider, useLocation, useParams } from 'react-router'
import type { AppError } from '@/api/contracts'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Toaster } from '@/components/ui/sonner'
import { useListReturnPath } from '@/hooks/use-list-return-path'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { DataTable, type DataTableGrouping } from './data-table'
import type { DataTableRowAction } from './data-table-tools'
import { dateFilterKeeps, dateFilterText } from '@/lib/date-filter'
import { formatPlainDate } from '@/lib/plain-date'
import { FilterBar, FilterSelect } from './filter-bar'
import { FilterDate } from './filter-date'
import { ListHeader } from './list-header'
import { MultiChoice } from './multi-choice'
import { RelatedTable } from './related-table'

// DataTable's table tools from the list and record page standards, in a
// real browser (e2e/data-table-tools.spec.ts), with axe and the token
// check in both themes (e2e/fixtures-visual.spec.ts):
// - ListTools: saved views, FilterBar, the Columns menu remembered
//   under `fixtures:plants:columns`, row actions and the phone row
//   list. Every row opens /plants/:id.
// - Related: a record's related lists: 19 visits capped at 10 with
//   View all 19, and 3 with no link.
// - Framed: `look="framed"` under a ListHeader (e2e/data-table-framed.spec.ts).
// - ViewsFillFilters: Needs Water adds a rule no control shows (watered
//   before Nov 5); changing a filter by hand keeps the rest and the pills
//   follow (e2e/data-table-views.spec.ts).
// - HeaderAtTableEdge: the ListHeader passed as `pageHeader` shares the
//   table's width (e2e/list-header-width.spec.ts). HeaderCountFromTable
//   passes the header no count, so it shows the table's total (37);
//   HeaderCountLoading is that while loading (no count), HeaderNoCount
//   turns it off with `count={null}` (e2e/list-header-count.spec.ts).
// - BoundSearch: useTableUrlState's `search` and `choices`: the box bound
//   in one line, the query's term once typing pauses, and a status and a
//   room the list doesn't know dropped from the URL it opens on
//   (e2e/table-url-search.spec.ts).
// - OneHook: a list wired through useTableUrlState's returns: `table`
//   (paging, sort, views, grouping), `filterBar` (search, chips, clears),
//   `empty` and `query` (shown, with a count of its changes), sorted by
//   name until a header says otherwise, two plants a page.
//   OneHookFiltered opens on Status, Rooms and Light (Basil and Jade).
//   OneHookDefaultView opens on Growing with no plants, so its plain
//   address says "No plants yet" (e2e/table-url-wiring.spec.ts).
// - ListStates: a list's own states from `empty` and `deleted` (No plants
//   yet, nothing matching with Clear Filters, Show Deleted with Restore,
//   No deleted plants), and a plant's page whose back link returns to the
//   list as it was left (e2e/list-states.spec.ts).
// - DateViews: Today is fixed at Nov 13, 2026 (e2e/date-filter.spec.ts).
// - ViewCounts: Counts Loading / Counts Loaded switches the app's count
//   query, so the spec can check that no pill moves when it lands
//   (e2e/data-table-view-counts.spec.ts).
// - MoreViews: eight views, four of them pills (`viewsShown={4}`), the
//   rest in the More Views menu with their counts; Herbs is `inMenu`, and
//   Shade Flowers counts 0 (e2e/data-table-more-views.spec.ts).
// - ViewGroups: MoreViews' views plus two of a person's own, Sunny Herbs and
//   Big Pots, in More Views under a "Your Views" heading; Manage Views… at
//   the menu's foot, and Save View after the row while no view is on. It
//   opens on Medium light, which no view matches, so Save View shows
//   (e2e/data-table-view-groups.spec.ts).
// The rows are made up.

type State = 'loaded' | 'loading' | 'empty' | 'error'
const LOAD_ERROR: AppError = { kind: 'server', message: 'The server had a problem. Try again in a moment.' }
const noop = () => {}

function StateSwitch({ state, onChange }: { state: State; onChange: (state: State) => void }) {
  return (
    <div role="group" aria-label="State" className="flex gap-1.5">
      {(['loaded', 'loading', 'empty', 'error'] as const).map((each) => (
        <Button key={each} size="sm" variant={each === state ? 'default' : 'outline'} aria-pressed={each === state} onClick={() => onChange(each)}>
          {each}
        </Button>
      ))}
    </div>
  )
}

// --- a list: houseplants -----------------------------------------------------

const STATUSES = ['thriving', 'watch', 'resting', 'gone'] as const
type Status = (typeof STATUSES)[number]
const STATUS_LABELS: Record<Status, string> = { thriving: 'Thriving', watch: 'Watch', resting: 'Resting', gone: 'Gone' }
const STATUS_BADGE: Record<Status, 'tinted-success' | 'tinted-warning' | 'tinted-info' | 'outline'> = {
  thriving: 'tinted-success',
  watch: 'tinted-warning',
  resting: 'tinted-info',
  gone: 'outline',
}
const ROOMS = ['Kitchen', 'Hall', 'Bedroom', 'Office', 'Porch'] as const
const LIGHTS = ['Bright', 'Medium', 'Low'] as const
const KINDS = ['Foliage', 'Flowering', 'Succulent', 'Herb'] as const

type Plant = {
  id: number
  name: string
  status: Status
  rooms: string[]
  light: (typeof LIGHTS)[number]
  kind: (typeof KINDS)[number]
  watered: string
  notes: string
}

const PLANTS: Plant[] = [
  { id: 1, name: 'Fiddle leaf fig', status: 'thriving', rooms: ['Hall'], light: 'Bright', kind: 'Foliage', watered: 'Nov 9', notes: 'Turn a quarter each week so it grows straight; it leans toward the window otherwise.' },
  { id: 2, name: 'Basil', status: 'watch', rooms: ['Kitchen'], light: 'Bright', kind: 'Herb', watered: 'Nov 10', notes: 'Pinch the tops before it flowers.' },
  { id: 3, name: 'Snake plant', status: 'resting', rooms: ['Bedroom', 'Office'], light: 'Low', kind: 'Succulent', watered: 'Oct 28', notes: 'Hardly needs anything in winter.' },
  { id: 4, name: 'Peace lily', status: 'thriving', rooms: ['Office'], light: 'Medium', kind: 'Flowering', watered: 'Nov 8', notes: 'Droops when thirsty, which makes it easy.' },
  { id: 5, name: 'A pothos with a very long name from the market', status: 'thriving', rooms: ['Kitchen', 'Hall', 'Porch'], light: 'Medium', kind: 'Foliage', watered: 'Nov 7', notes: 'Cuttings in the jar on the sill; pot them up once the roots are a few centimetres long.' },
  { id: 6, name: 'Rosemary', status: 'gone', rooms: ['Porch'], light: 'Bright', kind: 'Herb', watered: 'Sep 30', notes: 'Lost to the frost.' },
  { id: 7, name: 'Jade', status: 'watch', rooms: ['Office'], light: 'Bright', kind: 'Succulent', watered: 'Nov 1', notes: 'Leaves wrinkling a little.' },
]

const FILTERS = ['search', 'status', 'light', 'kind'] as const
const MULTI = ['rooms'] as const
const VIEWS = {
  growing: { label: 'Growing', filters: { status: 'thriving' } },
  watch: { label: 'Needs a look', filters: { status: 'watch' }, columns: ['name', 'status', 'watered', 'notes'] },
  all: { label: 'All' },
}

const plantColumns: LegacyColumnDef<Plant, unknown>[] = [
  { accessorKey: 'name', header: 'Name', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <Badge variant={STATUS_BADGE[row.original.status]}>{STATUS_LABELS[row.original.status]}</Badge>,
  },
  { accessorKey: 'rooms', header: 'Rooms', enableSorting: false, cell: ({ row }) => row.original.rooms.join(', ') },
  { accessorKey: 'light', header: 'Light' },
  { accessorKey: 'kind', header: 'Kind' },
  { accessorKey: 'watered', header: 'Watered' },
  { accessorKey: 'notes', header: 'Notes', enableSorting: false, meta: { clip: true } },
]

const plantActions = (plant: Plant): DataTableRowAction[] => [
  { label: 'Water', icon: DropletIcon, onSelect: noop, disabled: plant.status === 'gone' },
  { label: 'Move', icon: MoveRightIcon, onSelect: noop },
  { label: 'Delete', icon: Trash2Icon, tone: 'destructive', onSelect: noop },
]

const STATUS_GROUPING: DataTableGrouping<Plant> = {
  id: 'status',
  label: 'Status',
  options: STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
  value: (plant) => plant.status,
}

function PlantsList({ single = false, framed = false, lead = false }: { single?: boolean; framed?: boolean; lead?: boolean }) {
  const [watered, setWatered] = useState<ReadonlySet<number>>(new Set())
  const [state, setState] = useState<State>('loaded')
  const { page, setPage, sorting, setSorting, filters, multiFilters, setFilter, setFilters, setMultiFilter, activeView, applyView } =
    useTableUrlState(FILTERS, MULTI, VIEWS)
  const rows = PLANTS.filter(
    (plant) =>
      (!filters.search || plant.name.toLowerCase().includes(filters.search.toLowerCase())) &&
      (!filters.status || plant.status === filters.status) &&
      (!filters.light || plant.light === filters.light) &&
      (!filters.kind || plant.kind === filters.kind) &&
      multiFilters.rooms.every((room) => plant.rooms.includes(room)),
  )
  const shown = state === 'loaded' ? rows : []
  const filtered = Boolean(filters.search || filters.status || filters.light || filters.kind || multiFilters.rooms.length)
  return (
    <div className="flex flex-col gap-4 p-4">
      <StateSwitch state={state} onChange={setState} />
      {framed ? (
        <ListHeader
          title="Houseplants"
          count={PLANTS.length}
          siblings={[
            { label: 'Houseplants', to: '/', count: PLANTS.length },
            { label: 'Cuttings', to: '/cuttings', count: 6 },
            { label: 'Seeds', to: '/seeds', count: 3 },
          ]}
          deleted={{ shown: false, onShownChange: noop, noun: 'plants' }}
          newAction={{ label: 'New plant', onClick: noop }}
        />
      ) : (
        <h1 className="type-page-title">Houseplants</h1>
      )}
      <DataTable
        look={framed ? 'framed' : 'plain'}
        groupings={framed ? [STATUS_GROUPING] : undefined}
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={VIEWS}
        activeView={activeView}
        onViewChange={applyView}
        columnsMenu={{ storageKey: 'fixtures:plants:columns' }}
        rowActions={single ? (plant) => [{ label: `Water ${plant.name}`, icon: DropletIcon, onSelect: noop }] : plantActions}
        phoneRow={{
          title: (plant) => plant.name,
          status: (plant) => <Badge variant={STATUS_BADGE[plant.status]}>{STATUS_LABELS[plant.status]}</Badge>,
          facts: (plant) => [`${plant.light} light`, `Watered ${plant.watered}`],
          lead: lead
            ? (plant) => (
                <Checkbox
                  checked={watered.has(plant.id)}
                  onCheckedChange={(on) => setWatered((was) => (on ? new Set(was).add(plant.id) : new Set([...was].filter((id) => id !== plant.id))))}
                  aria-label={`Watered ${plant.name}`}
                  className="size-5 rounded-full"
                />
              )
            : undefined,
        }}
        toolbar={
          <FilterBar
            search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }}
            primary={
              <>
                <FilterSelect
                  label="Status"
                  options={STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] }))}
                  value={filters.status}
                  onValueChange={(value) => setFilter('status', value)}
                />
                <MultiChoice
                  label="Rooms"
                  options={ROOMS}
                  value={multiFilters.rooms}
                  onValueChange={(rooms) => setMultiFilter('rooms', rooms)}
                  placeholder="Any room"
                  aria-label="Filter by rooms"
                  className="w-52 max-md:w-full"
                />
              </>
            }
            primaryActive={[
              ...(filters.status
                ? [{ id: 'status', label: `Status: ${STATUS_LABELS[filters.status as Status]}`, onRemove: () => setFilter('status', '') }]
                : []),
              ...(multiFilters.rooms.length
                ? [{ id: 'rooms', label: `Rooms: ${multiFilters.rooms.join(', ')}`, onRemove: () => setMultiFilter('rooms', []) }]
                : []),
            ]}
            secondary={
              <>
                <FilterSelect
                  label="Light"
                  options={LIGHTS.map((light) => ({ value: light, label: light }))}
                  value={filters.light}
                  onValueChange={(value) => setFilter('light', value)}
                />
                <FilterSelect
                  label="Kind"
                  options={KINDS.map((kind) => ({ value: kind, label: kind }))}
                  value={filters.kind}
                  onValueChange={(value) => setFilter('kind', value)}
                />
              </>
            }
            active={[
              ...(filters.light ? [{ id: 'light', label: `Light: ${filters.light}`, onRemove: () => setFilter('light', '') }] : []),
              ...(filters.kind ? [{ id: 'kind', label: `Kind: ${filters.kind}`, onRemove: () => setFilter('kind', '') }] : []),
            ]}
            onClear={() => setFilters({ light: '', kind: '' })}
            onClearAll={() => setFilters({ status: '', light: '', kind: '', rooms: [] })}
          />
        }
        data={shown}
        total={shown.length}
        page={page}
        pageSize={50}
        onPageChange={setPage}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={state === 'loading'}
        error={state === 'error' ? LOAD_ERROR : null}
        onRetry={noop}
        getRowId={(plant) => String(plant.id)}
        emptyTitle={filtered ? 'No plants match your filters' : 'No plants yet'}
        emptyDescription={filtered ? 'Try different filters.' : 'Add the first one to get started.'}
      />
    </div>
  )
}

// --- views that fill the filters ----------------------------------

const LIVING = ['thriving', 'watch', 'resting'] as const
const FILL_FILTERS = ['search', 'dry'] as const
const FILL_MULTI = ['status'] as const
const FILL_VIEWS = {
  current: { label: 'Current', multiFilters: { status: [...LIVING] } },
  dry: { label: 'Needs Water', rule: { dry: 'true' }, multiFilters: { status: [...LIVING] } },
  all: { label: 'All', multiFilters: { status: [...STATUSES] } },
}
// The rule no control shows: watered before Nov 5 (the rows' dates are all 2026).
const isDry = (plant: Plant) => new Date(`${plant.watered} 2026`) < new Date('Nov 5 2026')

function ViewsFillFiltersList() {
  const { filters, multiFilters, setFilter, setMultiFilter, setFilters, activeView, applyView, sorting, setSorting } =
    useTableUrlState(FILL_FILTERS, FILL_MULTI, FILL_VIEWS, { defaultView: 'current' })
  const location = useLocation()
  const rows = PLANTS.filter(
    (plant) =>
      (!filters.search || plant.name.toLowerCase().includes(filters.search.toLowerCase())) &&
      (multiFilters.status.length === 0 || multiFilters.status.includes(plant.status)) &&
      (filters.dry !== 'true' || isDry(plant)),
  )
  const statusLabel = (status: string) => STATUS_LABELS[status as Status]
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <DataTable
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={FILL_VIEWS}
        activeView={activeView}
        onViewChange={applyView}
        toolbar={
          <FilterBar
            search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }}
            primary={
              <MultiChoice
                label="Status"
                options={STATUSES}
                value={multiFilters.status}
                onValueChange={(statuses) => setMultiFilter('status', statuses)}
                getLabel={statusLabel}
                placeholder="Any status"
                aria-label="Filter by status"
                className="w-60 max-md:w-full"
              />
            }
            primaryActive={
              multiFilters.status.length
                ? [{ id: 'status', label: `Status: ${multiFilters.status.map(statusLabel).join(', ')}`, onRemove: () => setMultiFilter('status', []) }]
                : []
            }
            onClearAll={() => setFilters({ search: '', status: [] })}
          />
        }
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={false}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants match your filters"
        emptyDescription="Try different filters."
      />
      <p className="type-caption text-muted-foreground" data-testid="address">
        Address: {location.search || '(plain)'}
      </p>
      <p className="type-caption text-muted-foreground" data-testid="status-filter">
        Status filter: {multiFilters.status.join(', ') || 'none'}
      </p>
    </div>
  )
}

// --- views that carry a count ----------------------------------------

const COUNT_FILTERS = ['search', 'status'] as const
const COUNT_VIEWS = {
  current: { label: 'Current' },
  look: { label: 'Needs a Look', filters: { status: 'watch' } },
  resting: { label: 'Resting', filters: { status: 'resting' } },
  all: { label: 'All', filters: { status: '' } },
}

function ViewCountsList() {
  const { filters, setFilter, activeView, applyView, sorting, setSorting } = useTableUrlState(COUNT_FILTERS, [], COUNT_VIEWS)
  // The app's own count query, loading until the switch says it's back.
  const [loaded, setLoaded] = useState(false)
  const countOf = (status: Status) => (loaded ? PLANTS.filter((plant) => plant.status === status).length : undefined)
  const views = {
    ...COUNT_VIEWS,
    look: { ...COUNT_VIEWS.look, count: countOf('watch') },
    resting: { ...COUNT_VIEWS.resting, count: loaded ? 0 : null },
  }
  const rows = PLANTS.filter((plant) => !filters.status || plant.status === filters.status)
  return (
    <div className="flex flex-col gap-4 p-4">
      <div role="group" aria-label="Count query" className="flex gap-1.5">
        <Button size="sm" variant={loaded ? 'outline' : 'default'} aria-pressed={!loaded} onClick={() => setLoaded(false)}>
          Counts Loading
        </Button>
        <Button size="sm" variant={loaded ? 'default' : 'outline'} aria-pressed={loaded} onClick={() => setLoaded(true)}>
          Counts Loaded
        </Button>
      </div>
      <h1 className="type-page-title">Houseplants</h1>
      <DataTable
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={views}
        activeView={activeView}
        onViewChange={applyView}
        toolbar={
          <FilterBar search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }} />
        }
        phoneRow={{ title: (plant) => plant.name, facts: (plant) => [STATUS_LABELS[plant.status], `Watered ${plant.watered}`] }}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={false}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants match your filters"
        emptyDescription="Try different filters."
      />
    </div>
  )
}

// --- a date filter a view fills -------------------------------------

// The harness's today, so the presets keep the same rows on any day.
const FIXTURE_TODAY = '2026-11-13'
type Chore = { id: number; what: string; due: string }
const CHORES: Chore[] = [
  { id: 1, what: 'Repot the fig', due: '2026-11-02' },
  { id: 2, what: 'Feed the lily', due: '2026-11-12' },
  { id: 3, what: 'Prune the basil', due: '2026-11-13' },
  { id: 4, what: 'Mist the fern', due: '2026-11-14' },
  { id: 5, what: 'Turn the jade', due: '2026-11-20' },
  { id: 6, what: 'Clean the leaves', due: '2026-12-01' },
]
const choreColumns: LegacyColumnDef<Chore, unknown>[] = [
  { accessorKey: 'what', header: 'Chore', cell: ({ row }) => <span className="font-medium">{row.original.what}</span> },
  { accessorKey: 'due', header: 'Due', cell: ({ row }) => formatPlainDate(row.original.due) },
]
const DATE_FILTERS = ['search', 'due'] as const
const DATE_VIEWS = {
  upcoming: { label: 'Upcoming', filters: { due: 'from-today' } },
  overdue: { label: 'Overdue', filters: { due: 'before-today' } },
  all: { label: 'All' },
}

function DateViewsList() {
  const { filters, setFilter, setFilters, activeView, applyView, sorting, setSorting } = useTableUrlState(DATE_FILTERS, [], DATE_VIEWS)
  const location = useLocation()
  const rows = CHORES.filter(
    (chore) =>
      (!filters.search || chore.what.toLowerCase().includes(filters.search.toLowerCase())) &&
      dateFilterKeeps(filters.due, chore.due, FIXTURE_TODAY),
  )
  const due = dateFilterText(filters.due)
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Chores</h1>
      <DataTable
        columns={choreColumns}
        opens={{ kind: 'page', to: (chore) => `/plants/${chore.id}` }}
        views={DATE_VIEWS}
        activeView={activeView}
        onViewChange={applyView}
        toolbar={
          <FilterBar
            search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search chores' }}
            secondary={<FilterDate label="Due" value={filters.due} onValueChange={(value) => setFilter('due', value)} />}
            active={due ? [{ id: 'due', label: `Due: ${due}`, onRemove: () => setFilter('due', '') }] : []}
            onClear={() => setFilters({ due: '' })}
          />
        }
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={false}
        getRowId={(chore) => String(chore.id)}
        emptyTitle="No chores match your filters"
        emptyDescription="Try different filters."
      />
      <p className="type-caption text-muted-foreground" data-testid="address">
        Address: {location.search || '(plain)'}
      </p>
    </div>
  )
}

// --- the header as wide as the table --------------------------

const NARROW_COLUMNS = plantColumns.filter((column) => ['name', 'status', 'light'].includes(String((column as { accessorKey?: string }).accessorKey)))

// `count`: the header's own (the plants' length), none given so the table
// hands it its `total` (37: more than this page's rows), or `null` for none.
function HeaderAtTableEdgeList({ wide, count = 'own', isLoading = false }: { wide: boolean; count?: 'own' | 'table' | 'none'; isLoading?: boolean }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <DataTable
        look="framed"
        pageHeader={
          <ListHeader
            title="Houseplants"
            {...(count === 'own' ? { count: PLANTS.length } : count === 'none' ? { count: null } : {})}
            deleted={{ shown: false, onShownChange: noop, noun: 'plants' }}
            newAction={{ label: 'New Plant', onClick: noop }}
          />
        }
        columns={wide ? plantColumns : NARROW_COLUMNS}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={VIEWS}
        activeView={null}
        onViewChange={noop}
        phoneRow={{ title: (plant) => plant.name, facts: (plant) => [`${plant.light} light`] }}
        toolbar={<FilterBar search={{ value: '', onChange: noop, placeholder: 'Search by name' }} />}
        data={PLANTS}
        total={count === 'own' ? PLANTS.length : 37}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={isLoading}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants yet"
      />
    </div>
  )
}

// --- a search box and choices bound by useTableUrlState ----------------------

// `search` binds the box to the `search` filter, `searchTerm` is what the
// query would get once typing pauses, and `choices` drops a status or a
// room the list doesn't know (it opens on `?status=bogus&rooms=Attic&rooms=Hall`).
function BoundSearchList() {
  const { filters, multiFilters, search, searchTerm } = useTableUrlState(FILTERS, MULTI, {}, {
    search: { filter: 'search', placeholder: 'Search by name', label: 'Search plants' },
    choices: { status: STATUSES, rooms: ROOMS },
  })
  const status: Status | '' = filters.status
  const rows = PLANTS.filter((plant) => plant.name.toLowerCase().includes(searchTerm.toLowerCase()))
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 type-body" data-testid="bound-state">
        <dt>Query</dt>
        <dd data-testid="query">{searchTerm || 'none'}</dd>
        <dt>Status</dt>
        <dd data-testid="status">{status || 'any'}</dd>
        <dt>Rooms</dt>
        <dd data-testid="rooms">{multiFilters.rooms.join(', ') || 'any'}</dd>
      </dl>
      <DataTable
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        toolbar={<FilterBar search={search} />}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No plants match"
      />
    </div>
  )
}

// --- a list wired through the hook's returns ---------------------------------

// Every paging, sort, view and grouping prop comes from one spread of
// useTableUrlState's `table`, the FilterBar's search, chips and clears from
// `filterBar`, the empty state's from `empty`, and the query from `query`
// (shown, with how many times it changed). `defaultSort` is name A to Z,
// and two plants a page (of 2, 5 and 10) so there's a second page. The
// rows are filtered, sorted and paged here, as a server would.
// `defaultView` opens on Growing at the plain address; `none` has no plants.
const ONE_HOOK_VIEWS = { growing: { label: 'Growing', filters: { status: 'thriving' } }, all: { label: 'All' } }
const ONE_HOOK_GROUPINGS: readonly DataTableGrouping<Plant>[] = [
  { id: 'kind', label: 'Kind', options: ['Foliage', 'Herb', 'Succulent', 'Flowering'].map((value) => ({ value, label: value })), value: (plant) => plant.kind },
]
const STATUS_OPTIONS = STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] }))
const LIGHT_OPTIONS = LIGHTS.map((light) => ({ value: light, label: light }))

function OneHookList({ defaultView, none = false }: { defaultView?: 'growing'; none?: boolean }) {
  const list = useTableUrlState(['search', 'status', 'light'], ['rooms'], ONE_HOOK_VIEWS, {
    defaultView,
    defaultSort: [{ id: 'name', desc: false }],
    pageSizes: [2, 5, 10],
    defaultPageSize: 2,
    search: { filter: 'search', placeholder: 'Search by name', label: 'Search plants' },
    choices: { status: STATUSES, rooms: ROOMS, light: LIGHTS },
    query: ({ filters, multiFilters, searchTerm }) => ({
      search: searchTerm || undefined,
      status: filters.status || undefined,
      rooms: multiFilters.rooms,
      light: filters.light || undefined,
    }),
    chips: {
      status: { label: 'Status', of: STATUS_OPTIONS },
      rooms: { label: 'Rooms' },
      light: { label: 'Light', secondary: true },
    },
  })
  const location = useLocation()
  // How many times the query changed identity, and a way to re-render
  // without changing anything.
  const [queryChanges, setQueryChanges] = useState({ query: list.query, count: 0 })
  if (queryChanges.query !== list.query) setQueryChanges({ query: list.query, count: queryChanges.count + 1 })
  const [renders, setRenders] = useState(0)
  const { filters, multiFilters } = list
  const [sort] = list.sorting
  const term = (list.query.filters?.search as string | undefined) ?? ''
  const matching = (none ? [] : PLANTS).filter(
    (plant) =>
      plant.name.toLowerCase().includes(term.toLowerCase()) &&
      (!filters.status || plant.status === filters.status) &&
      (!filters.light || plant.light === filters.light) &&
      (multiFilters.rooms.length === 0 || plant.rooms.some((room) => (multiFilters.rooms as string[]).includes(room))),
  )
  const sorted = sort
    ? [...matching].sort((a, b) => String(a[sort.id as keyof Plant]).localeCompare(String(b[sort.id as keyof Plant])) * (sort.desc ? -1 : 1))
    : matching
  const rows = sorted.slice((list.page - 1) * list.pageSize, list.page * list.pageSize)
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 type-body">
        <dt>Address</dt>
        <dd data-testid="address">{location.search || 'plain'}</dd>
        <dt>Query</dt>
        <dd data-testid="query">{JSON.stringify(list.query)}</dd>
        <dt>Query changes</dt>
        <dd data-testid="query-changes">{queryChanges.count}</dd>
      </dl>
      <div>
        <Button size="sm" variant="outline" onClick={() => setRenders(renders + 1)}>
          Render Again
        </Button>
      </div>
      <DataTable<Plant>
        {...list.table}
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        groupings={ONE_HOOK_GROUPINGS}
        data={rows}
        total={matching.length}
        isLoading={false}
        empty={{ ...list.empty, noun: 'plants', description: 'Add the plants in the house.', newAction: <Button size="sm">Add Plant</Button> }}
        toolbar={
          <FilterBar
            {...list.filterBar}
            primary={
              <>
                <FilterSelect label="Status" options={STATUS_OPTIONS} value={filters.status} onValueChange={(value) => list.setFilter('status', value)} />
                <MultiChoice
                  label="Rooms"
                  options={ROOMS}
                  value={multiFilters.rooms}
                  onValueChange={(rooms) => list.setMultiFilter('rooms', rooms)}
                  placeholder="Any room"
                  aria-label="Filter by rooms"
                  className="w-52 max-md:w-full"
                />
              </>
            }
            secondary={<FilterSelect label="Light" options={LIGHT_OPTIONS} value={filters.light} onValueChange={(value) => list.setFilter('light', value)} />}
          />
        }
      />
    </div>
  )
}

// --- a list's own states: empty, nothing matching, deleted, the way back -----

// Plants that can be soft-deleted (Rosemary and Jade start deleted). The
// empty states come from `empty` and `deleted`; Show Deleted is the
// header's, through useTableUrlState's `deletedFilter`; a plant's page
// returns to the list as it was left (useListReturnPath). `none` starts
// with no plants at all.
const LIST_STATE_FILTERS = ['search', 'status', 'deleted'] as const
const LIST_STATE_VIEWS = { growing: { label: 'Growing', filters: { status: 'thriving' } }, all: { label: 'All' } }

function ListStatesList({ none }: { none: boolean }) {
  const [deletedIds, setDeletedIds] = useState(() => new Set([6, 7]))
  const plants = none ? [] : PLANTS
  const { filters, setFilter, filtered, clearFilters, deleted, activeView, applyView } = useTableUrlState(
    LIST_STATE_FILTERS,
    [],
    LIST_STATE_VIEWS,
    { deletedFilter: 'deleted' },
  )
  const shown = deleted?.shown ?? false
  const rows = plants.filter(
    (plant) =>
      deletedIds.has(plant.id) === shown &&
      plant.name.toLowerCase().includes(filters.search.toLowerCase()) &&
      (!filters.status || plant.status === filters.status),
  )
  return (
    <div className="flex flex-col gap-4 p-4">
      <DataTable<Plant>
        look="framed"
        pageHeader={
          <ListHeader
            title="Houseplants"
            count={rows.length}
            deleted={deleted && { ...deleted, noun: 'plants' }}
            newAction={{ label: 'New Plant', onClick: noop }}
          />
        }
        columns={NARROW_COLUMNS}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={LIST_STATE_VIEWS}
        activeView={activeView}
        onViewChange={applyView}
        rowName={(plant) => plant.name}
        rowActions={(plant) => [{ label: 'Water', icon: DropletIcon, onSelect: noop, disabled: plant.status === 'gone' }]}
        toolbar={<FilterBar search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }} />}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        empty={{ noun: 'plants', filtered, onClearFilters: clearFilters, newAction: <Button>Add Plant</Button>, description: 'Add the plants in the house.' }}
        deleted={
          deleted && {
            ...deleted,
            onRestore: async (plant) => {
              await new Promise((resolve) => setTimeout(resolve, 100))
              setDeletedIds((current) => new Set([...current].filter((id) => id !== plant.id)))
            },
          }
        }
      />
    </div>
  )
}

function PlantPage() {
  const { id } = useParams()
  const back = useListReturnPath('/')
  return (
    <div className="flex flex-col gap-2 p-4">
      <Link to={back} className="type-body underline" data-testid="back">
        Back to Houseplants
      </Link>
      <p className="type-body">Plant {id}</p>
    </div>
  )
}

function ListStatesInRouter({ none = false, path = '/' }: { none?: boolean; path?: string }) {
  const [router] = useState(() =>
    createMemoryRouter(
      [
        { path: '/', element: <ListStatesList none={none} /> },
        { path: '/plants/:id', element: <PlantPage /> },
      ],
      { initialEntries: [path] },
    ),
  )
  return (
    <>
      <RouterProvider router={router} />
      <Toaster />
    </>
  )
}

function Opened() {
  const { id } = useParams()
  return <p className="p-4 type-body">Opened plant {id}</p>
}

// --- more views than the row holds -----------------------------------------

const MORE_FILTERS = ['search', 'status', 'light', 'kind'] as const
const MORE_VIEWS = {
  all: { label: 'All' },
  thriving: { label: 'Thriving', filters: { status: 'thriving' } },
  look: { label: 'Needs a Look', filters: { status: 'watch' } },
  resting: { label: 'Resting', filters: { status: 'resting' } },
  bright: { label: 'Bright Light', filters: { light: 'Bright' } },
  low: { label: 'Low Light', filters: { light: 'Low' } },
  shade: { label: 'Shade Flowers', filters: { kind: 'Flowering', light: 'Low' } },
  herbs: { label: 'Herbs', filters: { kind: 'Herb' }, inMenu: true },
}

type MoreFilters = Partial<Record<(typeof MORE_FILTERS)[number], string>>
const keeps = (plant: Plant, filters: MoreFilters) =>
  (!filters.status || plant.status === filters.status) &&
  (!filters.light || plant.light === filters.light) &&
  (!filters.kind || plant.kind === filters.kind)

function MoreViewsList() {
  const { filters, setFilter, activeView, applyView, sorting, setSorting } = useTableUrlState(MORE_FILTERS, [], MORE_VIEWS)
  // Every view but All carries its count, as the app's own query would.
  const views = Object.fromEntries(
    Object.entries(MORE_VIEWS).map(([id, view]) => [
      id,
      'filters' in view ? { ...view, count: PLANTS.filter((plant) => keeps(plant, view.filters)).length } : view,
    ]),
  )
  const rows = PLANTS.filter((plant) => keeps(plant, filters))
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <DataTable
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={views}
        viewsShown={4}
        activeView={activeView}
        onViewChange={applyView}
        toolbar={
          <FilterBar search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }} />
        }
        phoneRow={{ title: (plant) => plant.name, facts: (plant) => [STATUS_LABELS[plant.status], `${plant.light} light`] }}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={false}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants match your filters"
        emptyDescription="Try different filters."
      />
    </div>
  )
}

// --- a person's own views in a group, with a menu footer and an end node ----

const GROUP_VIEWS = {
  ...MORE_VIEWS,
  sunnyHerbs: { label: 'Sunny Herbs', filters: { kind: 'Herb', light: 'Bright' }, inMenu: true, group: 'Your Views' },
  bigPots: { label: 'Big Pots', filters: { kind: 'Foliage' }, inMenu: true, group: 'Your Views' },
}

function ViewGroupsList() {
  const { filters, setFilter, activeView, applyView, sorting, setSorting } = useTableUrlState(MORE_FILTERS, [], GROUP_VIEWS)
  const [did, setDid] = useState<string | null>(null)
  const views = Object.fromEntries(
    Object.entries(GROUP_VIEWS).map(([id, view]) => [
      id,
      'filters' in view ? { ...view, count: PLANTS.filter((plant) => keeps(plant, view.filters)).length } : view,
    ]),
  )
  const rows = PLANTS.filter((plant) => keeps(plant, filters))
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <p role="status" className="type-body text-muted-foreground">
        {did ?? 'Nothing picked'}
      </p>
      <DataTable
        columns={plantColumns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        views={views}
        viewsShown={4}
        activeView={activeView}
        onViewChange={applyView}
        viewsMenuFooter={[{ label: 'Manage Views…', onSelect: () => setDid('Managing views') }]}
        viewsEnd={
          activeView === null ? (
            <Button variant="outline" size="sm" className="border-dashed" onClick={() => setDid('Saving a view')}>
              <PlusIcon aria-hidden="true" />
              Save View
            </Button>
          ) : null
        }
        toolbar={
          <FilterBar search={{ value: filters.search, onChange: (value) => setFilter('search', value), placeholder: 'Search by name' }} />
        }
        phoneRow={{ title: (plant) => plant.name, facts: (plant) => [STATUS_LABELS[plant.status], `${plant.light} light`] }}
        data={rows}
        total={rows.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={sorting}
        onSortingChange={setSorting}
        isLoading={false}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants match your filters"
        emptyDescription="Try different filters."
      />
    </div>
  )
}

function InRouter({ element, path }: { element: React.ReactNode; path: string }) {
  const [router] = useState(() =>
    createMemoryRouter(
      [
        { path: '/', element },
        { path: '/plants/:id', element: <Opened /> },
        { path: '/visits', element: <p className="p-4 type-body">All visits</p> },
        { path: '/cuttings', element: <p className="p-4 type-body">All cuttings</p> },
        { path: '/seeds', element: <p className="p-4 type-body">All seeds</p> },
      ],
      { initialEntries: [path] },
    ),
  )
  return <RouterProvider router={router} />
}

// --- a record's related lists ------------------------------------------------

type Visit = { id: number; date: string; kind: string; what: string; done: boolean }
const VISIT_WHAT = ['Repotting check', 'Pest look-over', 'Pruning', 'Feeding', 'Cuttings taken', 'Leaf clean', 'Soil test']
const VISITS: Visit[] = Array.from({ length: 19 }, (_, index) => ({
  id: index + 1,
  date: new Date(Date.UTC(2026, 10, 10 - index * 4)).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }),
  kind: index % 3 === 0 ? 'Call' : 'Visit',
  what: VISIT_WHAT[index % VISIT_WHAT.length] as string,
  done: index > 0,
}))

const visitColumns: LegacyColumnDef<Visit, unknown>[] = [
  { accessorKey: 'date', header: 'Date' },
  { accessorKey: 'kind', header: 'Kind' },
  { accessorKey: 'what', header: 'What' },
  {
    accessorKey: 'done',
    header: 'Status',
    cell: ({ row }) => (row.original.done ? <Badge variant="tinted-success">Done</Badge> : <Badge variant="tinted-info">Booked</Badge>),
  },
]

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border border-border p-4">
      <h2 className="flex items-baseline gap-2 type-section-title">
        {title}
        <span className="type-caption text-muted-foreground tabular-nums">{count}</span>
      </h2>
      {children}
    </section>
  )
}

function RelatedLists() {
  return (
    <div className="flex max-w-3xl flex-col gap-4 p-4">
      <Section title="Care log" count={VISITS.length}>
        <RelatedTable
          columns={visitColumns}
          opens={{ kind: 'page', to: (visit) => `/plants/${visit.id}` }}
          data={VISITS.slice(0, 10)}
          total={VISITS.length}
          isLoading={false}
          getRowId={(visit) => String(visit.id)}
          emptyTitle="No visits yet"
          viewAll={{ to: '/visits?plant=1' }}
          phoneRow={{
            title: (visit) => visit.what,
            status: (visit) => (visit.done ? <Badge variant="tinted-success">Done</Badge> : <Badge variant="tinted-info">Booked</Badge>),
            facts: (visit) => [visit.date, visit.kind],
          }}
        />
      </Section>
      <Section title="Cuttings" count={3}>
        <RelatedTable
          columns={visitColumns}
          opens={{ kind: 'page', to: (visit) => `/plants/${visit.id}` }}
          data={VISITS.slice(0, 3)}
          total={3}
          isLoading={false}
          getRowId={(visit) => String(visit.id)}
          emptyTitle="No cuttings yet"
          viewAll={{ to: '/visits?plant=1&kind=cutting' }}
        />
      </Section>
    </div>
  )
}

const meta: Meta = {
  title: 'app/DataTable tools',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const ListTools: StoryObj = { render: () => <InRouter element={<PlantsList />} path="/" /> }

export const ListToolsFiltered: StoryObj = {
  render: () => <InRouter element={<PlantsList />} path="/?status=thriving&rooms=Hall&light=Medium" />,
}

export const PhoneRowLead: StoryObj = { render: () => <InRouter element={<PlantsList lead />} path="/" /> }

export const OneRowAction: StoryObj = { render: () => <InRouter element={<PlantsList single />} path="/" /> }

export const Related: StoryObj = { render: () => <InRouter element={<RelatedLists />} path="/" /> }

export const Framed: StoryObj = { render: () => <InRouter element={<PlantsList framed />} path="/" /> }

export const ViewsFillFilters: StoryObj = { render: () => <InRouter element={<ViewsFillFiltersList />} path="/" /> }

export const DateViews: StoryObj = { render: () => <InRouter element={<DateViewsList />} path="/" /> }

export const DateViewsOverdue: StoryObj = { render: () => <InRouter element={<DateViewsList />} path="/?due=before-today" /> }

export const HeaderAtTableEdge: StoryObj = { name: 'Header at the table edge', render: () => <InRouter element={<HeaderAtTableEdgeList wide={false} />} path="/" /> }

export const HeaderAtTableEdgeWide: StoryObj = { name: 'Header at the table edge, wide', render: () => <InRouter element={<HeaderAtTableEdgeList wide />} path="/" /> }

export const ListStates: StoryObj = { render: () => <ListStatesInRouter /> }

export const ListStatesNone: StoryObj = { render: () => <ListStatesInRouter none /> }

export const ListStatesDeleted: StoryObj = { render: () => <ListStatesInRouter path="/?deleted=true" /> }

export const HeaderCountFromTable: StoryObj = { render: () => <InRouter element={<HeaderAtTableEdgeList wide={false} count="table" />} path="/" /> }

export const HeaderCountLoading: StoryObj = { render: () => <InRouter element={<HeaderAtTableEdgeList wide={false} count="table" isLoading />} path="/" /> }

export const HeaderNoCount: StoryObj = { render: () => <InRouter element={<HeaderAtTableEdgeList wide={false} count="none" />} path="/" /> }

export const BoundSearch: StoryObj = {
  render: () => <InRouter element={<BoundSearchList />} path="/?status=bogus&rooms=Attic&rooms=Hall" />,
}

export const OneHook: StoryObj = { render: () => <InRouter element={<OneHookList />} path="/" /> }

export const OneHookFiltered: StoryObj = {
  render: () => <InRouter element={<OneHookList />} path="/?status=watch&rooms=Office&rooms=Kitchen&light=Bright" />,
}

export const OneHookDefaultView: StoryObj = { render: () => <InRouter element={<OneHookList defaultView="growing" none />} path="/" /> }

export const ViewCounts: StoryObj = { render: () => <InRouter element={<ViewCountsList />} path="/" /> }

export const MoreViews: StoryObj = { render: () => <InRouter element={<MoreViewsList />} path="/" /> }

export const ViewGroups: StoryObj = { render: () => <InRouter element={<ViewGroupsList />} path="/?light=Medium" /> }
