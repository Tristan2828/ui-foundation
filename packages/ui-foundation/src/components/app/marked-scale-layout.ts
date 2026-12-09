// MarkedScale's arithmetic, apart from React so it can be tested alone:
// where a value sits on the scale, the words a screen reader hears, and
// which marks' labels drop to their value because they'd collide, and
// which values are left out because even they would.
// Internal: never exported from the package's index.

/** One named mark on the scale. */
export type MarkedScaleMark = {
  value: number
  /** Its name ("Target", "Limit"). */
  label: string
}

/** Below this width (px) every mark's label is its value alone. */
export const NARROW_WIDTH = 480

/** The space (px) a label keeps from its neighbours before it drops to its value. */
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
 * Which labels drop to their value alone. A label sits at its mark's
 * fraction of the box, shifted left by the same fraction of its own width
 * (so the first stays inside the left edge and the last the right); one
 * whose full box comes within `gap` of a neighbour's drops, and so does
 * that neighbour. Under `NARROW_WIDTH`, all of them. `labels` lowest
 * first, each with its full label's width in px.
 */
export function labelsToDrop(
  labels: readonly { fraction: number; width: number }[],
  boxWidth: number,
  gap: number = LABEL_GAP,
): boolean[] {
  if (boxWidth < NARROW_WIDTH) return labels.map(() => true)
  const boxes = labels.map(({ fraction, width }) => {
    const left = fraction * boxWidth - fraction * width
    return { left, right: left + width }
  })
  const drop = labels.map(() => false)
  for (let i = 1; i < boxes.length; i++) {
    if (boxes[i]!.left < boxes[i - 1]!.right + gap) {
      drop[i] = true
      drop[i - 1] = true
    }
  }
  return drop
}

/**
 * Which labels are left out altogether: those whose value alone would
 * still overlap a label kept before it, lowest first (the first is always
 * kept). Its tick stays, and the hidden list still reads it. `labels` lowest
 * first, each with its value's width in px.
 */
export function labelsToHide(
  labels: readonly { fraction: number; width: number }[],
  boxWidth: number,
  gap: number = LABEL_GAP,
): boolean[] {
  let lastRight = -Infinity
  return labels.map(({ fraction, width }) => {
    const left = fraction * boxWidth - fraction * width
    if (left < lastRight + gap) return true
    lastRight = left + width
    return false
  })
}
