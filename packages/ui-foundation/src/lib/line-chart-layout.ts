// Where LineChart's points, target and mark go, React-free so the
// rules are unit tested on their own (tests/line-chart.test.tsx).
// Positions are fractions of the plot, 0…1, x from the left and y from
// the top, so the chart fills whatever width it's given.

export type LineChartPoint = {
  /** A day (`'YYYY-MM-DD'`), an ISO timestamp or any number. Points sit apart by it; if one isn't, they're evenly spaced in order. */
  x: string | number
  y: number
}

export type LineChartMark = 'min' | 'max' | 'last'

export type ChartLayout = {
  /** Each point's place, in the order given. */
  places: { x: number; y: number }[]
  /** The y range drawn, bottom to top: the values and the target, with room around them. */
  domain: { min: number; max: number }
  /** The target line's height, if there's a target. */
  targetY?: number
  /** Which point the mark is on, if any. */
  markIndex?: number
  /** With levels: each level's height, lowest level first. */
  levelYs?: number[]
}

// A day (`'2026-12-09'`) or an ISO timestamp (`'2026-12-09T08:30:00Z'`).
// Only these: Date.parse reads 'Week 1' as a year in some browsers and
// not in others, so a label is never a time.
const ISO_TIME = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

// A point's position along x: a number as it is, a day or a timestamp as
// its time, anything else NaN (the points are then evenly spaced).
function along(x: string | number): number {
  if (typeof x === 'number') return x
  return ISO_TIME.test(x) ? Date.parse(x) : Number.NaN
}

// Room above and below the values, as a share of their range, so the line
// never runs along the plot's edge.
const PAD = 0.1

// `levels`: the count of named steps a value is one of (a
// confidence, Very low to High), each value its step's index. The range is
// then every step, whatever the values, so a move from one step to the
// next looks as big as it is, not the plot's whole height.
export function chartLayout(
  points: readonly LineChartPoint[],
  target?: number,
  mark?: LineChartMark,
  levels?: number,
): ChartLayout {
  const values = points.map((point) => point.y)
  const all = target === undefined ? values : [...values, target]
  let min = levels ? 0 : Math.min(...all)
  let max = levels ? levels - 1 : Math.max(...all)
  // One value (or all the same): a band around it, so the line sits mid-plot.
  const spread = max - min || Math.abs(max) || 1
  min -= spread * PAD
  max += spread * PAD
  const height = (y: number) => (max - y) / (max - min)

  const times = points.map((point) => along(point.x))
  const timed = times.every(Number.isFinite) && times.length > 1 && times.at(-1)! !== times[0]
  const first = timed ? Math.min(...times) : 0
  const span = timed ? Math.max(...times) - first : points.length - 1
  const across = (index: number) => (span === 0 ? 0.5 : ((timed ? times[index] : index) - first) / span)

  let markIndex: number | undefined
  if (points.length > 0 && mark) {
    if (mark === 'last') markIndex = points.length - 1
    else {
      const pick = mark === 'min' ? Math.min(...values) : Math.max(...values)
      // The latest of equal values: the one that's still true.
      markIndex = values.lastIndexOf(pick)
    }
  }

  return {
    places: points.map((point, index) => ({ x: across(index), y: height(point.y) })),
    domain: { min, max },
    targetY: target === undefined ? undefined : height(target),
    markIndex,
    levelYs: levels ? Array.from({ length: levels }, (_, index) => height(index)) : undefined,
  }
}

// A line that holds each value until the next point, then steps to it:
// for values that change on a day and stay (a confidence), not drift.
// Places in, polyline places out.
export function steppedPlaces(places: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  return places.flatMap((place, index) => (index === 0 ? [place] : [{ x: place.x, y: places[index - 1].y }, place]))
}

export type SeriesLayout = {
  /** Each series' places, in the order given, each in its points' order. */
  places: { x: number; y: number }[][]
  domain: { min: number; max: number }
  targetY?: number
  /** Each mark's place across the plot, 0…1, in the order given. NaN for one with no place on it. */
  marks: number[]
}

// Several series on one plot (MultiLineChart): one y range over all their
// values and the target, and one x range over all their points, so a
// series that starts later starts further right. When an x isn't a time
// or a number, each series' points are evenly spaced over the longest's.
//
// `marks`: the x of things that happened on the same dates (ChartLanes).
// They join the x range, never the y range, so one before the first point
// or after the last widens the plot to hold it. A mark has a place only
// where the points sit by their own x: over named points it's NaN.
export function seriesLayout(
  series: readonly (readonly LineChartPoint[])[],
  target?: number,
  marks: readonly LineChartPoint['x'][] = [],
): SeriesLayout {
  const shared = chartLayout(series.flat(), target)
  const { min, max } = shared.domain
  const height = (y: number) => (max - y) / (max - min)
  const times = series.flat().map((point) => along(point.x))
  const dated = times.length > 0 && times.every(Number.isFinite)
  const markTimes = marks.map((x) => (dated ? along(x) : Number.NaN))
  const range = [...times, ...markTimes.filter(Number.isFinite)]
  const timed = dated && new Set(range).size > 1
  const first = Math.min(...range)
  const span = Math.max(...range) - first
  const longest = Math.max(...series.map((points) => points.length - 1))
  const across = (x: LineChartPoint['x'], index: number) => {
    if (timed) return (along(x) - first) / span
    return longest === 0 ? 0.5 : index / longest
  }
  return {
    places: series.map((points) => points.map((point, index) => ({ x: across(point.x, index), y: height(point.y) }))),
    domain: shared.domain,
    targetY: shared.targetY,
    // Everything on one day: the marks are mid-plot, with the point.
    marks: markTimes.map((time) => (Number.isFinite(time) && !timed ? 0.5 : (time - first) / span)),
  }
}

