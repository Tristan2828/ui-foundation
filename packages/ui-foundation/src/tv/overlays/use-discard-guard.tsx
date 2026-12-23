import { useState, type ReactNode } from 'react'
import { useGroupHandlers } from '../focus/hooks'
import { TvDialog } from './tv-dialog'

export type UseDiscardGuardOptions = {
  /** Something here isn't saved. */
  dirty: boolean
  /** Throws it away and leaves. */
  onDiscard: () => void
  /** Default "Discard changes?". */
  title?: string
  /** Default "Keep Editing". */
  keepLabel?: string
  /** Default "Discard". */
  discardLabel?: string
}

/**
 * Asks before back throws away what was changed. While `dirty` it takes back
 * for the page, after anything focus is in has had it (a group's `backTo`
 * too), and opens a dialog on Keep Editing. Render `guard` in the page.
 */
export function useDiscardGuard({
  dirty,
  onDiscard,
  title = 'Discard changes?',
  keepLabel = 'Keep Editing',
  discardLabel = 'Discard',
}: UseDiscardGuardOptions): { guard: ReactNode } {
  const [asking, setAsking] = useState(false)
  useGroupHandlers(null, { actions: dirty ? { back: () => setAsking(true) } : {} })
  return {
    guard: (
      <TvDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={title}
        cancelLabel={keepLabel}
        actions={[{ key: 'discard', label: discardLabel, tone: 'danger', onSelect: onDiscard }]}
      >
        What you changed here hasn’t been saved.
      </TvDialog>
    ),
  }
}
