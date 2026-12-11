// Reading a chart point by point, shared by LineChart, MultiLineChart and
// StackedAreaChart: laid over the plot, the chart's one Tab stop. A
// pointer reads the nearest stop as it moves and leaving puts it away; a
// finger reads where it touches, follows a drag and stays where it lifts;
// Left and Right step a stop at a time, Home and End go to the ends, and
// Escape (or leaving focus) puts it away. The chart hides its own mark
// while a stop is read (`onIndex`).
//
// What's read shows as a rule at the stop, a dot on each line there and a
// plate beside it, on the point's right (its left past 60% of the plot):
// the stop's label, then each row, a swatch and a name when there are
// several. A screen reader hears the same, politely, as the stop changes.
import { useId, type KeyboardEvent, type PointerEvent } from 'react'
import { cn } from 'cn'
import { nearestStop, stepStop } from '@/lib/line-chart-layout'

export type ChartReaderRow = {
  /** The row's name, when the chart has several: "Assets". */
  label?: string
  /** The value as shown: `formatY`'s. */
  value: string
  /** The dot's height on the plot (0…1 from the top), if the row has one. */
  y?: number
  /** The dot's and the swatch's colour, a background class: `bg-info-text`. */
  dot?: string
}

export type ChartReaderStop = {
  /** Its place across the plot, 0…1. */
  at: number
  /** Its x as shown: `formatX`'s. */
  label: string
  rows: ChartReaderRow[]
}

const percent = (fraction: number) => `${fraction * 100}%`

export function ChartReader({
  label,
  stops,
  height,
  index,
  onIndex,
}: {
  /** The chart's name, for the reader's own. */
  label: string
  /** Every stop, in order along the plot. */
  stops: readonly ChartReaderStop[]
  /** The plot's height in px. */
  height: number
  index: number | null
  onIndex: (index: number | null) => void
}) {
  const hintId = useId()
  const read = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    onIndex(
      nearestStop(
        stops.map((stop) => stop.at),
        (event.clientX - box.left) / box.width,
      ),
    )
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Escape with nothing read is someone else's (a dialog's).
    if (event.key === 'Escape' && index === null) return
    const next = stepStop(index, event.key, stops.length)
    if (next === undefined) return
    event.preventDefault()
    onIndex(next)
  }
  const stop = index === null ? undefined : stops[index]
  const several = stop ? stop.rows.length > 1 : false
  const said = stop
    ? `${stop.label}: ${stop.rows.map((row) => (row.label ? `${row.label} ${row.value}` : row.value)).join(', ')}`
    : ''
  const dots = stop ? stop.rows.filter((row) => row.y !== undefined) : []
  // The plate's middle: the dots' middle, kept off the plot's edges.
  const middle = dots.length > 0 ? dots.reduce((sum, row) => sum + row.y!, 0) / dots.length : 0.5
  const plateAt = Math.min(0.7, Math.max(0.3, middle))

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${label}, point by point`}
      aria-describedby={hintId}
      data-slot="chart-reader"
      data-reading={stop ? index : undefined}
      className="absolute inset-x-0 top-0 rounded-sm outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50"
      style={{ height, touchAction: 'pan-y' }}
      onPointerDown={read}
      onPointerMove={(event) => (event.pointerType !== 'touch' || event.buttons > 0 ? read(event) : undefined)}
      onPointerLeave={(event) => event.pointerType === 'mouse' && onIndex(null)}
      onKeyDown={onKeyDown}
      onBlur={() => onIndex(null)}
    >
      <span id={hintId} className="sr-only">
        Left and Right read each point, Home and End the first and last, Escape stops.
      </span>
      <span aria-live="polite" className="sr-only">
        {said}
      </span>
      {stop && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span
            data-slot="chart-reader-rule"
            className="absolute inset-y-0 w-px -translate-x-1/2 bg-muted-foreground"
            style={{ left: percent(stop.at) }}
          />
          {dots.map((row, i) => (
            <span
              key={i}
              data-slot="chart-reader-dot"
              className={cn('absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card', row.dot)}
              style={{ left: percent(stop.at), top: percent(row.y!) }}
            />
          ))}
          <span
            data-slot="chart-reader-plate"
            className={cn(
              'absolute z-10 flex -translate-y-1/2 flex-col gap-0.5 rounded-md bg-card px-2 py-1.5 type-caption whitespace-nowrap tabular-nums',
              'shadow-(--card-shadow) ring-1 ring-border',
              stop.at > 0.6 ? '-ml-3 -translate-x-full' : 'ml-3',
            )}
            style={{ left: percent(stop.at), top: percent(plateAt) }}
          >
            <span className="text-muted-foreground">{stop.label}</span>
            {stop.rows.map((row, i) =>
              several || row.label ? (
                <span key={i} className="flex items-center gap-1.5">
                  {row.dot && <span className={cn('size-2 shrink-0 rounded-full', row.dot)} />}
                  <span className="text-muted-foreground">{row.label}</span>
                  <span className="ml-auto pl-3 font-medium text-foreground">{row.value}</span>
                </span>
              ) : (
                <span key={i} className="font-medium text-foreground">
                  {row.value}
                </span>
              ),
            )}
          </span>
        </div>
      )}
    </div>
  )
}
