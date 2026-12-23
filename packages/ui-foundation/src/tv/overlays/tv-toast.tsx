import { useContext, useLayoutEffect, useRef } from 'react'
import { PadGlyphs } from '@/components/app/pad-glyph'
import { Kbd } from '@/components/ui/kbd'
import { keyLabel } from '@/hooks/use-controls'
import { useFocusActions, useInputMode } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { UndoActionContext } from './undo-action'

/** One toast, inside TvToaster. While it is up, the app's undo action runs its `undo`; of several, the newest's. */
export function TvToast({ message, undo }: { message: string; undo?: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const action = useContext(UndoActionContext)
  const { controls, letters } = useFocusContext()
  const mode = useInputMode()
  const undone = useRef(false)
  const bound = controls.filter((control) => control.action === action)
  const buttons = bound.flatMap((control) => control.buttons ?? [])
  const keys = bound.flatMap((control) => control.keys ?? [])

  // Sonner makes each toast a tab stop.
  useLayoutEffect(() => ref.current?.closest('[data-sonner-toast]')?.removeAttribute('tabindex'), [])

  useFocusActions(
    undo
      ? {
          [action]: () => {
            // Once: it is still here while it fades, and the next press is the toast before it's.
            if (undone.current) return false
            undone.current = true
            undo()
          },
        }
      : {},
  )

  return (
    // The space above is the gap between toasts, in rem. A press on it leaves focus where it is.
    <div ref={ref} className="pt-3 font-sans" onMouseDown={(event) => event.preventDefault()}>
      <div className="mx-auto flex w-fit max-w-full items-center gap-6 rounded-xl border border-border bg-popover px-5 py-3 text-sm text-popover-foreground shadow-lg">
        <span className="min-w-0">{message}</span>
        {undo && bound.length > 0 && (
          <span className="flex shrink-0 items-center gap-2 font-semibold">
            {mode === 'pad' && buttons.length > 0 ? (
              <PadGlyphs buttons={buttons} letters={letters} />
            ) : (
              keys.slice(0, 1).map((key) => (
                <Kbd key={key} className="border border-border font-mono">
                  {keyLabel(key)}
                </Kbd>
              ))
            )}
            Undo
          </span>
        )}
      </div>
    </div>
  )
}
