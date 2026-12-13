import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useHref, useLocation, useSearchParams } from 'react-router'
import type { SortingState } from '@/components/app/data-table'
import type { QuerySpec } from '@/api/contracts'
import type { FilterBarSearch } from '@/components/app/filter-bar'
import type { ActiveFilter } from '@/components/app/secondary-filters'
import { queueFilterChanges } from '@/lib/filter-batch'
import { useDebouncedValue } from './use-debounced-value'
import {
  activeViewOf,
  applyUrlChanges,
  chipsClear,
  chipsOf,
  filterChanges,
  filteredOf,
  pageFromUrl,
  paramsToUpdate,
  queryKey,
  querySpecOf,
  readFilterState,
  ruleFilterNames,
  serializeSort,
  sortingOf,
  sortParam,
  typedNext,
  typedStill,
  viewToUrlChanges,
  type FilterChipDef,
  type FilterChoices,
  type TableView,
  type TypedSearch,
  type UrlChanges,
} from './table-url-changes'
import { browserStore } from './use-table-layout'
import { rememberListAddress } from './use-list-return-path'

export type TableUrlStateOptions = {
  /**
   * Where the table's grouping (DataTable's `grouping`) is remembered on
   * this device, one key per table (`"my-app:tasks:group"`), the way
   * useTableLayout remembers a layout. Without one it lives only in the URL.
   */
  groupStorageKey?: string
  /**
   * The rows-per-page choices, for DataTable's `pageSizes`: `[25, 50, 100]`
   * unless set. A size from the URL or storage that isn't one of them is
   * ignored.
   */
  pageSizes?: readonly number[]
  /** The rows per page until one is picked: 50 unless set (one of `pageSizes`). */
  defaultPageSize?: number
  /**
   * Where the rows per page are remembered on this device, one key per table
   * (`"my-app:tasks:page-size"`). Without one the pick lives only in the URL.
   */
  pageSizeStorageKey?: string
}

/** The list's search box, bound to one of its filters (useTableUrlState's `search`). */
export type TableUrlSearch<F extends string> = {
  /** The filter the box writes ("search"). */
  filter: F
  /** What can be searched ("Search names and notes"). */
  placeholder?: string
  /** The box's accessible name: "Search" unless set. */
  label?: string
}

/** How long the search term waits after the last key before the query sees it. */
export const SEARCH_DEBOUNCE_MS = 300

// A filter's value as `choices` types it: one of its choices ('' for
// none), or any string for a filter with none listed.
type ChosenFilters<F extends string, C> = {
  [K in F]: K extends keyof C ? (C[K] extends readonly (infer T)[] ? T | '' : string) : string
}
type ChosenMultiFilters<M extends string, C> = {
  [K in M]: K extends keyof C ? (C[K] extends readonly (infer T)[] ? T[] : string[]) : string[]
}

/** What useTableUrlState's `query` option turns into the API's filters. */
export type TableUrlQueryState<F extends string, M extends string, C> = {
  filters: ChosenFilters<F, C>
  multiFilters: ChosenMultiFilters<M, C>
  /** The search filter's value once typing has paused ('' without the `search` option). */
  searchTerm: string
  /** Whether the deleted records are what the list shows (`deletedFilter`). */
  deletedShown: boolean
  activeView: string | null
}

/** useTableUrlState's options, with the view the list opens on. */
export type TableUrlStateViewOptions<
  V extends string,
  F extends string = string,
  M extends string = string,
  C extends FilterChoices<F, M> = FilterChoices<F, M>,
