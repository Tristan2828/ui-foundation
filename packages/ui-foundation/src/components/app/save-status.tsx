// An autosaving field's routine save status, where the app puts it (a
// note's top line): "Saving…" with a spinner while a save is in flight,
// then "✓ Saved", gone after SAVED_FOR_MS. The field is told to publish
// here rather than draw them under itself (EditableValue's
// `saveStatusPlace`, save-status-place.ts). Always in the page, so a screen
// reader hears it change; named "Save Status", as the line under a field is.
import { CheckIcon } from 'lucide-react'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { Spinner } from '@/components/ui/spinner'
import { SAVED_FOR_MS } from './edit-row'
import type { SaveStatusPlace } from './save-status-place'

export type SaveStatusProps = {
  /** The place the field publishes to: `useSaveStatusPlace()`. */
  place: SaveStatusPlace
  className?: string
}

/** The routine save status of the field given `place`: "Saving…", then "✓ Saved" for a moment. */
export function SaveStatus({ place, className }: SaveStatusProps) {
  const { status, savedAt } = useSyncExternalStore(place.subscribe, place.get, place.get)
  // "Saved" goes after SAVED_FOR_MS; each save that lands shows it again.
  const [goneAt, setGoneAt] = useState(-1)
  useEffect(() => {
    if (status !== 'saved') return
    const timer = window.setTimeout(() => setGoneAt(savedAt), SAVED_FOR_MS)
    return () => window.clearTimeout(timer)
  }, [status, savedAt])
  return (
    <span role="status" aria-label="Save Status" data-slot="save-status" className={cn('inline-flex items-center gap-1.5 type-caption text-muted-foreground', className)}>
      {status === 'saving' ? (
        <>
          <Spinner aria-hidden="true" className="size-3.5" />
          Saving…
        </>
      ) : (
        status === 'saved' &&
        goneAt !== savedAt && (
          <>
            <CheckIcon aria-hidden="true" className="size-3.5 text-success-text" />
            Saved
          </>
        )
      )}
    </span>
  )
}
