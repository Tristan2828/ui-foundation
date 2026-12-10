// What a card needs from the query it shows: TanStack Query's result has
// these fields, so a hook's result passes straight in (`query={tasks}`),
// without the package depending on TanStack's types. WidgetCard and
// OverviewPage's parts work out their loading, error, retry and (for a
// card) empty states from it; a flag given beside it wins.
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
