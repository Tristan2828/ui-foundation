import { useEffect, useRef, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Toaster } from '@/components/ui/sonner'
import type { PadState } from '@/hooks/use-controls'
import { usePad } from '../focus'
import { FocusGroupContext } from '../focus/focus-context'
import { leaveCouchToasts, takeCouchToasts } from './couch-toasts'
import { tvNotify } from './tv-notify'
import { UndoActionContext } from './undo-action'

export type TvToasterProps = {
  /** The app's action, by its name in the controls table, that runs the newest toast's `undo`. Default `undo`. */
  undoAction?: string
}

// Above a player's chrome while it shows (PlayerChrome sets the variable), else above the hint bar.
const OFFSET = { bottom: 'calc(var(--tv-chrome-inset, var(--tv-hint-height)) + 1rem)' }

const PAD_SAYS: Record<PadState, string> = {
  connected: 'Controller connected',
  none: 'Controller disconnected',
  unsupported: "This controller can't be read. Try its X-input mode.",
}

function useControllerToasts() {
  const pad = usePad()
  const last = useRef(pad)
  useEffect(() => {
    if (pad === last.current) return
    last.current = pad
    tvNotify(PAD_SAYS[pad])
  }, [pad])
}

/**
 * Where `tvNotify`'s toasts show: bottom centre, above the hint bar or a
 * player's chrome. It also says when a controller comes, goes or can't be
 * read. Once
 * per app, inside the FocusProvider. Focus never goes to a toast: its Undo
 * is the app's action, taken at the page level, so an open menu or dialog
 * keeps it to itself, and a trap with `toastUndo` (a player) doesn't. While
 * it can't be pressed it isn't shown.
 *
 * Drawn in the body: TvShell's frame is a stacking context of its own, and
 * inside it a toast would be under an open menu's dimming.
 *
 * Its toasts go when it does, so a desk screen opening next never draws
 * one; another TvToaster in its place keeps them. A desk toast stays up.
 */
export function TvToaster({ undoAction = 'undo' }: TvToasterProps) {
  useControllerToasts()
  useEffect(() => {
    takeCouchToasts()
    return leaveCouchToasts
  }, [])
  return createPortal(
    <UndoActionContext value={undoAction}>
      <FocusGroupContext value={null}>
        <Toaster
          position="bottom-center"
          offset={OFFSET}
          mobileOffset={OFFSET}
          expand
          gap={0}
          hotkey={[]}
          customAriaLabel="Notifications"
          toastOptions={{ className: 'w-full' }}
          style={{ '--width': 'min(48rem, 100% - 4rem)' } as CSSProperties}
        />
      </FocusGroupContext>
    </UndoActionContext>,
    document.body,
  )
}
