import { useEffect, useId, useState } from 'react'
import { AlertCircleIcon, SearchXIcon } from 'lucide-react'
import type { AppError } from '@/api/contracts'
import { ERROR_TITLE_BY_KIND, retryHelps, type RetryHandler } from '@/components/app/error-kinds'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { useFocusContext } from '../focus/focus-context'
import { TvButton } from './tv-button'

type TvErrorStateProps = {
  error: AppError
  /** Try Again, for the kinds a retry can fix. A returned promise (a query's `refetch()`) shows it busy until it settles. */
  onRetry?: RetryHandler
}

/**
 * What failed, in place of a page or a row, with one button: Try Again when
 * that can help, as in ErrorState, else Go Back, which does what back does.
 * It takes focus when nothing else has it, so a page that failed never
 * leaves the pad with nowhere to be.
 */
export function TvErrorState({ error, onRetry }: TvErrorStateProps) {
  const { engine } = useFocusContext()
  const id = useId()
  const [pending, setPending] = useState(false)
  // After the page's own useFocusRestore has asked.
  useEffect(() => engine.offer(id), [engine, id])

  const retry = onRetry && retryHelps(error.kind) ? onRetry : undefined
  const tryAgain = (again: RetryHandler) => {
    if (pending) return
    const result = again()
    if (!result) return
    const settled = () => setPending(false)
    setPending(true)
    result.then(settled, settled)
  }
  const missing = error.kind === 'notfound'
  const Icon = missing ? SearchXIcon : AlertCircleIcon
  return (
    <Empty data-state={missing ? 'notfound' : 'error'} data-kind={error.kind} aria-busy={pending || undefined}>
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon aria-hidden className={missing ? undefined : 'text-destructive-text'} />
        </EmptyMedia>
        <EmptyTitle>{ERROR_TITLE_BY_KIND[error.kind]}</EmptyTitle>
        <EmptyDescription>{error.message}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        {retry ? (
          <TvButton id={id} variant="primary" does="Try Again" onSelect={() => tryAgain(retry)}>
            {pending && <Spinner aria-hidden role="presentation" />}
            Try Again
          </TvButton>
        ) : (
          <TvButton id={id} variant="secondary" does="Go Back" onSelect={engine.back}>
            Go Back
          </TvButton>
        )}
      </EmptyContent>
    </Empty>
  )
}
