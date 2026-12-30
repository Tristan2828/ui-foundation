import type { ReactElement } from 'react'
import { toast } from 'sonner'

// The toasts `tvNotify` shows, told from the desk's by their id. Sonner
// keeps one list of toasts for the whole page, and a Toaster that mounts
// draws all that are still up; these can only be drawn inside a
// FocusProvider, so they go with the TvToaster.

const PREFIX = 'tv-toast-'

type Left = { id: string; jsx: ReactElement; duration?: number }
let left: Left[] = []

export const couchToastId = (number: number) => `${PREFIX}${number}`

/** The TvToaster is gone: its toasts are dismissed, before a desk's Toaster mounting next reads the list. */
export function leaveCouchToasts() {
  for (const shown of toast.getToasts()) {
    if (typeof shown.id !== 'string' || !shown.id.startsWith(PREFIX) || !('jsx' in shown)) continue
    left.push({ id: shown.id, jsx: shown.jsx as ReactElement, duration: shown.duration })
    toast.dismiss(shown.id)
  }
  // Kept for a TvToaster mounting in the same commit only.
  queueMicrotask(() => {
    left = []
  })
}

/**
 * A TvToaster is here: one that left in the same commit (the last couch
 * screen's, or its own first mount under StrictMode) hands over its
 * toasts. Sonner takes back a dismissal it hasn't sent yet.
 */
export function takeCouchToasts() {
  const taken = left
  left = []
  for (const { id, jsx, duration } of taken) toast.custom(() => jsx, { id, duration })
}
