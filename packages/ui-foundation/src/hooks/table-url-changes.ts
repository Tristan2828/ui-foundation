// The URL-building half of useTableUrlState (./use-table-url-state.ts),
// kept free of React and of component imports so tests/ can unit-test it.

// Structurally DataTable's SortingState. Not imported from there: that is a
// .tsx module, and tests/ is type-checked without JSX.
type Sort = readonly { id: string; desc: boolean }[]

export type UrlChanges = Record<string, string | string[] | null>

export type TableView<F extends string, M extends string> = {
  /** Its pill's word in DataTable's `views` ("Current"); the view's id unless set. */
  label?: string
  /** In DataTable's More Views menu, never a pill (DataTable `viewsShown`). */
  inMenu?: boolean
  filters?: Partial<Record<F, string>>
  multiFilters?: Partial<Record<M, string[]>>
  /**
   * The part of the view the filter bar has no control for: a
   * computed rule the server applies, such as `{ overdue: 'true' }`. It's
   * in the URL like a filter and counts toward the view being on, but the
   * reader can't see or change it, so it lasts only while the view does:
   * the first filter the reader changes clears it (filterChanges), and
   * the rows are then what the bar shows. Put everything a control can
   * show in `filters` and `multiFilters`, so the bar says why rows are
   * hidden.
   */
  rule?: Partial<Record<F, string>>
  sort?: Sort
  /**
   * The ids of the columns this view shows, for DataTable's
   * `visibleColumns`. Leave it out to show the table's default columns.
   * Applies only while the view is active (see activeViewOf).
   */
  columns?: readonly string[]
  /**
   * The grouping this view turns on, for DataTable's `grouping`: a
   * grouping's id, or '' for None. Pressing the view sets it; a view that
   * leaves it out keeps whatever grouping is on, since a grouping is how
   * the rows are read, not which rows they are.
   */
  group?: string
}

/**
 * The page in `?page=`: a whole number from 1, else 1. Anything else
 * (`Infinity`, `1e400`, `abc`) is page 1, never a request the API refuses.
 */
export function pageFromUrl(value: string | null): number {
  const page = Math.floor(Number(value))
  return Number.isSafeInteger(page) && page > 1 ? page : 1
}

export function serializeSort(next: Sort) {
  return next[0] ? `${next[0].id}:${next[0].desc ? 'desc' : 'asc'}` : null
}

/**
 * The sort a list shows: the URL's (`?sort=name:asc`), then the default
 * view's `sort` (`viewSort`, given only at the list's plain address), then
 * `defaultSort`. `?sort=none` (the reader unsorting where the view's sort
 * would come back) skips the view's.
 */
export function sortingOf(urlSort: string | null, viewSort: Sort | undefined, defaultSort: Sort | undefined): Sort {
  const [field, dir] = (urlSort ?? '').split(':')
  if (field && urlSort !== 'none') return [{ id: field, desc: dir === 'desc' }]
  if (urlSort === null && viewSort) return [...viewSort]
  return defaultSort ? [...defaultSort] : []
}

/**
 * The `sort` param for the sort the reader picked: none for the sort the
 * list shows with no param (`defaultSort`, while no view's sort is in
 * play), `none` for no sort where the view's would come back, else the
 * sort.
 */
export function sortParam(next: Sort, viewSort: Sort | undefined, defaultSort: Sort | undefined): string | null {
  if (next.length === 0) return viewSort ? 'none' : null
  if (!viewSort && defaultSort && serializeSort(next) === serializeSort(defaultSort)) return null
  return serializeSort(next)
}

// The next query string: each changed key is replaced outright. An array
// repeats the key, and null or '' removes it. Keys not in `changes` are
// kept, so unrelated params (and other tables' state) survive.
export function applyUrlChanges(previous: URLSearchParams, changes: UrlChanges) {
  const next = new URLSearchParams(previous)
  for (const [key, value] of Object.entries(changes)) {
    next.delete(key)
    if (Array.isArray(value)) for (const item of value) next.append(key, item)
    else if (value !== null && value !== '') next.set(key, value)
  }
  return next
}

// The query string an update builds on: the address bar's, not the one
// the hook last rendered with. Two updates before the next render (two
// setters in one handler, or another part of the page writing its own
// param in the same tick) would otherwise each start from the rendered
// params, and the last would undo the others. react-router writes the
// address bar as it navigates, synchronously for a route with nothing to
// load, so it's always the latest. Only when it's this router's address,
// though: under a memory router (a fixture, a test) the address bar is
// someone else's, its path isn't the rendered one, and the rendered params
// are what there is.
export function paramsToUpdate(
  rendered: URLSearchParams,
  renderedPath: string,
  addressBar: { pathname: string; search: string } | undefined,
) {
  return addressBar !== undefined && addressBar.pathname === renderedPath ? new URLSearchParams(addressBar.search) : rendered
}

