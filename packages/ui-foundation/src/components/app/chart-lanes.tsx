// What happened on a chart's dates, in lanes under its plot (MultiLineChart's
// `lanes`): a row per kind of thing, its name above it, each thing a mark
// at its own date's place across the plot. Under the lanes, a line says
// what the picked mark was and links to it.
//
// - A lane is as wide as the plot, so a mark's place across one is its
//   place across the other. That's why its label is above it, not beside.
// - A click or a tap anywhere in a lane reads the mark nearest to it, with
//   any other in that lane whose dot touches that one's: two on one day are
//   read together. The lane is the target; a dot is too small for a finger.
//   Nothing is read on hover.
// - By keys the marks are one toolbar with one Tab stop: Left and Right go
//   through every lane's in date order, Home and End to the ends, each read
//   as it takes focus. It stays read when focus leaves, so Tab goes on to
//   its link; Escape in either puts it away and focus back on the mark.
// - The lanes own their states apart from the chart's: labels over
//   skeletons while loading, an error at the lanes' height, empty rows with
//   the empty message. The lines stay drawn in all of them.
import { useId, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import { cn } from 'cn'
import type { ChartLane, PlacedMark } from '@/components/app/chart-lanes-marks'
import { ChartError } from '@/components/app/chart-states'
import { CHART_TONE_TEXT } from '@/components/app/chart-tones'
import type { RetryHandler } from '@/components/app/error-kinds'
import { FACT_LINK_CLASS } from '@/components/app/fact-link-class'
import type { AppError } from '@/api/contracts'
import { Skeleton } from '@/components/ui/skeleton'
import { marksNear, stepStop } from '@/lib/line-chart-layout'

const percent = (fraction: number) => `${fraction * 100}%`

// The parts every state shares, so none is taller than another.
const LANE = 'flex min-w-0 flex-col border-t border-border pt-1 pointer-coarse:min-h-11'
const LANE_LABEL = 'type-caption text-muted-foreground'
const LANE_ROW = 'relative h-6'
const READING = 'min-w-0 rounded-md border border-dashed border-border px-2 py-1.5 type-body wrap-break-word text-muted-foreground'

/** A mark's glyph, an <svg> in currentColor as the series are, in a card-coloured ring that keeps two close ones apart. */
function MarkGlyph({ lane, isRead }: { lane: ChartLane; isRead?: boolean }) {
  const square = lane.shape === 'square'
  return (
    <span
      className={cn(
        'pointer-events-none block size-3 bg-card ring-2 ring-card',
        square ? 'rounded-xs' : 'rounded-full',
        isRead && 'outline-2 outline-offset-2 outline-foreground',
      )}
    >
      <svg viewBox="0 0 12 12" aria-hidden="true" className={cn('size-full', CHART_TONE_TEXT[lane.tone ?? 'muted'])}>
        {square ? <rect width="12" height="12" rx="2" className="fill-current" /> : <circle cx="6" cy="6" r="6" className="fill-current" />}
      </svg>
    </span>
  )
}

const MARK = 'absolute top-1/2 -translate-x-1/2 -translate-y-1/2'

export function ChartLaneRows({
  label,
  rows,
  marks,
  isLoading,
  error,
  onRetry,
  emptyMessage = 'No marks yet',
  readable,
}: {
  /** The chart's name. */
  label: string
  rows: readonly ChartLane[]
  /** Every lane's marks, from `placeMarks`. */
  marks: readonly PlacedMark[]
  isLoading: boolean
  error: AppError | null
  onRetry?: RetryHandler
  emptyMessage?: string
  readable: boolean
}) {
  const ids = useId()
  // The keys of the marks being read, and of the one that is the Tab stop.
  const [reading, setReading] = useState<readonly string[]>([])
  const [stopKey, setStopKey] = useState<string | null>(null)
  const buttons = useRef(new Map<string, HTMLButtonElement>())
  // Focus the code moves itself: the mover has set what's read.
  const isMoving = useRef(false)

  if (error) {
    return (
      <div className="grid min-w-0 *:col-start-1 *:row-start-1">
        {/* The lanes' own height, held by unseen ones, at any density. */}
        <div aria-hidden="true" className="invisible flex flex-col gap-1.5">
          <div>
            {rows.map((_, i) => (
              <div key={i} className={LANE}>
                <span className={LANE_LABEL}>&nbsp;</span>
                <div className={LANE_ROW} />
              </div>
            ))}
          </div>
          {readable && <div className={READING}>&nbsp;</div>}
        </div>
        <ChartError slot="chart-lanes" error={error} onRetry={onRetry} height={0} />
      </div>
    )
  }
  if (isLoading) {
    return (
      <div data-slot="chart-lanes" data-state="loading" aria-busy="true" className="flex min-w-0 flex-col gap-1.5">
        <span className="sr-only">Loading {label}, marks</span>
        <div>
          {rows.map((row, i) => (
            <div key={i} className={LANE}>
              <span className={LANE_LABEL}>{row.label}</span>
              <Skeleton className="h-6 w-full" />
            </div>
          ))}
        </div>
        {/* The reading line's room, so nothing below moves when the marks arrive. */}
        {readable && (
          <div aria-hidden="true" className={cn(READING, 'invisible')}>
            &nbsp;
          </div>
        )}
      </div>
    )
  }

  const drawn = marks.filter((one) => Number.isFinite(one.at))
  const state = marks.length === 0 ? 'empty' : 'success'
  if (!readable) {
    return (
      <div data-slot="chart-lanes" data-state={state} aria-hidden="true" className="min-w-0">
        {rows.map((row, lane) => (
          <div key={lane} data-slot="chart-lane" className={LANE}>
            <span className={LANE_LABEL}>{row.label}</span>
            <div data-slot="chart-lane-row" className={LANE_ROW}>
              {drawn
                .filter((one) => one.lane === lane)
                .map((one) => (
                  <span key={one.key} data-slot="chart-lane-mark" className={MARK} style={{ left: percent(one.at) }}>
                    <MarkGlyph lane={row} />
                  </span>
                ))}
            </div>
          </div>
        ))}
      </div>
    )
  }

  const read = drawn.filter((one) => reading.includes(one.key))
  const stop = drawn.find((one) => one.key === stopKey) ?? drawn[0]

  const moveTo = (key: string, keys: readonly string[]) => {
    setStopKey(key)
    setReading(keys)
    isMoving.current = true
    buttons.current.get(key)?.focus({ preventScroll: true })
    isMoving.current = false
  }
  const onLaneClick = (event: MouseEvent<HTMLDivElement>, lane: number) => {
    const here = drawn.filter((one) => one.lane === lane)
    if (here.length === 0) return
    // Enter, Space or a screen reader's press has no place of its own: it's the button's mark.
    const pressed = event.detail === 0 ? here.find((one) => buttons.current.get(one.key)?.contains(event.target as Node)) : undefined
    if (pressed) return moveTo(pressed.key, [pressed.key])
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width === 0) return
    const { nearest, near } = marksNear(
      here.map((one) => one.at),
      (event.clientX - box.left) / box.width,
      box.width,
      buttons.current.get(here[0].key)?.offsetWidth ?? 12,
    )
    moveTo(
      here[nearest].key,
      near.map((i) => here[i].key),
    )
  }
  const onMarksKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' || event.ctrlKey || event.metaKey || event.altKey) return
    const next = stepStop(drawn.indexOf(stop), event.key, drawn.length)
    if (next === undefined || next === null) return
    event.preventDefault()
    moveTo(drawn[next].key, [drawn[next].key])
  }
  const onMarkFocus = (event: FocusEvent<HTMLButtonElement>, key: string) => {
    // A pointer's focus is read by its click; a mark already read stays as it is, with any read beside it.
    if (isMoving.current || reading.includes(key) || !event.currentTarget.matches(':focus-visible')) return
    setStopKey(key)
    setReading([key])
  }
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Escape with nothing read is someone else's (a dialog's).
    if (event.key !== 'Escape' || read.length === 0) return
    event.preventDefault()
    event.stopPropagation()
    moveTo(stop.key, [])
  }

  return (
    <div data-slot="chart-lanes" data-state={state} className="flex min-w-0 flex-col gap-1.5" onKeyDown={onKeyDown}>
      <div
        role={drawn.length > 0 ? 'toolbar' : 'group'}
        aria-label={`${label}, marks`}
        aria-describedby={drawn.length > 0 ? `${ids}-hint` : undefined}
        onKeyDown={onMarksKeyDown}
      >
        {rows.map((row, lane) => (
          <div
            key={lane}
            role="group"
            aria-labelledby={`${ids}-${lane}`}
            data-slot="chart-lane"
            className={cn(LANE, drawn.some((one) => one.lane === lane) && 'cursor-pointer')}
            onClick={(event) => onLaneClick(event, lane)}
          >
            <span id={`${ids}-${lane}`} className={LANE_LABEL}>
              {row.label}
            </span>
            <div data-slot="chart-lane-row" className={LANE_ROW}>
              {drawn
                .filter((one) => one.lane === lane)
                .map((one) => {
                  const isRead = reading.includes(one.key)
                  return (
                    <button
                      key={one.key}
                      ref={(element) => {
                        if (element) buttons.current.set(one.key, element)
                        else buttons.current.delete(one.key)
                      }}
                      type="button"
                      data-slot="chart-lane-mark"
                      aria-label={`${one.when}: ${one.mark.title}`}
                      aria-pressed={isRead}
                      tabIndex={one === stop ? 0 : -1}
                      onFocus={(event) => onMarkFocus(event, one.key)}
                      className={cn(
                        MARK,
                        'cursor-pointer outline-none focus-visible:ring-5 focus-visible:ring-ring/50',
                        row.shape === 'square' ? 'rounded-xs' : 'rounded-full',
                        isRead && 'z-10',
                      )}
                      style={{ left: percent(one.at) }}
                    >
                      <MarkGlyph lane={row} isRead={isRead} />
                    </button>
                  )
                })}
            </div>
          </div>
        ))}
      </div>
      {drawn.length > 0 && (
        <span id={`${ids}-hint`} className="sr-only">
          Left and Right read each mark, Home and End the first and last, Escape puts it away.
        </span>
      )}
      {/* Marks over named points have no place: the hidden table has them, and there's nothing here to read. */}
      {(drawn.length > 0 || marks.length === 0) && (
        <div data-slot="chart-lanes-reading" aria-live="polite" className={READING}>
          {marks.length === 0
            ? emptyMessage
            : read.length === 0
              ? 'Click or tap a mark to read it.'
              : read.map((one) => (
                  <p key={one.key} className={cn(one.mark.to !== undefined && 'pointer-coarse:py-3.5')}>
                    <span className="font-medium text-foreground tabular-nums">{one.when}</span> · {one.laneLabel} ·{' '}
                    {one.mark.to !== undefined ? (
                      <Link to={one.mark.to} className={cn(FACT_LINK_CLASS, 'pointer-coarse:py-3.5')}>
                        {one.mark.title}
                      </Link>
                    ) : (
                      <span className="text-foreground">{one.mark.title}</span>
                    )}
                    {one.mark.detail && <> · {one.mark.detail}</>}
                  </p>
                ))}
        </div>
      )}
    </div>
  )
}

/** Every mark for a screen reader, a row each. No links: a hidden one would take focus unseen. */
export function ChartLanesTable({ label, marks }: { label: string; marks: readonly PlacedMark[] }) {
  return (
    <div className="sr-only">
      <table>
        <caption>{label}, marks</caption>
        <thead>
          <tr>
            <th scope="col">When</th>
            <th scope="col">What kind</th>
            <th scope="col">What</th>
          </tr>
        </thead>
        <tbody>
          {marks.map((one) => (
            <tr key={one.key}>
              <th scope="row">{one.when}</th>
              <td>{one.laneLabel}</td>
              <td>{one.mark.detail ? `${one.mark.title}: ${one.mark.detail}` : one.mark.title}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