> = TableUrlStateOptions & {
  /**
   * The values each filter may hold, by its name
   * (`{ status: STATUSES, rooms: ROOMS }`). A value the URL holds that
   * isn't one of them (an old link, a hand edit) is dropped, as an unknown
   * page size is, and `filters` and `multiFilters` come back typed by
   * them. A filter left out takes any value.
   */
  choices?: C
  /**
   * The list's search box: the filter it writes, and its words. The hook
   * returns `search`, ready for FilterBar's `search`, and `searchTerm`, the
   * filter's value once typing has paused (SEARCH_DEBOUNCE_MS), for the query.
   */
  search?: TableUrlSearch<NoInfer<F>>
  /**
   * The view the list opens on: at the list's plain address its
   * filters fill the bar and its pill is pressed. Write that view's whole
   * meaning in its filters (`{ status: ['active', 'paused'] }`, not `{}`
   * with the server's default doing the rest), so the bar shows it.
   */
  defaultView?: V
  /**
   * The filter that shows the list's soft-deleted records ('true' while
   * on), for an entity that has them. The hook then returns `deleted`
   * (whether they show, and the switch, for ListHeader's and DataTable's
   * `deleted`), and `filtered` and `clearFilters` leave it as it is.
   */
  deletedFilter?: string
  /**
   * The sort while the reader has picked none (`[{ id: 'name', desc: false }]`):
   * `sorting` is the URL's, then the default view's `sort` at the list's
   * plain address, then this. Picking it again writes no `?sort=`, and
   * `table` turns DataTable's sort removal off, so a header's third click
   * comes back to ascending rather than to no order.
   */
  defaultSort?: SortingState
  /**
   * The API's filters from the URL's, for the `query` the hook returns:
   * `({ filters, multiFilters, searchTerm }) => ({ search: searchTerm || undefined, status: filters.status || undefined })`.
   * Called on every render; the returned `query` keeps its identity while
   * its value is the same, so it needs no dependency array and no joined
   * key to keep an array stable.
   */
  query?: (state: TableUrlQueryState<F, M, C>) => Record<string, unknown>
  /**
   * Each filter's chip on FilterBar's chip line, by filter name
   * (`{ status: { label: 'Status', of: STATUS_OPTIONS }, room: { label: 'Room', of: roomName, secondary: true } }`).
   * The hook returns them in `filterBar`, with the clears. A filter left
   * out has no chip: the search and the deleted switch never do. Not
   * needed when the bar's filters are FilterSelect, FilterDate and
   * FilterMultiChoice: they report their own chips to FilterBar.
   */
  chips?: Partial<Record<F | M, FilterChipDef>>
}

const DEFAULT_PAGE_SIZES = [25, 50, 100] as const

// A table's page, sort and filters, kept in the URL query string
// (`?page=2&sort=name:asc&search=mouse&tags=fragile&tags=bulky`) instead of
// component state, so they survive going to the edit form and back, a
// refresh, or a shared link. Every update replaces the history entry rather
// than pushing one — typing in a search box shouldn't fill the back button.
//
// Single-value filters are strings ('' when unset). Multi-value filters
// (multi-choice fields) are string arrays, repeated in the URL the same way
// the API takes them. Changing the sort or any filter returns to page 1.
//
// `views` are the table's saved views, by id. `activeView` is the id of the
// one the current filters are, or null (activeViewOf() says when a view
// counts as active); pass that view's `columns` to DataTable. A view is
// pressed with applyView().
//
// Views fill the filters. A view's `filters` and `multiFilters` are
// what the bar's controls show while it's on, so the bar says why rows are
// hidden; write each view's whole meaning there. `defaultView` names the
// view the list opens on: at the list's plain address (no filter in the
// URL) `filters` and `multiFilters` are that view's and it's the active
// one, and pressing it goes back to the plain address. Changing a filter
// by hand keeps every other filter the bar shows (the default view's
// too), clears any view's `rule` (what no control shows), and the pills
// follow: the view the result equals, usually none. Clearing every
// filter by hand on a list with a default view writes `?view=none`, so
// the list stays unfiltered.
//
// `pageSize` is the rows per page, for the query and DataTable: `?size=` in
// the URL, then the one remembered under `pageSizeStorageKey`, then
// `defaultPageSize`; `setPageSize` (DataTable's `onPageSizeChange`) picks
// one and returns to page 1. `pageSizes` is the menu's choices.
//
// `grouping` is DataTable's: a grouping's id, or '' for None. It's
// `?group=` in the URL, then the one remembered under `groupStorageKey`,
// then None. Like the sort it doesn't change which rows are shown, so it
// keeps the page and doesn't count toward the active view; a view that
// names a `group` sets it when pressed.
//
// Every setter is one update(), and must stay one: see setFilters.
export function useTableUrlState<
  F extends string,
  M extends string = never,
  V extends string = never,
  const C extends FilterChoices<F, M> = Record<never, never>,
