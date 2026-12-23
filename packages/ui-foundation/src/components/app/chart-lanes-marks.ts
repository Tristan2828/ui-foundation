// What a chart's lanes are given, and their marks as one list in date
// order (the arrow keys' order and the hidden table's), React-free.
import type { To } from 'react-router'
import type { ChartQueryProps } from '@/components/app/chart-states'
import type { ChartTone } from '@/components/app/chart-tones'
import type { LineChartPoint } from '@/lib/line-chart-layout'

export type ChartLaneMark = {
  /** When, on the chart's own x: a day, a timestamp or a number. */
  x: LineChartPoint['x']
  /** The date as shown, when `formatX(x)` would claim too much ("Nov 2026"). */
  when?: string
  title: string
  detail?: string
  /** The record it came from: its title links there where the mark is read. */
  to?: To
}

export type ChartLane = {
  /** The row's name: "Promotions". */
  label: string
  marks: readonly ChartLaneMark[]
  /** Defaults to `muted`. */
  tone?: ChartTone
  /** `square` sets one lane apart by more than its colour. Defaults to `dot`. */
  shape?: 'dot' | 'square'
}

export type ChartLanes = ChartQueryProps & {
  /** The rows, top to bottom. Keep them, with their labels, while the marks load. */
  rows: readonly ChartLane[]
  /** Where a mark is read, when no lane has one. Defaults to "No marks yet". */
  emptyMessage?: string
}

export type PlacedMark = {
  /** The same mark's across a refetch, so what's read stays read. */
  key: string
  /** Its lane's index. */
  lane: number
  laneLabel: string
  /** Its place across the plot, 0…1; NaN when it has none. */
  at: number
  /** Its date as shown. */
  when: string
  mark: ChartLaneMark
}

/** Every lane's marks with their places (`ats`, lane by lane), in date order, a day's in the lanes' order; ones with no place last. */
export function placeMarks(
  rows: readonly ChartLane[],
  ats: readonly number[],
  formatX: (x: LineChartPoint['x']) => string,
): PlacedMark[] {
  const seen = new Map<string, number>()
  const flat = rows.flatMap((row, lane) => row.marks.map((mark) => ({ row, lane, mark })))
  const placed = flat.map(({ row, lane, mark }, index) => {
    const name = `${lane}|${mark.x}|${mark.title}`
    const again = seen.get(name) ?? 0
    seen.set(name, again + 1)
    return { key: `${name}|${again}`, lane, laneLabel: row.label, at: ats[index], when: mark.when ?? formatX(mark.x), mark }
  })
  const order = (one: PlacedMark) => (Number.isFinite(one.at) ? one.at : 2)
  return placed.sort((a, b) => order(a) - order(b))
}
