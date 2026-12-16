// MarkedScale's arithmetic, apart from React so it can be tested alone:
// where a value sits on the scale, the words a screen reader hears, and
// which line each mark's label goes on so that none collide.
// Internal: never exported from the package's index.

/** One named mark on the scale. */
export type MarkedScaleMark = {
  value: number
  /** Its name ("Target", "Limit"). */
  label: string
}

/** The space (px) a label keeps from its neighbours on its line. */
export const LABEL_GAP = 8

/** Where a value sits on the scale, from 0 (min) to 1 (max), clamped to the scale. */
export function scaleFraction(value: number, min: number, max: number) {
  if (!(max > min)) return 0
  return Math.min(1, Math.max(0, (value - min) / (max - min)))
}

/** The marks lowest first, with any outside the scale left out. */
export function marksInOrder(marks: readonly MarkedScaleMark[], min: number, max: number) {
  return marks.filter((mark) => mark.value >= min && mark.value <= max).sort((a, b) => a.value - b.value)
}

/** A mark in words: its value then its name ("65°F Target"). */
export const markWords = (mark: MarkedScaleMark, format: (value: number) => string) => `${format(mark.value)} ${mark.label}`

/**
 * The meter's `aria-valuetext`: the value, then the marks either side of
 * it ("66°F, between 65°F Target and 70°F Limit"), the one it sits on ("at
 * 65°F Target"), or the nearest past an end ("below …", "above …").
 * `marks` lowest first.
 */
export function scaleValueText(value: number, marks: readonly MarkedScaleMark[], format: (value: number) => string) {
  const words = format(value)
  if (marks.length === 0) return words
  const on = marks.find((mark) => mark.value === value)
  if (on) return `${words}, at ${markWords(on, format)}`
  const first = marks[0]!
  const last = marks[marks.length - 1]!
  if (value < first.value) return `${words}, below ${markWords(first, format)}`
  if (value > last.value) return `${words}, above ${markWords(last, format)}`
  const above = marks.findIndex((mark) => mark.value > value)
  return `${words}, between ${markWords(marks[above - 1]!, format)} and ${markWords(marks[above]!, format)}`
}

/**
 * The line (0 the first) each label goes on, so that none collide. A
 * label sits at its mark's fraction of the box, shifted left by the same
 * fraction of its own width (so the first stays inside the left edge and
 * the last the right). Lowest first, each goes on the first line where it
 * clears the label before it on that line by `gap`; one that clears none
 * starts a new line. Every label is kept, value and name. `labels` lowest
 * first, each with its width in px.
 */
export function labelLines(
  labels: readonly { fraction: number; width: number }[],
  boxWidth: number,
  gap: number = LABEL_GAP,
): number[] {
  const lineEnds: number[] = []
  return labels.map(({ fraction, width }) => {
    const left = fraction * boxWidth - fraction * width
    let line = lineEnds.findIndex((end) => left >= end + gap)
    if (line === -1) line = lineEnds.length
    lineEnds[line] = left + width
    return line
  })
}
