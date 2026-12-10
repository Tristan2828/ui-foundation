// The composite AGENTS.md's "Correct Patterns" section names directly:
// `if (error) return <ErrorState error={error} />`. Renders an AppError —
// never a raw response (the gateway translates every failure) —
// using the same <Empty> primitive the "no rows" state uses, so a screen's
// error and empty states read as one family instead of two unrelated
// widgets.
//
// `compact` is the same state for a small container (a WidgetCard): less
// padding and the icon beside the title instead of in a box above it, so
// one failing widget reads as that widget's problem, not the page's.
// `line` is a record section that failed to load: one line, no box, the
// icon and title in the error text colour, then Try Again (or Sign In
// Again) as an extra-small outline button, the same line as PartEmpty's
// `size="line"`. The message is read to a screen reader, not shown.
//
// Which kinds offer Try Again: only those a retry can fix (a lost
// connection, a server error, too many attempts, a record changed
// elsewhere). Not found, not authorized and check-the-form never do,
// whether or not the screen passed `onRetry`. `back` is the way out
// instead ("Back To Widgets"): a link, or a button such as a dialog's
// close, as PartEmpty's action is. A missing record (`notfound`) shows a
// search icon in place of the alert, and its `data-state` is `notfound`.
//
// `onRetry` may return a promise (a query's `refetch()` does): Try Again
// then shows a spinner and is busy until it settles, since a query keeps
// its error up while it refetches. A `void` return does nothing more.
//
// Kind `proxy_auth` (a lapsed sign-in at a proxy in front of the app, such
// as Cloudflare Access) offers "Sign In Again" in place of any retry: a
// full page load, so the proxy's own sign-in runs. Retrying the request
// would only get the proxy's page again.
//
// RefreshErrorNotice is the same failure under data already on screen (a
// background refetch of a list or a record that had loaded): the data
// stays, with this above it, so nothing on screen (an open draft
// included) is replaced by the error.
import { useState } from 'react'
import { AlertCircleIcon, LogInIcon, SearchXIcon } from 'lucide-react'
import { Link, type To } from 'react-router'
import { cn } from 'cn'
import type { AppError } from '@/api/contracts'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Spinner } from '@/components/ui/spinner'
import { Notice } from '@/components/app/notice'
import { ERROR_TITLE_BY_KIND, retryHelps, type RetryHandler } from '@/components/app/error-kinds'

export type { RetryHandler } from '@/components/app/error-kinds'

/** The way out of an error state: a link, or a button (a dialog's close). */
export type ErrorStateBack = { label: string; to: To; onClick?: never } | { label: string; onClick: () => void; to?: never }

function reloadPage() {
  window.location.reload()
}

/**
 * Try Again: while a returned promise is out, a spinner and busy (still
 * focusable, so focus stays on it), and a press does nothing more.
 */
export function RetryButton({
  onRetry,
  className,
  ...props
}: { onRetry: RetryHandler; className?: string } & Omit<React.ComponentProps<typeof Button>, 'onClick' | 'children'>) {
  const [pending, setPending] = useState(false)
  function retry() {
    if (pending) return
    const result = onRetry()
    if (result && typeof (result as Promise<unknown>).then === 'function') {
      setPending(true)
      void (result as Promise<unknown>).then(
        () => setPending(false),
        () => setPending(false),
      )
    }
  }
  return (
    <Button
      size="sm"
      variant="outline"
      {...props}
      onClick={retry}
      disabled={pending}
      focusableWhenDisabled
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
      className={className}
    >
      {pending && <Spinner aria-hidden="true" role="presentation" className="size-4" />}
      Try Again
    </Button>
  )
}

function BackButton({ back, size = 'sm' }: { back: ErrorStateBack; size?: 'sm' | 'xs' }) {
  const label = `Back To ${back.label}`
  return back.to !== undefined ? (
    <Button size={size} variant="outline" nativeButton={false} render={<Link to={back.to} />}>
      {label}
    </Button>
  ) : (
    <Button size={size} variant="outline" onClick={back.onClick}>
      {label}
    </Button>
  )
}