export type StackedLayout = {
  /** Each x's place across the plot, 0…1. */
  across: number[]
  /** Each band's top and bottom edge at each x, as fractions from the plot's top, bottom band first. */
  bands: { top: number[]; bottom: number[] }[]
  /** Each x's total. */
  totals: number[]
  domain: { min: 0; max: number }
}

// Amounts stacked from zero (StackedAreaChart): every band shares
// `xs`, a band's bottom is the sum of the bands below it and its top adds
// its own value, so the top band's top is the total. The range is 0 to the
// largest total with room above only. `values` are already cleaned: one per
// x, 0 or more. x is placed as seriesLayout places it.
export function stackedLayout(xs: readonly LineChartPoint['x'][], values: readonly (readonly number[])[]): StackedLayout {
  const totals = xs.map((_, i) => values.reduce((sum, band) => sum + (band[i] ?? 0), 0))
  const max = (Math.max(0, ...totals) || 1) * (1 + PAD)
  const height = (y: number) => (max - y) / max
  const times = xs.map(along)
  const timed = times.every(Number.isFinite) && new Set(times).size > 1
  const first = timed ? Math.min(...times) : 0
  const span = timed ? Math.max(...times) - first : xs.length - 1
  const across = xs.map((_, i) => (span === 0 ? 0.5 : ((timed ? times[i] : i) - first) / span))
  const below = xs.map(() => 0)
  const bands = values.map((band) => {
    const bottom = below.map(height)
    xs.forEach((_, i) => {
      below[i] += band[i] ?? 0
    })
    return { top: below.map(height), bottom }
  })
  return { across, bands, totals, domain: { min: 0, max } }
}

export type LabelPlaces = {
  /** The target's label: at which end of its line, and over or under it. */
  target: { side: 'left' | 'right'; below: boolean }
  /** The marked point's value: under the dot rather than over it. */
  markBelow: boolean
}

// A caption's line at its tallest density, and the room between a dot and
// its value, in px.
const LABEL_PX = 20
const GAP_PX = 4
const DOT_PX = 10

// Where LineChart's two words go so neither leaves the plot nor covers the
// other. Each sits over its line or dot, under it where there's no room
// above (a lowest point's value under it, over it where there's no room
// below). The target's label is at the line's right end, unless the
// marked dot and its value reach its height: then it goes to the end away
// from the dot. `height` is the plot's in px; places are fractions of it.
export function labelPlaces({
  height,
  targetY,
  dot,
  markBelow: wantBelow,
}: {
  height: number
  targetY?: number
  dot?: { x: number; y: number }
  markBelow: boolean
}): LabelPlaces {
  let markBelow = wantBelow
  if (dot) {
    const roomAbove = dot.y * height >= LABEL_PX + GAP_PX
    const roomBelow = (1 - dot.y) * height >= LABEL_PX + GAP_PX
    if (markBelow && !roomBelow && roomAbove) markBelow = false
    else if (!markBelow && !roomAbove && roomBelow) markBelow = true
  }
  if (targetY === undefined) return { target: { side: 'right', below: false }, markBelow }

  const lineAt = targetY * height
  const below = lineAt < LABEL_PX && height - lineAt >= LABEL_PX
  const targetSpan = below ? [lineAt, lineAt + LABEL_PX] : [lineAt - LABEL_PX, lineAt]
  let side: 'left' | 'right' = 'right'
  if (dot) {
    const at = dot.y * height
    const word = markBelow ? [at + GAP_PX, at + GAP_PX + LABEL_PX] : [at - GAP_PX - LABEL_PX, at - GAP_PX]
    const markSpan = [Math.min(word[0], at - DOT_PX / 2), Math.max(word[1], at + DOT_PX / 2)]
    const meet = markSpan[0] < targetSpan[1] && targetSpan[0] < markSpan[1]
    if (meet && dot.x > 0.5) side = 'left'
  }
  return { target: { side, below }, markBelow }
}

// Reading a chart point by point (ChartReader): the stop nearest a place
// across the plot (`at`, 0…1, from a pointer or a finger), and the stop a
// key moves to. `ats` are the stops' places, in order along the plot.
export function nearestStop(ats: readonly number[], at: number): number {
  return ats.reduce((best, place, i) => (Math.abs(place - at) < Math.abs(ats[best] - at) ? i : best), 0)
}

// The marks a click at `at` reads in a lane (ChartLanes): the one nearest,
// and any other whose dot touches that one's at the width drawn, so two on
// one day are read together. `ats` are the lane's marks' places and `at`
// the click's, all 0…1; `width` is the lane's and `size` a dot's, in px.
// Their indexes, in the order given.
export function marksNear(ats: readonly number[], at: number, width: number, size: number): { nearest: number; near: number[] } {
  if (ats.length === 0) return { nearest: -1, near: [] }
  const nearest = nearestStop(ats, at)
  const near = ats.flatMap((place, i) => (i === nearest || Math.abs(place - ats[nearest]) * width < size ? [i] : []))
  return { nearest, near }
}

// Left and Right step by one, held at the ends; from nothing read, Right
// starts at the first stop and Left at the last. Home and End go to the
// ends, Escape reads nothing. Any other key is not the reader's: undefined.
export function stepStop(current: number | null, key: string, count: number): number | null | undefined {
  const last = count - 1
  switch (key) {
    case 'ArrowRight':
      return current === null ? 0 : Math.min(last, current + 1)
    case 'ArrowLeft':
      return current === null ? last : Math.max(0, current - 1)
    case 'Home':
      return 0
    case 'End':
      return last
    case 'Escape':
      return null
    default:
      return undefined
  }
}
