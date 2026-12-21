// An action's error beside its button: a destructive Notice with the reason and Try again, which
// runs the action again. Not a toast: the error stays next to what failed
// until it's tried again or the action works. Give it a useAction.
//
// `look="line"` is the same in one small red line with Try Again as an
// underlined text button, for under a control or a small button in a table
// row or a settings row, where the box is too big (SaveOnPick draws it). It
// is as wide as what holds it and wraps; it never makes a table column
// wider than its control or 12rem.
//
// The live region is always there (empty, it takes no room), so an error
// that appears is announced, and so is a try that fails again.
import { useState } from 'react'
import { cn } from 'cn'
import type { ActionState } from '@/hooks/use-action'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Notice, NoticeRegion } from './notice'

export type ActionErrorProps = {
  /** The action, from useAction: its error, pending state and retry. Without `retry` there is no Try Again. */
  action: Pick<ActionState, 'error' | 'pending'> & { retry?: () => unknown }
  /** A lead before the reason: "Couldn't mark it as read". */
  title?: string
  /** `box` (the default) is a Notice; `line` is one small red line under a control. */
  look?: 'box' | 'line'
  /** The reason's id while there is one, for the control's `aria-describedby`. */
  id?: string
  className?: string
}

// 12rem is what it asks of a column, `min-w-full` what it takes of a wider
// one, and `max-w-full` keeps it inside a narrower one.
const LINE = 'w-48 max-w-full min-w-full text-sm font-normal whitespace-normal text-destructive-text'

export function ActionError({ action, title, look = 'box', id, className }: ActionErrorProps) {
  const { error, pending, retry } = action
  // The reason is drawn afresh after each try, so one that fails again with
  // the same words is announced again.
  const [tries, setTries] = useState({ pending, settled: 0 })
  if (tries.pending !== pending) setTries({ pending, settled: tries.settled + (pending ? 0 : 1) })

  if (look === 'line') {
    return (
      <NoticeRegion data-slot="action-error" data-look="line" className={cn(LINE, className)}>
        {error && (
          <div className="flex flex-wrap items-center gap-x-2">
            <span key={tries.settled} id={id} className="min-w-0 wrap-anywhere">
              {title && `${title}: `}
              {error}
            </span>
            {retry && (
              <Button
                type="button"
                variant="link"
                // Disabled without losing the keyboard's focus.
                focusableWhenDisabled
                disabled={pending}
                onClick={() => void retry()}
                className="h-auto min-h-6 gap-1 rounded-sm border-0 p-0 text-sm text-inherit underline decoration-current underline-offset-3 hover:text-foreground aria-disabled:opacity-50 pointer-coarse:min-h-11"
              >
                {pending && <Spinner className="size-3.5" />}
                Try Again
              </Button>
            )}
          </div>
        )}
      </NoticeRegion>
    )
  }
  return (
    <NoticeRegion data-slot="action-error" className={className}>
      {error && (
        <Notice
          tone="destructive"
          title={title}
          action={
            retry && (
              <Button type="button" size="sm" variant="outline" disabled={pending} onClick={() => void retry()}>
                {pending && <Spinner className="size-4" />}
                Try Again
              </Button>
            )
          }
        >
          <span key={tries.settled} id={id}>
            {error}
          </span>
        </Notice>
      )}
    </NoticeRegion>
  )
}
