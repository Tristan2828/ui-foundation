import { useCallback } from 'react'
import { useRememberedFlag } from './use-remembered-flag'

// Whether this device is new to the app's guide: true until it has opened
// the guide or dismissed the pointer to it, kept in localStorage under the
// app's own key (useRememberedFlag), so an overview can say "New here?"
// once. GuidePage's `seenKey` marks it when the guide opens; GuidePointer
// is the Notice built on it.

/** The key a guide's "seen" mark is kept under: `<app>:guide.seen`. */
export function guideSeenKey(app: string): string {
  return `${app}:guide.seen`
}

export type GuideFirstVisit = {
  /** True until this device opened the guide or dismissed the pointer. */
  firstVisit: boolean
  /** The device has seen it: the guide opened, or the pointer dismissed. */
  markSeen: () => void
}

/**
 * Whether this device is new to the guide, by the app's key (`'my-app'`,
 * the prefix it keeps its other choices under).
 */
export function useGuideFirstVisit(app: string): GuideFirstVisit {
  const [seen, setSeen] = useRememberedFlag(guideSeenKey(app), false)
  const markSeen = useCallback(() => setSeen(true), [setSeen])
  return { firstVisit: !seen, markSeen }
}
