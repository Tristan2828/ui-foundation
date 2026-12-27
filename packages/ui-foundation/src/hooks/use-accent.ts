import { createContext, useContext, useEffect, useLayoutEffect, useState } from 'react'
import { pageAccents, warnIfAccentNotLoaded, type AccentChoice } from '@/lib/accents'

const DEV = Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV)

/** The accent of the nearest <Accent> around, for what is portaled out of it. */
export const AccentContext = createContext<AccentChoice | undefined>(undefined)

/** Spread on a popup's portal: the accent of the element it was opened in. A page's is on <html>, which a portal is inside. */
export function usePortalAccent(): { 'data-accent'?: AccentChoice } {
  const accent = useContext(AccentContext)
  return accent ? { 'data-accent': accent } : {}
}

/** In development, an accent whose file the app didn't import (it imports core.css rather than styles.css) says so. */
export function useAccentLoaded(accent: AccentChoice | null | undefined): void {
  useEffect(() => {
    if (!DEV || !accent || accent === 'app') return
    warnIfAccentNotLoaded(accent, (property) => getComputedStyle(document.documentElement).getPropertyValue(property))
  }, [accent])
}

/**
 * The page wears `accent` while the caller is mounted: everything on
 * screen, with the focus ring, dialogs, menus and toasts, from the page's
 * first frame. Called by a page, or by a layout for every page in it. The
 * newest page wins, a page wins over its layout, and `app` is the app's own
 * colour under a layout that names another. Nothing: the page names none.
 */
export function usePageAccent(accent: AccentChoice | null | undefined): void {
  const [order] = useState(pageAccents.nextOrder)
  useAccentLoaded(accent)
  // Before paint, so the first frame is already in the accent.
  useLayoutEffect(() => (accent ? pageAccents.name(order, accent) : undefined), [order, accent])
}