export function ErrorState({
  error,
  onRetry,
  back,
  size = 'default',
  className,
}: {
  error: AppError
  /**
   * Try Again, for the kinds a retry can fix. A returned promise (a
   * query's `refetch()`) shows the button busy until it settles.
   */
  onRetry?: RetryHandler
  /** The way out ("Back To {label}"): a link, or a button such as a dialog's close. */
  back?: ErrorStateBack
  /** `compact` inside a small container such as a WidgetCard; `line` for a record's section. */
  size?: 'default' | 'compact' | 'line'
  className?: string
}) {
  const compact = size === 'compact'
  const signInAgain = error.kind === 'proxy_auth'
  const retry = !signInAgain && onRetry && retryHelps(error.kind) ? onRetry : undefined
  const Icon = error.kind === 'notfound' ? SearchXIcon : AlertCircleIcon
  const iconTone = error.kind === 'notfound' ? undefined : 'text-destructive-text'
  if (size === 'line') {
    return (
      <div
        data-slot="error-line"
        data-state={error.kind === 'notfound' ? 'notfound' : 'error'}
        data-kind={error.kind}
        data-size="line"
        className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}
      >
        <span className={cn('inline-flex items-center gap-1.5 type-body', iconTone ?? 'text-muted-foreground')}>
          <Icon aria-hidden="true" className="size-4 shrink-0" />
          {ERROR_TITLE_BY_KIND[error.kind]}
          <span className="sr-only">. {error.message}</span>
        </span>
        {signInAgain ? (
          <Button size="xs" variant="outline" onClick={reloadPage}>
            <LogInIcon aria-hidden="true" />
            Sign In Again
          </Button>
        ) : (
          retry && <RetryButton onRetry={retry} size="xs" />
        )}
        {back && <BackButton back={back} size="xs" />}
      </div>
    )
  }
  return (
    <Empty
      className={cn(compact && 'gap-3 p-4', className)}
      data-state={error.kind === 'notfound' ? 'notfound' : 'error'}
      data-kind={error.kind}
      data-size={size}
    >
      <EmptyHeader className={cn(compact && 'gap-1')}>
        {compact ? (
          <EmptyTitle className="flex items-center gap-1.5">
            <Icon aria-hidden="true" className={cn('size-4 shrink-0', iconTone ?? 'text-muted-foreground')} />
            {ERROR_TITLE_BY_KIND[error.kind]}
          </EmptyTitle>
        ) : (
          <>
            <EmptyMedia variant="icon">
              <Icon className={iconTone} />
            </EmptyMedia>
            <EmptyTitle>{ERROR_TITLE_BY_KIND[error.kind]}</EmptyTitle>
          </>
        )}
        <EmptyDescription>{error.message}</EmptyDescription>
      </EmptyHeader>
      {(signInAgain || retry || back) && (
        <EmptyContent className={cn((retry || signInAgain) && back && 'flex-row flex-wrap justify-center')}>
          {signInAgain ? (
            <Button size="sm" onClick={reloadPage}>
              <LogInIcon aria-hidden="true" />
              Sign In Again
            </Button>
          ) : (
            retry && <RetryButton onRetry={retry} />
          )}
          {back && <BackButton back={back} />}
        </EmptyContent>
      )}
    </Empty>
  )
}

/**
 * A refetch that failed under data already shown: what's there stays, and
 * this says it may be out of date, with the same retry as ErrorState.
 */
export function RefreshErrorNotice({ error, onRetry }: { error: AppError; onRetry?: RetryHandler }) {
  const signInAgain = error.kind === 'proxy_auth'
  const action = signInAgain ? (
    <Button size="sm" onClick={reloadPage}>
      <LogInIcon aria-hidden="true" />
      Sign In Again
    </Button>
  ) : (
    onRetry && retryHelps(error.kind) && <RetryButton onRetry={onRetry} />
  )
  return (
    <div data-slot="refresh-error" data-state="refresh-error">
      <Notice tone="destructive" title={ERROR_TITLE_BY_KIND[error.kind]} action={action || undefined}>
        {error.message} What's shown may be out of date.
      </Notice>
    </div>
  )
}
