// The widgets table. A thin consumer of the foundation's DataTable
// composite: this file owns widget-specific state (the QuerySpec, the
// column defs) and none of the table's rendering logic.
import { ArchiveRestoreIcon, PlusIcon } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  type ActiveFilter,
  type QuerySpec,
  type TableView,
  DataTable,
  MultiChoice,
  MultiReference,
  notify,
  SecondaryFilters,
  useDebouncedValue,
  useTableUrlState,
} from '@tristan2828/ui-foundation'
import { Button } from '@tristan2828/ui-foundation/ui/button'
import { Input } from '@tristan2828/ui-foundation/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@tristan2828/ui-foundation/ui/select'
import {
  CHECKLIST_STATE_LABELS,
  CHECKLIST_STATES,
  WIDGET_STATUS_LABELS,
  WIDGET_STATUSES,
  WIDGET_TAG_LABELS,
  WIDGET_TAGS,
} from './widget-schema'
import { CategoryNamesContext } from './category-names-context'
import { buildWidgetsColumns } from './widgets-columns'
import { useWidgetCategoriesByIdsQuery, useWidgetCategoriesQuery, widgetCategoryNames } from './use-widget-categories'
import { useRestoreWidgetMutation, useWidgetsQuery } from './use-widgets'

// A visual-only caption above each toolbar filter, so the field stays
// identifiable once a value is picked and the control shows that value
// instead of its placeholder. The control's own aria-label remains its
// accessible name — this is decorative, hence aria-hidden, not a second
// label. Every entity's toolbar is copied from this file, so new filters
// should follow the same shape.
function FilterLabel({ children }: { children: React.ReactNode }) {
  return (
    <span aria-hidden="true" className="text-xs font-medium text-muted-foreground">
      {children}
    </span>
  )
}

const PAGE_SIZE = 10
const STATUS_FILTER_ALL = 'all'
// The "no filter" option's label. Needed twice — as the <SelectItem>'s
// text and in the <SelectValue> children function below — so it is defined
// once here rather than typed in both places.
//
// That children function is not optional. Base UI's <SelectValue> renders
// the raw *value*, not the chosen item's label, and its `placeholder` only
// applies when the value is null — which it never is here, because "no
// filter" is the STATUS_FILTER_ALL sentinel, a real value. Without it this
// trigger reads the literal "all" in its default, unfiltered state. Every
// entity's toolbar is copied from this file (docs/foundation/add-an-entity.md), so
// keep this shape when adding a filter: a label constant, the children
// function, and a test that asserts the *unset* display.
const STATUS_FILTER_ALL_LABEL = 'All Statuses'
// A yes/no filter is a three-way choice: either (no filter), yes or no.
// The URL holds 'true'/'false' ('' for either), the same strings the API
// takes; the labels say what each one means for this field.
const IN_STOCK_FILTER_ALL = 'all'
const IN_STOCK_FILTER_LABELS: Record<string, string> = {
  [IN_STOCK_FILTER_ALL]: 'Any Stock',
  true: 'In Stock',
  false: 'Out of Stock',
}
// A computed field filters like any single choice: the server evaluates it.
const PROGRESS_FILTER_ALL = 'all'
const PROGRESS_FILTER_ALL_LABEL = 'Any Progress'
// `deleted`: 'true' lists only the deleted widgets (the Deleted view), each
// with Restore; anything else, the live ones.
const FILTERS = ['search', 'status', 'inStock', 'checklistState', 'deleted'] as const
const MULTI_FILTERS = ['tags', 'extraCategoryIds'] as const
const SEARCH_DEBOUNCE_MS = 300
// Saved views: one press sets every filter and the sort at once, clearing
// the filters a view doesn't name (applyView). A view can also name the
// columns it shows; they last while it's active, i.e. until any filter
// changes, then the table goes back to every column (useTableUrlState's
// activeView). Restock is for working through what's out of stock: the
// In Stock switch stays, so a restocked widget is flipped from its row.
// Deleted is where a deleted widget waits until Restore brings it back
// (DeleteAction's confirm sends people here).
const VIEWS: Record<'all' | 'restock' | 'deleted', TableView<(typeof FILTERS)[number], (typeof MULTI_FILTERS)[number]>> = {
  all: {},
  restock: {
    filters: { inStock: 'false' },
    sort: [{ id: 'name', desc: false }],
    columns: ['name', 'category', 'assigneeEmail', 'price', 'inStock'],
  },
  deleted: { filters: { deleted: 'true' } },
}
const VIEW_LABELS: Record<keyof typeof VIEWS, string> = { all: 'All Widgets', restock: 'Restock', deleted: 'Deleted' }