// The search box's value while the URL catches up with it (useTableUrlState's
// useTyped): what was typed, and every value the URL passes through on
// the way (the one it had when typing began, then each key's).
export type TypedSearch = { value: string; passing: readonly string[] }

// The typed value while the URL is still on its way to it; null once the
// URL has it, or once the URL holds a value nobody typed (a view, a clear,
// Back), which the box then shows.
export function typedStill(typed: TypedSearch | null, fromUrl: string): TypedSearch | null {
  return typed !== null && typed.value !== fromUrl && typed.passing.includes(fromUrl) ? typed : null
}

// A key in the box: `value` typed over what's still on its way, if anything.
export function typedNext(before: TypedSearch | null, fromUrl: string, value: string): TypedSearch {
  return { value, passing: [...(typedStill(before, fromUrl)?.passing ?? [fromUrl]), value] }
}

// A view is "this combination and nothing else": every filter and the sort
// are set, and any the view doesn't name are cleared. Merging over the
// current state instead would let a leftover filter silently show something
// other than the view.
//
// The view the list opens on (`asDefault`, useTableUrlState's
// `defaultView`) is written as no filters at all, so the list's plain
// address is that view (readFilterState fills its filters back in).
export function viewToUrlChanges<F extends string, M extends string>(
  filterNames: readonly F[],
  multiFilterNames: readonly M[],
  view: TableView<F, M>,
  asDefault = false,
): UrlChanges {
  const own: Partial<Record<F, string>> = asDefault ? {} : viewFilters(view)
  return {
    // First, so a list's own filter of that name (one with no default view) wins.
    [NO_VIEW_PARAM]: null,
    ...Object.fromEntries(filterNames.map((name) => [name, own[name] ?? ''])),
    ...Object.fromEntries(multiFilterNames.map((name) => [name, asDefault ? [] : (view.multiFilters?.[name] ?? [])])),
    // The default view's sort is its plain address's: not written.
    sort: view.sort && !asDefault ? serializeSort(view.sort) : null,
    ...(view.group === undefined ? {} : { group: view.group || null }),
    page: null,
  }
}

// A view's single-value filters with its rule: everything it sets.
function viewFilters<F extends string, M extends string>(view: TableView<F, M>): Partial<Record<F, string>> {
  return { ...view.filters, ...view.rule }
}

/**
 * The query parameter that says "no view, no filters" on a list with a
 * `defaultView`: `?view=none`. Without it a list's plain address
 * is its default view, so clearing the last filter by hand writes it, or
 * the default view's filters would come straight back.
 */
export const NO_VIEW_PARAM = 'view'

/** Every filter that some view's `rule` sets: the ones no control shows. */
export function ruleFilterNames<F extends string, M extends string>(
  views: Readonly<Record<string, TableView<F, M>>>,
): F[] {
  const names = new Set<F>()
  for (const view of Object.values(views)) for (const name of Object.keys(view.rule ?? {})) names.add(name as F)
  return [...names]
}

export type FilterState<F extends string, M extends string> = {
  filters: Record<F, string>
  multiFilters: Record<M, string[]>
  /** The URL names no filter, so these are the default view's (useTableUrlState's `defaultView`). */
  atDefault: boolean
}

// The filters the bar shows and the query uses: the URL's, or, at a
// list's plain address (no filter and no `?view=none`), its default
// view's. So the default view's controls show what it means, the same as
// any other view's.
/**
 * The values a filter may hold, by filter name (useTableUrlState's
 * `choices`). A value the URL holds that isn't listed is dropped: read as
 * '' for a single-value filter, left out of a multi-value one's list.
 */
export type FilterChoices<F extends string, M extends string> = Partial<Record<F | M, readonly string[]>>

