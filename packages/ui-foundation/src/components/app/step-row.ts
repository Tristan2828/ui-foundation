// The step row's classes and its keep-in-view hook, shared by StepTrack
// (step-track.tsx) and the stepper look (equal-items.tsx), so the two rows
// never drift apart. Internal: never exported from the package's index.
import { useLayoutEffect, useState, type RefObject } from 'react'
import { cn } from 'cn'

/** Where a step is in a sequence (StepTrackState). */
type StepState = 'done' | 'current' | 'upcoming'

/** A step's box: at least 4.5rem wide and 44px tall, sharing the row. */
export const STEP_CELL =
  'group/step relative flex min-h-11 min-w-18 flex-1 basis-0 flex-col items-center gap-1 rounded-md px-1 pt-1 pb-1.5 text-center text-xs text-muted-foreground'

/** The line from the step before, under the marks: the primary up to the current one. */
export const stepLine = (step: StepState) =>
  cn(
    'before:absolute before:top-4 before:right-1/2 before:h-0.5 before:w-full first:before:hidden',
    step === 'upcoming' ? 'before:bg-border' : 'before:bg-primary',
  )

/**
 * A compact step's box, where a full row wouldn't fit its column (a phone,
 * many steps): the mark alone, at least 1.75rem wide and 44px tall, its
 * name kept for a screen reader.
 */
export const STEP_CELL_COMPACT = 'min-w-7 px-0'

/** A compact row's room at each end, for the ring of a mark at an end. */
export const STEP_ROW_COMPACT = 'px-1'

/** The rem a full step needs, STEP_CELL's `min-w-18`. */
const FULL_STEP_REM = 4.5

/**
 * Whether `count` full steps are wider than the box `boxRef` holds, so the
 * row draws compact steps: followed as the box changes size. A box that
 * can't be measured (no layout yet) keeps the full row.
 */
export function useCompactSteps(boxRef: RefObject<HTMLElement | null>, count: number) {
  const [compact, setCompact] = useState(false)
  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const check = () => {
      const width = box.clientWidth
      const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      setCompact(width > 0 && width < count * FULL_STEP_REM * rem)
    }
    check()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(check)
    observer.observe(box)
    return () => observer.disconnect()
  }, [boxRef, count])
  return compact
}

/** The row's scroll box: sideways in its own box, never the page. */
export const STEP_ROW = 'relative flex max-w-full overflow-x-auto overflow-y-hidden [scrollbar-width:thin]'

/**
 * Keeps the step `selector` finds in the row's view when the row scrolls
 * sideways: the row only, never the page. Runs again when `key` changes.
 */
export function useKeepStepInView(rowRef: RefObject<HTMLElement | null>, selector: string, key: string | undefined) {
  useLayoutEffect(() => {
    const row = rowRef.current
    const step = row?.querySelector<HTMLElement>(selector)
    if (!row || !step || row.scrollWidth <= row.clientWidth) return
    // The row is `relative`, so a step's offsetLeft is already from the row's left edge.
    const left = step.offsetLeft
    if (left < row.scrollLeft || left + step.offsetWidth > row.scrollLeft + row.clientWidth) {
      row.scrollLeft = left - (row.clientWidth - step.offsetWidth) / 2
    }
  }, [rowRef, selector, key])
}

