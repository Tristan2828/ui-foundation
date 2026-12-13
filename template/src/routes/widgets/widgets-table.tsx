// The widgets table. A thin consumer of the foundation's DataTable
// composite: this file owns widget-specific state (the filters' meaning
// for the API, the column defs) and none of the table's rendering logic.
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  type TableView,
  DataTable,
  FilterBar,
  FilterMultiChoice,
  FilterSelect,
  ListHeader,
  MultiReference,
  useFilterChip,
  useTableUrlState,
} from '@tristan2828/ui-foundation'
import { Button } from '@tristan2828/ui-foundation/ui/button'
import {
  CHECKLIST_STATE_LABELS,
  CHECKLIST_STATES,
  WIDGET_TAG_LABELS,
  WIDGET_TAGS,
} from './widget-schema'
import { WIDGET_STATUS } from './widget-format'
import { CategoryNamesContext } from './category-names-context'
import { buildWidgetsColumns } from './widgets-columns'
import { useWidgetCategoriesByIdsQuery, useWidgetCategoriesQuery, widgetCategoryNames } from './use-widget-categories'
import { useRestoreWidgetMutation, useWidgetsQuery } from './use-widgets'

const PAGE_SIZE = 10
// The toolbar's filters (FilterBar): each names itself ("Any Status" while
// off, "Status: Active" with a value) and reports its own chip, so the
// list writes no chips, Clear or Clear All. A yes/no filter is a
// three-way choice: either (no filter), yes or no. The URL holds
// 'true'/'false' ('' for either), the same strings the API takes; the
// options say what each one means for this field.
const STOCK_OPTIONS = [
  { value: 'true', label: 'In Stock' },
  { value: 'false', label: 'Out of Stock' },
]
// A computed field filters like any single choice: the server evaluates it.
const PROGRESS_OPTIONS = CHECKLIST_STATES.map((state) => ({ value: state, label: CHECKLIST_STATE_LABELS[state] }))
// `deleted`: 'true' lists only the deleted widgets, each with Restore
// (useTableUrlState's `deletedFilter`: "Show Deleted" in the header's ⋯);
// anything else, the live ones.
const FILTERS = ['search', 'status', 'inStock', 'checklistState', 'deleted'] as const
const MULTI_FILTERS = ['tags', 'extraCategoryIds'] as const
// Multi-reference filter: ids live in the URL as strings; anything that
// isn't a positive integer (a hand-edited URL) is dropped.
const positiveIds = (ids: readonly string[]) => ids.filter((id) => /^[1-9]\d*$/.test(id)).map(Number)
// Saved views: one press sets every filter and the sort at once, clearing
// the filters a view doesn't name (applyView). A view can also name the
// columns it shows; they last while it's active, i.e. until any filter
// changes, then the table goes back to every column (useTableUrlState's
// activeView). Restock is for working through what's out of stock: the
// In Stock switch stays, so a restocked widget is flipped from its row.
const VIEWS: Record<'all' | 'restock', TableView<(typeof FILTERS)[number], (typeof MULTI_FILTERS)[number]>> = {
  all: {},
  restock: {
    filters: { inStock: 'false' },
    sort: [{ id: 'name', desc: false }],
    columns: ['name', 'category', 'assigneeEmail', 'price', 'inStock'],
  },
}
const VIEW_LABELS: Record<keyof typeof VIEWS, string> = { all: 'All Widgets', restock: 'Restock' }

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
    multiFilters,
    setMultiFilter,
    activeView,
    applyView,
    filtered,
    clearFilters,
    deleted,
    query,
    search,
  } = useTableUrlState(FILTERS, MULTI_FILTERS, VIEWS, {
    deletedFilter: 'deleted',
    pageSizes: [PAGE_SIZE],
    defaultPageSize: PAGE_SIZE,
    // A value a filter doesn't list (a hand-edited URL) is dropped, never
    // sent to the API.
    choices: { tags: WIDGET_TAGS, inStock: ['true', 'false'], checklistState: CHECKLIST_STATES },
    // The query's term is the search box's once typing pauses (`searchTerm`).
    search: { filter: 'search', placeholder: 'Search by name', label: 'Search widgets' },
    // The API's filters from the URL's. The returned `query` keeps its
    // identity while its value is the same, so no useMemo is needed.
    query: ({ filters, multiFilters, searchTerm, deletedShown }) => ({
      search: searchTerm || undefined,
      status: filters.status || undefined,
      tags: multiFilters.tags,
      extraCategoryIds: positiveIds(multiFilters.extraCategoryIds),
      inStock: filters.inStock === '' ? undefined : filters.inStock === 'true',
      checklistState: filters.checklistState || undefined,
      deleted: deletedShown || undefined,
    }),
  })
  // Whether the deleted widgets are what the list shows, and the switch
  // (ListHeader's Show Deleted, DataTable's Restore and empty state).
  const showDeleted = deleted?.shown ?? false
  // Multi-reference filter: the query's ids (the same array while they
  // don't change).
  const extraCategoryFilter = query.filters?.extraCategoryIds as number[]
  const [extraCategorySearch, setExtraCategorySearch] = useState('')
  const extraCategoryOptionsQuery = useWidgetCategoriesQuery(extraCategorySearch)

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

  // Restore, a deleted row's one action (DataTable's `deleted`): the
  // table says "Restored <name>", or why it was refused.
  const restoreWidget = useRestoreWidgetMutation()

  return (
    <div className="flex flex-col gap-6">
      <CategoryNamesContext.Provider value={names}>
        <DataTable
          // The list standard's look: the table, its toolbar and its rows in
          // one card (cell pattern 25, "The framed look").
          look="framed"
          // The list's header: its title, its count (the table's total),
          // New, and "Show Deleted" in ⋯ with a notice while it's on.
          pageHeader={
            <ListHeader
              title="Widgets"
              newAction={{ label: 'New Widget', to: '/widgets/new' }}
              deleted={deleted && { ...deleted, noun: 'widgets' }}
            />
          }
          columns={columns}
          // While the deleted widgets show, rows don't open (DataTable's
          // `deleted`): their one action is Restore.
          opens={{ kind: 'page', to: (widget) => `/widgets/${widget.id}` }}
          rowName={(widget) => widget.name}
          deleted={deleted && { ...deleted, onRestore: (widget) => restoreWidget.mutateAsync(widget.id) }}
          // The rows, the total, loading, the error and Try Again.
          query={widgetsQuery}
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          sorting={sorting}
          onSortingChange={setSorting}
          // "No widgets yet" with Add Widget, "No widgets match your
          // filters" with Clear Filters, or "No deleted widgets".
          empty={{
            noun: 'widgets',
            filtered,
            onClearFilters: clearFilters,
            newAction: (
              <Button size="sm" nativeButton={false} render={<Link to="/widgets/new" />}>
                Add Widget
              </Button>
            ),
          }}
          toolbar={
            <>
            {/* aria-pressed marks the active view; none is pressed once a
                filter moves the table off every view. The views step
                aside while the deleted widgets show. */}
            {!showDeleted && (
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
            )}
            {/* Search, Status and Tags, used most, in the bar; the rest
                behind its Filters button. */}
            <FilterBar
              search={search}
              primary={
                <>
                  <FilterSelect
                    label="Status"
                    options={WIDGET_STATUS.options}
                    value={filters.status}
                    onValueChange={(value) => setFilter('status', value)}
                  />
                  <FilterMultiChoice
                    label="Tags"
                    options={WIDGET_TAGS}
                    getLabel={(tag) => WIDGET_TAG_LABELS[tag]}
                    value={multiFilters.tags}
                    onValueChange={(tags) => setMultiFilter('tags', tags)}
                  />
                </>
              }
              secondary={
                <>
                  <ExtraCategoriesFilter
                    value={extraCategoryFilter}
                    onValueChange={(ids) => setMultiFilter('extraCategoryIds', ids.map(String))}
                    names={names}
                    options={extraCategoryOptionsQuery.data ?? []}
                    onSearchChange={setExtraCategorySearch}
                    searching={extraCategoryOptionsQuery.isPlaceholderData}
                  />
                  <FilterSelect
                    label="Progress"
                    options={PROGRESS_OPTIONS}
                    value={filters.checklistState}
                    onValueChange={(value) => setFilter('checklistState', value)}
                  />
                  <FilterSelect
                    label="Stock"
                    options={STOCK_OPTIONS}
                    value={filters.inStock}
                    onValueChange={(value) => setFilter('inStock', value)}
                  />
                </>
              }
            />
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

// The Extra Categories filter: a MultiReference, which FilterBar doesn't
// know, so it reports its own chip ("Extra Categories: Stationery") with
// useFilterChip. Its options are a search, its picks' names a lookup by id.
function ExtraCategoriesFilter({
  value,
  onValueChange,
  names,
  options,
  onSearchChange,
  searching,
}: {
  value: number[]
  onValueChange: (ids: number[]) => void
  names: ReadonlyMap<number, string>
  options: readonly { id: number; name: string }[]
  onSearchChange: (search: string) => void
  searching: boolean
}) {
  useFilterChip(
    value.length > 0 ? `Extra Categories: ${value.map((id) => names.get(id) ?? '…').join(', ')}` : null,
    () => onValueChange([]),
  )
  return (
    <MultiReference
      options={options.map((category) => ({ id: category.id, label: category.name }))}
      value={value}
      onValueChange={onValueChange}
      getLabel={(id) => names.get(id)}
      onSearchChange={onSearchChange}
      searching={searching}
      placeholder="Any Extra Category"
      emptyText="No categories found."
      aria-label="Extra Categories"
      className="w-56"
    />
  )
}
