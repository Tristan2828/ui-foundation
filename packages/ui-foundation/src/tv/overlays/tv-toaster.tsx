import type { CSSProperties } from 'react'
import { Toaster } from '@/components/ui/sonner'
import { FocusGroupContext } from '../focus/focus-context'
import { UndoActionContext } from './undo-action'

export type TvToasterProps = {
  /** The app's action, by its name in the controls table, that runs the newest toast's `undo`. Default `undo`. */
  undoAction?: string
}

// Clear of the hint bar.
const OFFSET = { bottom: '5rem' }

/**
 * Where `tvNotify`'s toasts show: bottom centre, above the hint bar. Once
 * per app, inside the FocusProvider. Focus never goes to a toast: its Undo
 * is the app's action, taken at the page level, so an open menu or dialog
 * keeps it to itself.
 */
export function TvToaster({ undoAction = 'undo' }: TvToasterProps) {
  return (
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
    </UndoActionContext>
  )
}
