// How far AppShell pads the page at its sides on a phone: a page asks for
// less with `usePagePadding`, and the shell draws it. Pages that ask
// nothing get the shell's own 24px.
import { createContext, useContext, useLayoutEffect } from 'react'

/**
 * `'normal'`: the shell's 24px at a phone's sides. `'compact'`: 12px, for
 * a page whose rows want the width (a day's list, say). From md up both
 * are the shell's 24px; the top and bottom (and the bottom bar's room)
 * never change.
 */
export type PagePadding = 'normal' | 'compact'

export type PagePaddingSlot = {
  /** Pads the page by this, for the page holding `owner`. */
  set: (owner: object, padding: PagePadding) => void
  /** Back to the shell's own, unless a later page has asked for its own. */
  clear: (owner: object) => void
}

export const PagePaddingContext = createContext<PagePaddingSlot | null>(null)

/**
 * Asks AppShell for this page's padding at a phone's sides while the page
 * is on screen: `'compact'` is 12px instead of the shell's 24px, so the
 * page doesn't pull itself out with a negative margin. Returns whether
 * there is a shell to ask, so a page outside it can pad itself.
 *
 *   usePagePadding('compact')
 */
export function usePagePadding(padding: PagePadding): boolean {
  const slot = useContext(PagePaddingContext)
  useLayoutEffect(() => {
    if (!slot || padding === 'normal') return
    const owner = {}
    slot.set(owner, padding)
    return () => slot.clear(owner)
  }, [slot, padding])
  return slot !== null
}

/** The shell's classes for a page's padding at a phone's sides. */
export const PAGE_PADDING_CLASS: Record<PagePadding, string> = {
  normal: '',
  compact: 'max-md:px-3',
}
