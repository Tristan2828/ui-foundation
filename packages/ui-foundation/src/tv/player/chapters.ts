// Which chapter a time is in and where the chapter keys go. Seconds.

export type Chapter = { start: number; title?: string }

// Previous goes a chapter further back this soon after a chapter's start...
const NEAR_START = 3
// ...and next isn't the chapter just gone to, when a video lands a little short of it.
const LANDS_SHORT = 0.5

const inOrder = <C extends Chapter>(chapters: readonly C[]) => [...chapters].sort((a, b) => a.start - b.start)

/** The chapter a time is in; null before the first one's start. */
export function currentChapter<C extends Chapter>(position: number, chapters: readonly C[]): C | null {
  return inOrder(chapters).filter(({ start }) => start <= position).at(-1) ?? null
}

/**
 * Where a chapter key goes, null for nowhere. `previous` is this chapter's
 * start, or the one before's within 3 seconds of it.
 */
export function chapterStep(position: number, chapters: readonly Chapter[], direction: 'previous' | 'next'): number | null {
  const starts = inOrder(chapters).map(({ start }) => start)
  if (direction === 'next') return starts.find((start) => start > position + LANDS_SHORT) ?? null
  const [current, before] = starts.filter((start) => start <= position).reverse()
  if (current === undefined) return null
  return position - current <= NEAR_START && before !== undefined ? before : current
}