>(
  filterNames: readonly F[],
  multiFilterNames: readonly M[] = [],
  views: Readonly<Record<V, TableView<NoInfer<F>, NoInfer<M>>>> = {} as Record<V, TableView<F, M>>,
  {
    groupStorageKey,
    pageSizes = DEFAULT_PAGE_SIZES,
    defaultPageSize = 50,
    pageSizeStorageKey,
    defaultView,
    deletedFilter,
    choices,
    search: searchOption,
    defaultSort,
    query: queryOption,
    chips: chipDefs,
  }: TableUrlStateViewOptions<NoInfer<V>, NoInfer<F>, NoInfer<M>, C> = {},
) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  // This router's address, as the address bar spells it (basename included).
  const renderedPath = useHref({ pathname: location.pathname })
  // The list's address as it's left, for its records' back arrows
  // (useListReturnPath).
  useEffect(() => rememberListAddress(location.pathname, location.search), [location.pathname, location.search])
  const rememberedPageSize = useRemembered(pageSizeStorageKey)
  const pageSize = resolvePageSize(pageSizes, params.get('size'), rememberedPageSize, defaultPageSize)

  const rememberedGrouping = useRemembered(groupStorageKey)
  const grouping = params.get('group') ?? rememberedGrouping ?? ''
  const rememberGrouping = (next: string) => {
    if (groupStorageKey !== undefined) browserStore.set(groupStorageKey, next)
  }

  const page = pageFromUrl(params.get('page'))

  const fallback = defaultView === undefined ? undefined : views[defaultView]
  const state = readFilterState(params, filterNames, multiFilterNames, fallback, choices)
  const filters = state.filters as ChosenFilters<F, C>
  const multiFilters = state.multiFilters as ChosenMultiFilters<M, C>
  const searchValue = searchOption ? state.filters[searchOption.filter] : ''
  const searchTerm = useDebouncedValue(searchValue, SEARCH_DEBOUNCE_MS)
  const [typed, setTyped] = useTyped(searchValue)

  // The URL's sort, else the default view's at the list's plain address
  // (pressing the default view writes no `?sort=`, as it writes no
  // filters, and its sort still holds), else `defaultSort`.
  const urlSort = params.get('sort')
  const viewSort = state.atDefault ? fallback?.sort : undefined
  const sorting: SortingState = [...sortingOf(urlSort, viewSort, defaultSort)]
  // Leaving the plain address (a filter changed by hand) keeps the sort it showed.
  const keptSort: UrlChanges = urlSort === null && state.atDefault && fallback?.sort ? { sort: serializeSort(fallback.sort) } : {}

  const activeView = activeViewOf(views, state.filters, state.multiFilters)
  const ruleNames = ruleFilterNames<F, M>(views)
  // The reader changing filters by hand: see filterChanges.
  // Inside a clear-all (FilterBar's Clear All, each filter clearing
  // itself), the changes queue and are written once (lib/filter-batch.ts).
  const batchKey = useRef({}).current
  const writeFilters = (changes: Readonly<Record<string, string | string[] | undefined>>) =>
    update({ ...keptSort, ...filterChanges(state, changes, ruleNames, fallback !== undefined) })
  const changeFilters = (changes: Readonly<Record<string, string | string[] | undefined>>) => {
    if (!queueFilterChanges(batchKey, writeFilters, changes)) writeFilters(changes)
  }

  // From the address bar, not setParams' `previous`: react-router hands
  // that the params of the last render, so a second update before the
  // next render undid the first. See paramsToUpdate.
  // The entry's state goes with it: a record dialog's table keeps the
  // record over its list (RecordDialogRoute reads it from the state).
  function update(changes: UrlChanges) {
    const addressBar = typeof window === 'undefined' ? undefined : window.location
    setParams(applyUrlChanges(paramsToUpdate(params, renderedPath, addressBar), changes), { replace: true, state: location.state })
  }

  // `filtered` and `clearFilters`: every filter but the deleted switch.
  const deletedName = deletedFilter as F | undefined
  const shownFilters = filterNames.filter((name) => name !== deletedName)
  const filtered = filteredOf(state, shownFilters, multiFilterNames)
  const deletedShown = deletedName !== undefined && filters[deletedName] === 'true'
  const applyViewNow = (view: TableView<F, M>, id?: string) => {
    if (view.group !== undefined) rememberGrouping(view.group)
    const asDefault = fallback !== undefined && (id === defaultView || view === fallback)
    update(viewToUrlChanges(filterNames, multiFilterNames, view, asDefault))
  }
  const search: FilterBarSearch | undefined = searchOption && {
    value: typed,
    onChange: (value: string) => {
      setTyped(value)
      changeFilters({ [searchOption.filter]: value })
    },
    placeholder: searchOption.placeholder,
    label: searchOption.label,
  }

  const setPage = (next: number) => update({ page: next > 1 ? String(next) : null })
  // Unsorting where the default view's sort would come back writes `sort=none`.
  const setSorting = (next: SortingState) => update({ sort: sortParam(next, viewSort, defaultSort), page: null })
  const setPageSize = (next: number) => {
    if (pageSizeStorageKey !== undefined) browserStore.set(pageSizeStorageKey, String(next))
    update({ size: next === defaultPageSize ? null : String(next), page: null })
  }
  const setGrouping = (next: string) => {
    rememberGrouping(next)
    update({ group: next || null })
  }
  const hasViews = Object.keys(views).length > 0
  const clearFilters = () =>
    changeFilters(
      Object.fromEntries([
        ...shownFilters.map((name) => [name, ''] as const),
        ...multiFilterNames.map((name) => [name, []] as const),
      ]),
    )

  const query = useKept(
    querySpecOf(
      page,
      pageSize,
      sorting,
      queryOption?.({ filters, multiFilters, searchTerm, deletedShown, activeView }),
    ) as QuerySpec,
    queryKey,
  )

  const chips = chipDefs ? chipsOf(chipDefs, state.filters, state.multiFilters) : []
  const asActive = (chip: (typeof chips)[number]): ActiveFilter => ({ id: chip.id, label: chip.label, onRemove: () => changeFilters(chip.change) })
  const hasSecondaryChips = chipDefs !== undefined && Object.values<FilterChipDef | undefined>(chipDefs).some((def) => def?.secondary)

  return {
    page,
    sorting,
    filters,
    multiFilters,
    /**
     * Whether any filter is on, the deleted switch aside: DataTable's
     * `empty.filtered`. False at the list's plain address, where the
     * default view's filters fill the bar but nothing has been filtered.
     */
    filtered,
    /** Takes every filter off in one update, the deleted switch aside: DataTable's `empty.onClearFilters`. */
    clearFilters,
    /**
     * DataTable's `empty` without its words: `filtered` and the clear, to
     * spread beside the noun (`empty={{ ...list.empty, noun: 'plants', newAction }}`).
     */
    empty: { filtered, onClearFilters: clearFilters },
    /**
     * The list's query for its gateway: the page, its size, the sort as
     * `{ field, dir }`, and the `query` option's filters (none without it).
     * The same object while its value is the same.
     */
    query,
    /**
     * FilterBar's `search`, its chips (`primaryActive`, `active`, from the
     * `chips` option) and its clears, to spread:
     * `<FilterBar {...list.filterBar} primary={...} secondary={...} />`.
     * `onClear` takes every secondary chip's filter off, `onClearAll`
     * every chip's, each in one update. Without the `chips` option the
     * chips and clears are left out, and the bar's filters report their own.
     */
    filterBar: {
      search,
      primaryActive: chipDefs ? chips.filter((chip) => !chip.secondary).map(asActive) : undefined,
      active: chipDefs ? chips.filter((chip) => chip.secondary).map(asActive) : undefined,
      onClear: chipDefs && hasSecondaryChips ? () => changeFilters(chipsClear(chipDefs, multiFilterNames, true)) : undefined,
      onClearAll: chipDefs ? () => changeFilters(chipsClear(chipDefs, multiFilterNames, false)) : undefined,
    },
    /**
     * With `deletedFilter`: whether the deleted records show, and the
     * switch (on: the deleted records alone; off: back to the list's plain
     * address), for ListHeader's and DataTable's `deleted`.
     */
    deleted:
      deletedName === undefined
        ? undefined
        : {
            shown: deletedShown,
            onShownChange: (shown: boolean) =>
              applyViewNow(shown ? { filters: { [deletedName]: 'true' } as Partial<Record<F, string>> } : {}),
          },
    /** FilterBar's `search`, bound to the `search` option's filter; undefined without the option. */
    search,
    /** The search filter's value once typing has paused, for the query: '' without the `search` option. */
    searchTerm,
    activeView,
    grouping,
    pageSize,
    pageSizes,
    setPageSize,
    setGrouping,
    setPage,
    setSorting,
    /**
     * DataTable's paging, sort, views and grouping props, each this hook's
     * value or setter, to spread: `<DataTable {...list.table} ... />`. The
     * views are left out when the list has none. A prop given after the
     * spread wins.
     */
    table: {
      page,
      pageSize,
      pageSizes,
      onPageChange: setPage,
      onPageSizeChange: setPageSize,
      sorting,
      onSortingChange: setSorting,
      enableSortingRemoval: defaultSort === undefined ? undefined : false,
      views: hasViews ? views : undefined,
      activeView,
      onViewChange: (view: TableView<F, M>, id: string) => applyViewNow(view, id),
      grouping,
      onGroupingChange: setGrouping,
    },
    setFilter: (name: F, value: string) => changeFilters({ [name]: value }),
    // Several filters in one call — for any user action that changes more
    // than one (both ends of a date range, "clear filters"). One call is
    // still the rule: two setters in the same tick both land in a browser
    // router (update() reads the address bar), but under a memory router
    // all but the last are lost. Single-value filters take a string ('' clears),
    // multi-value ones a list ([] clears).
    setFilters: (changes: Partial<Record<F, string>> & Partial<Record<M, string[]>>) => changeFilters(changes),
    setMultiFilter: (name: M, values: string[]) =>
      changeFilters({ [name]: values }),
    // Replaces the whole filter + sort state at once — a saved view. See
    // viewToUrlChanges() for why anything the view doesn't set is cleared.
    // The default view (by `id`, as DataTable's onViewChange passes it, or
    // the same object) goes back to the list's plain address. `{}` is
    // "no filters": the plain address too, so the default view on a list
    // that has one.
    applyView: applyViewNow,
  }
}