export function readFilterState<F extends string, M extends string>(
  params: URLSearchParams,
  filterNames: readonly F[],
  multiFilterNames: readonly M[],
  defaultView?: TableView<F, M>,
  choices: FilterChoices<F, M> = {},
): FilterState<F, M> {
  // What the URL holds, without the values a filter doesn't know.
  const known = (name: F | M, value: string) => {
    const allowed = choices[name]
    return allowed === undefined || allowed.includes(value)
  }
  const single = (name: F) => {
    const value = params.get(name) ?? ''
    return value && known(name, value) ? value : ''
  }
  const multi = (name: M) => params.getAll(name).filter((value) => known(name, value))
  const named = filterNames.some((name) => Boolean(single(name))) || multiFilterNames.some((name) => multi(name).length > 0)
  const atDefault = defaultView !== undefined && !named && params.get(NO_VIEW_PARAM) !== 'none'
  const own: Partial<Record<F, string>> = atDefault ? viewFilters(defaultView) : {}
  return {
    filters: Object.fromEntries(filterNames.map((name) => [name, atDefault ? (own[name] ?? '') : single(name)])) as Record<F, string>,
    multiFilters: Object.fromEntries(
      multiFilterNames.map((name) => [name, atDefault ? [...(defaultView.multiFilters?.[name] ?? [])] : multi(name)]),
    ) as Record<M, string[]>,
    atDefault,
  }
}

// The URL changes for the reader changing filters by hand (setFilter,
// setFilters, setMultiFilter):
// - every filter they didn't touch keeps the value the bar shows, even at
//   the plain address where those come from the default view, so their
//   change is the only change;
// - a view's `rule` is cleared, since no control shows it and the view it
//   belonged to is no longer what's on;
// - with a `defaultView`, a result with no filter at all is written
//   `?view=none`, so it stays empty instead of turning back into the
//   default view.
// The page returns to 1. Which view is on follows from the result
// (activeViewOf): one whose filters it equals, often none.
export function filterChanges<F extends string, M extends string>(
  state: FilterState<F, M>,
  changes: Readonly<Record<string, string | string[] | undefined>>,
  ruleNames: readonly F[],
  hasDefault: boolean,
): UrlChanges {
  const next: Record<string, string | string[]> = {
    ...(state.atDefault ? { ...state.filters, ...state.multiFilters } : {}),
    ...Object.fromEntries(ruleNames.map((name) => [name, ''])),
  }
  for (const [name, value] of Object.entries(changes)) if (value !== undefined) next[name] = value as string | string[]
  const result = { ...state.filters, ...state.multiFilters, ...next } as Record<string, string | string[]>
  const empty = Object.values(result).every((value) => (Array.isArray(value) ? value.length === 0 : !value))
  // The marker only on a list with a default view: without one, `view`
  // may be a filter of the list's own, and is left alone.
  return { ...next, ...(hasDefault ? { [NO_VIEW_PARAM]: empty ? 'none' : null } : {}), page: null }
}

// Which of `views` the current filters are: the first whose filters (with
// its `rule`) and multi filters equal the URL's exactly (multi filters in any order), or
// null. A view is active only while it is still "this combination and
// nothing else", so adding or changing any filter returns the table to its
// default columns: a view's columns are chosen for the records its filters
// select, and would hide a field those other records fill. Sort and page
// don't change which records are shown, so they don't count.
export function activeViewOf<F extends string, M extends string, V extends string>(
  views: Readonly<Record<V, TableView<F, M>>>,
  filters: Readonly<Record<F, string>>,
  multiFilters: Readonly<Record<M, readonly string[]>>,
): V | null {
  const sameItems = (a: readonly string[], b: readonly string[]) =>
    a.length === b.length && [...a].sort().every((item, index) => item === [...b].sort()[index])
  const matches = (view: TableView<F, M>) =>
    (Object.keys(filters) as F[]).every((name) => filters[name] === (viewFilters(view)[name] ?? '')) &&
    (Object.keys(multiFilters) as M[]).every((name) => sameItems(multiFilters[name], view.multiFilters?.[name] ?? []))
  return (Object.keys(views) as V[]).find((id) => matches(views[id])) ?? null
}

/** A list's filters for `tableHref`: a value, several (a multi-value filter), or nothing. */
export type TableHrefFilters = Record<string, string | number | boolean | readonly (string | number)[] | null | undefined>

/**
 * A list's address with its filters, encoded the way useTableUrlState reads
 * them: one value as `?name=value`, several as the name repeated, and a
 * null, empty or `[]` filter left out. For a link that opens another list
 * filtered (a CountLink): name every condition the count has, since a URL
 * that names any filter opens the list without its default view's.
 *
 *   tableHref('/tasks', { categoryIds: [3], status: ['todo', 'doing'] })
 *   // '/tasks?categoryIds=3&status=todo&status=doing'
 */