export function WidgetsTableRoute() {
  // Page, sort and filters live in the URL (?page=2&sort=name:asc&...), so
  // they survive the round trip to the edit form — see the hook.
  const {
    page,
    setPage,
    sorting,
    setSorting,
    filters,
    setFilter,
    setFilters,
    multiFilters,
    setMultiFilter,
    activeView,
    applyView,
  } = useTableUrlState(FILTERS, MULTI_FILTERS, VIEWS)
  const search = filters.search
  const showDeleted = filters.deleted === 'true'
  const statusFilter = filters.status || STATUS_FILTER_ALL
  const progressFilter = (CHECKLIST_STATES as readonly string[]).includes(filters.checklistState)
    ? filters.checklistState
    : PROGRESS_FILTER_ALL
  // Anything but 'true'/'false' (a hand-edited URL) means no filter.
  const inStockFilter =
    filters.inStock === 'true' || filters.inStock === 'false' ? filters.inStock : IN_STOCK_FILTER_ALL
  // Joined so useMemo sees a stable value (getAll returns a new array every
  // render); anything that isn't a real tag (a hand-edited URL) is dropped
  // rather than sent to the API.
  const tagsParam = multiFilters.tags.filter((tag) => (WIDGET_TAGS as readonly string[]).includes(tag)).join(',')
  const tagsFilter = useMemo(
    () => (tagsParam ? tagsParam.split(',') : []) as (typeof WIDGET_TAGS)[number][],
    [tagsParam],
  )
  // Multi-reference filter: ids live in the URL as strings; anything that
  // isn't a positive integer (a hand-edited URL) is dropped.
  const extraCategoryParam = multiFilters.extraCategoryIds.filter((id) => /^[1-9]\d*$/.test(id)).join(',')
  const extraCategoryFilter = useMemo(
    () => (extraCategoryParam ? extraCategoryParam.split(',').map(Number) : []),
    [extraCategoryParam],
  )
  const [extraCategorySearch, setExtraCategorySearch] = useState('')
  const extraCategoryOptionsQuery = useWidgetCategoriesQuery(extraCategorySearch)
  const debouncedSearch = useDebouncedValue(search, SEARCH_DEBOUNCE_MS)

  const query: QuerySpec = useMemo(
    () => ({
      page,
      pageSize: PAGE_SIZE,
      sort: sorting[0] ? { field: sorting[0].id, dir: sorting[0].desc ? 'desc' : 'asc' } : undefined,
      filters: {
        search: debouncedSearch || undefined,
        status: statusFilter === STATUS_FILTER_ALL ? undefined : statusFilter,
        tags: tagsFilter,
        extraCategoryIds: extraCategoryFilter,
        inStock: inStockFilter === IN_STOCK_FILTER_ALL ? undefined : inStockFilter === 'true',
        checklistState: progressFilter === PROGRESS_FILTER_ALL ? undefined : progressFilter,
        deleted: showDeleted || undefined,
      },
    }),
    [page, sorting, debouncedSearch, statusFilter, tagsFilter, inStockFilter, extraCategoryFilter, progressFilter, showDeleted],
  )

  const widgetsQuery = useWidgetsQuery(query)
  // Every category id on this page (each row's category and extra ones)
  // plus the filter's picks, named in one lookup by id: a name never
  // depends on what a search happened to return.
  const items = widgetsQuery.data?.items
  const referencedCategoryIds = useMemo(
    () => [
      ...(items ?? []).flatMap((widget) => [widget.categoryId, ...widget.extraCategoryIds]),
      ...extraCategoryFilter,
    ],
    [items, extraCategoryFilter],
  )
  const referencedCategoriesQuery = useWidgetCategoriesByIdsQuery(referencedCategoryIds)
  const names = useMemo(
    () => widgetCategoryNames(extraCategoryOptionsQuery.data, referencedCategoriesQuery.data),
    [extraCategoryOptionsQuery.data, referencedCategoriesQuery.data],
  )

  // Built once: names reach the cells through CategoryNamesContext, so a
  // name arriving never rebuilds (and so remounts) the table's cells.
  const columns = useMemo(() => buildWidgetsColumns({ deleted: showDeleted }), [showDeleted])

  // Restore, a deleted row's one action: the row leaves the list, so the
  // toast says so and opens the widget it brought back.
  const restoreWidget = useRestoreWidgetMutation()
  const restore = (widget: { id: number; name: string }) =>
    restoreWidget.mutate(widget.id, {
      onSuccess: () => notify.done('Restored', widget.name, { open: `/widgets/${widget.id}` }),
      onError: (error) => notify.failed(`Couldn't restore ${widget.name}: ${error.message}`),
    })

  // The filters behind the toolbar's Filters button that are on, each a
  // chip beside it (SecondaryFilters): search, status and tags, used most,
  // stay in the toolbar itself.
  const activeSecondaryFilters: ActiveFilter[] = [
    ...(extraCategoryFilter.length > 0
      ? [
          {
            id: 'extraCategoryIds',
            label: `Extra Categories: ${extraCategoryFilter.map((id) => names.get(id) ?? '…').join(', ')}`,
            onRemove: () => setMultiFilter('extraCategoryIds', []),
          },
        ]
      : []),
    ...(progressFilter !== PROGRESS_FILTER_ALL
      ? [
          {
            id: 'checklistState',
            label: `Progress: ${CHECKLIST_STATE_LABELS[progressFilter as keyof typeof CHECKLIST_STATE_LABELS]}`,
            onRemove: () => setFilter('checklistState', ''),
          },
        ]
      : []),
    ...(inStockFilter !== IN_STOCK_FILTER_ALL
      ? [{ id: 'inStock', label: IN_STOCK_FILTER_LABELS[inStockFilter], onRemove: () => setFilter('inStock', '') }]
      : []),
  ]

  const hasActiveFilters =
    search !== '' ||
    statusFilter !== STATUS_FILTER_ALL ||
    tagsFilter.length > 0 ||
    extraCategoryFilter.length > 0 ||
    inStockFilter !== IN_STOCK_FILTER_ALL ||
    progressFilter !== PROGRESS_FILTER_ALL

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <h1 className="type-page-title text-foreground">Widgets</h1>
        <Button nativeButton={false} render={<Link to="/widgets/new" />}>
          <PlusIcon />
          New Widget
        </Button>
      </div>

      <CategoryNamesContext.Provider value={names}>
        <DataTable
          columns={columns}
          // A deleted widget has no view to open: only Restore.
          opens={showDeleted ? undefined : { kind: 'page', to: (widget) => `/widgets/${widget.id}` }}
          rowActions={
            showDeleted
              ? (widget) => [{ label: 'Restore', icon: ArchiveRestoreIcon, onSelect: () => restore(widget) }]
              : undefined
          }
          data={widgetsQuery.data?.items ?? []}
          total={widgetsQuery.data?.total ?? 0}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          sorting={sorting}
          onSortingChange={setSorting}
          isLoading={widgetsQuery.isLoading}
          error={widgetsQuery.error}
          onRetry={() => widgetsQuery.refetch()}
          emptyTitle={
            hasActiveFilters
              ? 'No widgets match your filters'
              : showDeleted
                ? 'No deleted widgets'
                : 'No widgets yet'
          }
          emptyDescription={
            hasActiveFilters
              ? 'Try different filters.'
              : showDeleted
                ? 'A deleted widget waits here until it’s restored.'
                : 'Create one to get started.'
          }
          emptyAction={
            !hasActiveFilters && !showDeleted && (
              <Button size="sm" nativeButton={false} render={<Link to="/widgets/new" />}>
                Create Widget
              </Button>
            )
          }
          toolbar={
            <>
            {/* aria-pressed marks the active view; none is pressed once a
                filter moves the table off every view. */}
            <div role="group" aria-label="Saved views" className="flex flex-wrap gap-2">
              {(Object.keys(VIEWS) as (keyof typeof VIEWS)[]).map((id) => (
                <Button
                  key={id}
                  size="sm"
                  variant={activeView === id ? 'secondary' : 'outline'}
                  aria-pressed={activeView === id}
                  onClick={() => applyView(VIEWS[id])}
                >
                  {VIEW_LABELS[id]}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="flex flex-col gap-1">
                <FilterLabel>Search</FilterLabel>
                <Input
                  value={search}
                  onChange={(event) => setFilter('search', event.target.value)}
                  placeholder="Search by name"
                  aria-label="Search widgets"
                  className="max-w-64"
                />
              </div>
              <div className="flex flex-col gap-1">
              <FilterLabel>Status</FilterLabel>
              <Select
                value={statusFilter}
                onValueChange={(value) =>
                  setFilter('status', value === STATUS_FILTER_ALL ? '' : (value as string))
                }
              >
                <SelectTrigger aria-label="Filter by status" className="w-36">
                  <SelectValue>
                    {(value) =>
                      value === STATUS_FILTER_ALL
                        ? STATUS_FILTER_ALL_LABEL
                        : WIDGET_STATUS_LABELS[value as (typeof WIDGET_STATUSES)[number]]
                    }
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={STATUS_FILTER_ALL}>{STATUS_FILTER_ALL_LABEL}</SelectItem>
                  {WIDGET_STATUSES.map((status) => (
                    <SelectItem key={status} value={status}>
                      {WIDGET_STATUS_LABELS[status]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              </div>
              <div className="flex flex-col gap-1">
                <FilterLabel>Tags</FilterLabel>
                <MultiChoice
                  options={WIDGET_TAGS}
                  getLabel={(tag) => WIDGET_TAG_LABELS[tag]}
                  value={tagsFilter}
                  onValueChange={(tags) => setMultiFilter('tags', tags)}
                  placeholder="Any tag"
                  aria-label="Filter by tags"
                  className="w-56"
                />
              </div>
              <SecondaryFilters
                active={activeSecondaryFilters}
                onClear={() => setFilters({ checklistState: '', inStock: '', extraCategoryIds: [] })}
              >
                <div className="flex flex-col gap-1">
                  <FilterLabel>Extra Categories</FilterLabel>
                  <MultiReference
                    options={(extraCategoryOptionsQuery.data ?? []).map((category) => ({
                      id: category.id,
                      label: category.name,
                    }))}
                    value={extraCategoryFilter}
                    onValueChange={(ids) => setMultiFilter('extraCategoryIds', ids.map(String))}
                    getLabel={(id) => names.get(id)}
                    onSearchChange={setExtraCategorySearch}
                    searching={extraCategoryOptionsQuery.isPlaceholderData}
                    placeholder="Any category"
                    emptyText="No categories found."
                    aria-label="Filter by extra categories"
                    className="w-56"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <FilterLabel>Progress</FilterLabel>
                  <Select
                    value={progressFilter}
                    onValueChange={(value) =>
                      setFilter('checklistState', value === PROGRESS_FILTER_ALL ? '' : (value as string))
                    }
                  >
                    <SelectTrigger aria-label="Filter by progress" className="w-36">
                      <SelectValue>
                        {(value) =>
                          value === PROGRESS_FILTER_ALL
                            ? PROGRESS_FILTER_ALL_LABEL
                            : CHECKLIST_STATE_LABELS[value as keyof typeof CHECKLIST_STATE_LABELS]
                        }
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={PROGRESS_FILTER_ALL}>{PROGRESS_FILTER_ALL_LABEL}</SelectItem>
                      {CHECKLIST_STATES.map((state) => (
                        <SelectItem key={state} value={state}>
                          {CHECKLIST_STATE_LABELS[state]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-1">
                  <FilterLabel>In Stock</FilterLabel>
                  <Select
                    value={inStockFilter}
                    onValueChange={(value) =>
                      setFilter('inStock', value === IN_STOCK_FILTER_ALL ? '' : (value as string))
                    }
                  >
                    <SelectTrigger aria-label="Filter by stock" className="w-36">
                      {/* Same reason as Status: without the children function the
                          trigger shows the raw value ('all', 'true'). */}
                      <SelectValue>{(value) => IN_STOCK_FILTER_LABELS[value as string] ?? value}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {[IN_STOCK_FILTER_ALL, 'true', 'false'].map((value) => (
                        <SelectItem key={value} value={value}>
                          {IN_STOCK_FILTER_LABELS[value]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </SecondaryFilters>
            </div>
            </>
          }
          visibleColumns={activeView ? VIEWS[activeView].columns : undefined}
          getRowId={(widget) => String(widget.id)}
          pinFirstColumn
          pinLastColumn
        />
      </CategoryNamesContext.Provider>
    </div>
  )
}