// `value`, or the one before it while `keyOf` says they're equal: a value
// rebuilt on every render that keeps its identity until it changes.
// Set during render, React's pattern for state derived from props.
function useKept<T>(value: T, keyOf: (value: T) => string): T {
  const key = keyOf(value)
  const [kept, setKept] = useState({ key, value })
  if (kept.key === key) return kept.value
  setKept({ key, value })
  return value
}

// The search box's value: what the reader typed until the URL has it.
// The router applies an address change in a transition, after the key's
// own render, so a box bound to the URL alone would be put back to the old
// value for a moment, its caret thrown to the end and a quick key lost.
// While the URL is still passing through the values typed on the way, the
// box shows the last one; any other change of the URL's (a view, a clear,
// Back) is what it shows.
function useTyped(fromUrl: string): [string, (value: string) => void] {
  const [typed, setTyped] = useState<TypedSearch | null>(null)
  const live = typedStill(typed, fromUrl)
  if (live !== typed) setTyped(live)
  const type = (value: string) => setTyped((before) => typedNext(before, fromUrl, value))
  return [live?.value ?? fromUrl, type]
}

// A value remembered on this device under `key`, or null (none, or no key).
function useRemembered(key: string | undefined) {
  const subscribe = useCallback(
    (listener: () => void) => (key === undefined ? () => {} : browserStore.subscribe(key, listener)),
    [key],
  )
  return useSyncExternalStore(
    subscribe,
    () => (key === undefined ? null : browserStore.get(key)),
    () => null,
  )
}

/** The rows per page: the URL's if it's one of the choices, then the remembered one, then the default. */
export function resolvePageSize(
  pageSizes: readonly number[],
  fromUrl: string | null,
  remembered: string | null,
  defaultPageSize: number,
): number {
  for (const candidate of [fromUrl, remembered]) {
    const size = candidate === null ? NaN : Number(candidate)
    if (pageSizes.includes(size)) return size
  }
  return defaultPageSize
}