export function tableHref(path: string, filters: TableHrefFilters): string {
  const params = new URLSearchParams()
  for (const [name, value] of Object.entries(filters)) {
    if (value === null || value === undefined || value === '') continue
    if (Array.isArray(value)) for (const item of value) params.append(name, String(item))
    else params.set(name, String(value))
  }
  const query = params.toString()
  return query ? `${path}?${query}` : path
}

/**
 * Whether any filter is on (useTableUrlState's `filtered`): any of
 * `shownFilters` holds a value or any multi filter holds one. False at a
 * list's plain address, where the default view's filters fill the bar:
 * nothing has been filtered there.
 */
export function filteredOf<F extends string, M extends string>(
  state: FilterState<F, M>,
  shownFilters: readonly F[],
  multiFilterNames: readonly M[],
): boolean {
  if (state.atDefault) return false
  return shownFilters.some((name) => state.filters[name] !== '') || multiFilterNames.some((name) => state.multiFilters[name].length > 0)
}

/**
 * A list's query, as its gateway takes it: structurally the API's
 * QuerySpec (the page, its size, the first sort as `{ field, dir }`, and
 * the filters).
 */
export type ListQuery = {
  page: number
  pageSize: number
  sort?: { field: string; dir: 'asc' | 'desc' }
  filters?: Record<string, unknown>
}

export function querySpecOf(page: number, pageSize: number, sorting: Sort, filters?: Record<string, unknown>): ListQuery {
  const [first] = sorting
  return {
    page,
    pageSize,
    ...(first ? { sort: { field: first.id, dir: first.desc ? 'desc' : 'asc' } } : {}),
    ...(filters ? { filters } : {}),
  }
}

/**
 * A query's value as a string, equal for equal queries: what keeps a
 * query's identity while its value is the same. An `undefined` filter
 * counts as left out, as it is on the wire.
 */
export function queryKey(query: ListQuery): string {
  return JSON.stringify(query)
}

/** One filter's chip on FilterBar's chip line (useTableUrlState's `chips`). */
export type FilterChipDef = {
  /** The filter's name on the chip: "Status" in "Status: Active". */
  label: string
  /** The value's words: the filter's options, or a function. The raw value unless set. */
  of?: readonly { value: string; label: string }[] | ((value: string) => string)
  /** Behind the Filters button (FilterBar's `secondary`), not in the toolbar. */
  secondary?: boolean
  /**
   * The value removing the chip writes, '' unless set: a filter whose "any"
   * is a value of its own (`'any'`, beside a default view that sets it)
   * shows no chip for it either.
   */
  clearTo?: string
}

/** A chip that's on: its words, where it sits, and the change its ✕ makes. */
export type FilterChipOn = {
  id: string
  label: string
  secondary: boolean
  change: Record<string, string | string[]>
}

/**
 * The chips of the filters that are on, in `defs`' order: "Label: Value"
 * for a single filter, "Label: A, B" for a multi one. A filter with no
 * entry in `defs` has none.
 */
export function chipsOf(
  defs: Readonly<Record<string, FilterChipDef | undefined>>,
  filters: Readonly<Record<string, string>>,
  multiFilters: Readonly<Record<string, readonly string[]>>,
): FilterChipOn[] {
  const chips: FilterChipOn[] = []
  for (const [name, def] of Object.entries(defs)) {
    if (!def) continue
    const words = (value: string) =>
      typeof def.of === 'function' ? def.of(value) : (def.of?.find((option) => option.value === value)?.label ?? value)
    const secondary = def.secondary ?? false
    if (name in multiFilters) {
      const values = multiFilters[name]
      if (values.length > 0) chips.push({ id: name, label: `${def.label}: ${values.map(words).join(', ')}`, secondary, change: { [name]: [] } })
    } else {
      const value = filters[name] ?? ''
      const off = def.clearTo ?? ''
      if (value !== '' && value !== off) chips.push({ id: name, label: `${def.label}: ${words(value)}`, secondary, change: { [name]: off } })
    }
  }
  return chips
}

/** Every chip filter of `defs` off (`secondaryOnly`: the secondary ones), as one change. */
export function chipsClear(
  defs: Readonly<Record<string, FilterChipDef | undefined>>,
  multiFilterNames: readonly string[],
  secondaryOnly: boolean,
): Record<string, string | string[]> {
  const change: Record<string, string | string[]> = {}
  for (const [name, def] of Object.entries(defs)) {
    if (!def || (secondaryOnly && !def.secondary)) continue
    change[name] = multiFilterNames.includes(name) ? [] : (def.clearTo ?? '')
  }
  return change
}
