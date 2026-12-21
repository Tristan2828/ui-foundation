// A control that saves at a pick and stays where it is (a switch, a select,
// an emoji, a toggle group), with the reason under it when the save is
// refused:
//
//   <SaveOnPick save={(on: boolean) => update({ id, on })} failed="Couldn't change Evening">
//     {({ pick, describedBy }) => (
//       <Switch checked={row.on} onCheckedChange={pick} aria-label="Evening" aria-describedby={describedBy} />
//     )}
//   </SaveOnPick>
//
// - The control shows the saved value, so a refused pick goes back by
//   itself. The line under it (ActionError's `line`) says why, with Try
//   Again, which sends the same value.
// - A new pick clears the line, and the latest pick's outcome is the one
//   shown (useAction).
// - `check` refuses a pick before anything is sent: its reason, no Try Again.
// - The control isn't disabled while it saves, which would drop the
//   keyboard's focus; `pending` is there for a screen that wants to show it.
// - Gone when the save fails (a row filtered out, a page left), the reason is
//   a toast instead, led by `failed`.
//
// The wrapper is a plain block, so the control sits in it as it sat without
// it. At the end of a settings row it keeps to that end; on a phone, where the
// line doesn't fit beside the row's words, both go under them, at the start.
import { useId, useRef, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { useAction } from '@/hooks/use-action'
import { ActionError } from './action-error'

/** What SaveOnPick hands the control it goes round. */
export type SaveOnPickControl<T> = {
  /** Saves this value: the control's `onCheckedChange`, `onValueChange` or `onChange`. */
  pick: (value: T) => void
  /** A save is in flight. */
  pending: boolean
  /** The last pick was refused: the control's `invalid` or `aria-invalid`. */
  invalid: boolean
  /** The reason's id while it shows, for the control's `aria-describedby`. */
  describedBy: string | undefined
}

export type SaveOnPickProps<T> = {
  /** Saves the pick. Rejects with the gateway's error. */
  save: (value: T) => Promise<unknown>
  /** A reason to refuse a pick before anything is sent, or null. */
  check?: (value: T) => string | null
  /** The lead of the toast when a save fails with the control gone: "Couldn't change Evening". */
  failed?: string
  children: (control: SaveOnPickControl<T>) => ReactNode
  /** On the block that holds the control and its line. */
  className?: string
}

// What Tab would reach first: the control, which comes before the line.
const TABBABLE = ':is(a[href], button, input, select, textarea, [tabindex]):not([tabindex="-1"], :disabled)'

export function SaveOnPick<T>({ save, check, failed, children, className }: SaveOnPickProps<T>) {
  const lineId = useId()
  const block = useRef<HTMLDivElement>(null)
  const action = useAction(save, { failed })
  const [refused, setRefused] = useState<string | null>(null)
  const shown = refused ?? action.error

  const pick = (value: T) => {
    const reason = check?.(value) ?? null
    setRefused(reason)
    if (reason === null) void action.run(value)
    else action.reset()
  }

  // A try that works takes the line away, and its button with it: focus on
  // that button goes to the control, not to the top of the page.
  const retry = async () => {
    const inLine = () => block.current?.querySelector('[data-slot=action-error]')?.contains(document.activeElement) ?? false
    const held = inLine()
    const outcome = await action.retry()
    if (!outcome.ok || !held || !block.current) return
    if (inLine() || document.activeElement === document.body) block.current.querySelector<HTMLElement>(TABBABLE)?.focus()
  }

  return (
    <div
      ref={block}
      data-slot="save-on-pick"
      className={cn(
        'min-w-0',
        'min-[30rem]:in-[[data-slot=settings-row][data-layout=beside]]:flex min-[30rem]:in-[[data-slot=settings-row][data-layout=beside]]:flex-col min-[30rem]:in-[[data-slot=settings-row][data-layout=beside]]:items-end',
        className,
      )}
    >
      {children({ pick, pending: action.pending, invalid: shown !== null, describedBy: shown === null ? undefined : lineId })}
      <ActionError
        look="line"
        id={lineId}
        action={{ error: shown, pending: action.pending, retry: refused === null ? retry : undefined }}
        className="mt-1"
      />
    </div>
  )
}
