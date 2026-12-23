// Where a seek bar's parts go, from seconds to percentages of its width.

/** A time's place along the bar, 0 to 100; 0 while the duration isn't known. */
export function seekPercent(seconds: number, duration: number): number {
  if (!(duration > 0) || !Number.isFinite(duration) || Number.isNaN(seconds)) return 0
  return Math.min(100, Math.max(0, (seconds / duration) * 100))
}

/** The mask that cuts a gap through the bar at each chapter's start; undefined with none to cut. One at either end of the bar isn't cut. */
export function chapterMask(chapters: readonly { start: number }[], duration: number): string | undefined {
  const places = chapters
    .map(({ start }) => seekPercent(start, duration))
    .filter((place) => place > 0 && place < 100)
    .sort((a, b) => a - b)
  if (places.length === 0) return undefined
  const stops = places.flatMap((place) => {
    const from = `calc(${place}% - var(--tv-seek-gap) / 2)`
    const to = `calc(${place}% + var(--tv-seek-gap) / 2)`
    return [`currentcolor ${from}`, `transparent ${from}`, `transparent ${to}`, `currentcolor ${to}`]
  })
  return `linear-gradient(to right, ${stops.join(', ')})`
}
