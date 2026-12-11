// What a composite needs from the query it shows: TanStack Query's result
// has these fields, so a hook's result passes straight in (`query={tasks}`),
// without the package depending on TanStack's types. WidgetCard,
// OverviewPage's parts, DataTable, EntityView, Board (and each of its
// columns) and the charts work out their loading, error and Try Again
// states from it, and the lists their rows and empty state from its data;
// a flag given beside it wins.
import type { AppError } from '@/api/contracts'
import type { RetryHandler } from '@/components/app/error-kinds'

export type QueryState<D = unknown> = {
  isLoading: boolean
  error?: AppError | null
  /** Try Again: a promise shows the button busy until it settles. */
  refetch?: RetryHandler
  data?: D
}

/** A page of rows (`{ items: [] }`) or a list with nothing in it. */
export function hasNoRows(data: unknown): boolean {
  if (Array.isArray(data)) return data.length === 0
  if (data !== null && typeof data === 'object' && 'items' in data) {
    const items = (data as { items: unknown }).items
    return Array.isArray(items) && items.length === 0
  }
  return false
}

/** The states from a query, each given flag winning over the query's. */
export function queryFlags<D>(
  query: QueryState<D> | undefined,
  flags: { isLoading?: boolean; error?: AppError | null; onRetry?: RetryHandler },
) {
  const refetch = query?.refetch
  return {
    isLoading: flags.isLoading ?? query?.isLoading ?? false,
    error: flags.error !== undefined ? flags.error : (query?.error ?? null),
    onRetry: flags.onRetry ?? (refetch ? () => refetch() : undefined),
  }
}

/** A page's rows (`items` of `{ items, total }`), or the list itself. */
export function rowsOf<T>(data: unknown): readonly T[] | undefined {
  if (Array.isArray(data)) return data as T[]
  if (data !== null && typeof data === 'object' && 'items' in data) {
    const items = (data as { items: unknown }).items
    if (Array.isArray(items)) return items as T[]
  }
  return undefined
}

/** A page's `total` (every row for the filters, not only this page's), or a list's length. */
export function totalOf(data: unknown): number | undefined {
  if (Array.isArray(data)) return data.length
  if (data !== null && typeof data === 'object' && 'total' in data) {
    const total = (data as { total: unknown }).total
    if (typeof total === 'number') return total
  }
  return undefined
}
