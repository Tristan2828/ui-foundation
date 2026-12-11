// The states every chart shares beside its own empty one: the query it
// draws (a TanStack Query result passes straight in) or the flags, and the
// error a chart shows in its own place, at its height, with Try Again.
import type { AppError } from '@/api/contracts'
import { cn } from 'cn'
import type { RetryHandler } from '@/components/app/error-kinds'
import { ErrorState } from '@/components/app/error-state'
import type { QueryState } from '@/components/app/query-state'

export type ChartQueryProps = {
  /**
   * The query the chart draws: loading, the error and Try Again (its
   * `refetch`) come from it. The points are still the chart's own props,
   * made from its `data`. Each of `isLoading`, `error` and `onRetry` given
   * beside it wins over what it says.
   */
  query?: QueryState
  isLoading?: boolean
  /** The points couldn't load: an error in the chart's place, at its height, with `onRetry`. */
  error?: AppError | null
  /** Try Again. A promise (a query's `refetch()`) shows it busy until it settles. */
  onRetry?: RetryHandler
}

export function ChartError({
  slot,
  error,
  onRetry,
  height,
  className,
}: {
  slot: string
  error: AppError
  onRetry?: RetryHandler
  height: number
  className?: string
}) {
  return (
    <div data-slot={slot} data-state="error" style={{ minHeight: height }} className={cn('flex min-w-0 items-center justify-center', className)}>
      <ErrorState error={error} onRetry={onRetry} size="compact" />
    </div>
  )
}
