import { useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { PadGlyphs } from '@/components/app/pad-glyph'
import { Kbd } from '@/components/ui/kbd'
import { keyLabel } from '@/hooks/use-controls'
import { useInputMode } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { useGroupHandlers, useHearsToasts, useRemoteName } from '../focus/hooks'
import { newestToast, onNewestToast } from './newest-toast'
import { UndoActionContext } from './undo-action'

type TvToastProps = {
  /** Its place in the order toasts were shown (newest-toast.ts). */
  number: number
  message: string
  undo?: () => void
}

/** One toast, inside TvToaster. While it is up and the newest, the app's undo action runs its `undo`, shown only when it can be pressed. */
export function TvToast({ number, message, undo: ownUndo }: TvToastProps) {
  const isNewest = useSyncExternalStore(onNewestToast, newestToast, newestToast) === number
  const undo = isNewest ? ownUndo : undefined
  const ref = useRef<HTMLDivElement>(null)
  const action = useContext(UndoActionContext)
  const { controls, letters } = useFocusContext()
  const mode = useInputMode()
  const canPress = useHearsToasts()
  const undone = useRef(false)
  const bound = controls.filter((control) => control.action === action)
  const buttons = bound.flatMap((control) => control.buttons ?? [])
  const remoteName = useRemoteName()
  // A remote with no button for it can't press it.
  const keys = bound.flatMap((control) => (mode === 'remote' ? (remoteName(control) ?? []) : (control.keys ?? [])))
  const hasButton = mode === 'remote' ? keys.length > 0 : bound.length > 0

  // Sonner makes each toast a tab stop.
  useLayoutEffect(() => ref.current?.closest('[data-sonner-toast]')?.removeAttribute('tabindex'), [])

  // The page's, and an open trap's that lets a toast's Undo in.
  useGroupHandlers(null, {
    isToast: true,
    actions: undo
      ? {
          [action]: () => {
            // Once: it is still here while it fades.
            if (undone.current) return false
            undone.current = true
            undo()
          },
        }
      : {},
  })

  return (
    // The space above is the gap between toasts, in rem. A press on it leaves focus where it is.
    <div ref={ref} className="pt-3 font-sans" onMouseDown={(event) => event.preventDefault()}>
      <div className="mx-auto flex w-fit max-w-full items-center gap-6 rounded-xl border border-border bg-popover px-5 py-3 text-sm text-popover-foreground shadow-lg">
        <span className="min-w-0">{message}</span>
        {undo && canPress && hasButton && (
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
