// A value on a horizontal scale with named marks: a reading against its
// thresholds (a temperature against the points where something starts), a
// price against a target, a level against its limits.
//
// Drawn, all decoration to a screen reader: the track in `muted`, the band
// (an optional span of the scale, such as the range to be in) as an outline
// in `primary`, the pin in `foreground` with its value over it, and a tick
// in `muted-foreground` with a label under each mark: its value, and its
// name under that. Labels that would collide drop to their value alone,
// and so does every label when the scale is under 480px wide (its own
// width, so a narrow card drops them too); a value that would still
// overlap the one before it is left out, its tick kept.
//
// Read: one `role="meter"` named by `label`, its value in words with the
// marks either side ("66°F, between 65°F Target and 70°F Limit"). A
// meter's children are presentational, so the marks (and the band) are a
// visually hidden list beside it, not inside it. No value (`null`) draws
// no pin and is an image named "<label>: <emptyText>", since a meter must
// have a value.
import { useLayoutEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { labelsToDrop, labelsToHide, markWords, marksInOrder, scaleFraction, scaleValueText, type MarkedScaleMark } from './marked-scale-layout'

export type { MarkedScaleMark } from './marked-scale-layout'

export type MarkedScaleProps = {
  /** The scale's low end. */
  min: number
  /** The scale's high end. */
  max: number
  /** The value. Past an end, the pin stops at that end and the words say the value as it is. `null` draws no pin. */
  value: number | null
  /**
   * A span of the scale drawn as an outline, such as the range to be in.
   * `label` names it in the hidden list ("Target range"); it defaults to
   * "Band".
   */
  band?: { low: number; high: number; label?: string }
  /** The named marks, in any order. A mark outside min…max isn't drawn. */
  marks?: readonly MarkedScaleMark[]
  /** The scale's accessible name ("Soil temperature"). */
  label: string
  /** A value in words, for the pin, the marks and what a screen reader hears ("66°F"). Defaults to the number in the reader's locale. */
  format?: (value: number) => string
  /** What no value reads as. Defaults to "No value". */
  emptyText?: string
  className?: string
}

const defaultFormat = (value: number) => value.toLocaleString()

const percent = (fraction: number) => `${fraction * 100}%`

// A label at `fraction` of the row, shifted left by the same fraction of
// its own width: centred mid-scale, inside the box at both ends.
const atFraction = (fraction: number) => ({ left: percent(fraction), transform: `translateX(${-fraction * 100}%)` })

const LABEL = 'flex flex-col items-center whitespace-nowrap type-caption'

/** How a mark's label shows: value and name, value alone, or not at all (too close even as a value). */
type LabelLook = 'full' | 'value' | 'none'

// The box's width and each label's width, full and as its value alone, as
// any of them changes; the labels are measured in a hidden copy that
// always shows their names. Until measured, every label is full.
function useLabelLooks(fractions: readonly number[], words: readonly string[]) {
  const boxRef = useRef<HTMLDivElement>(null)
  const ghostRef = useRef<HTMLDivElement>(null)
  const [looks, setLooks] = useState<LabelLook[] | null>(null)
  // One string, so new arrays with the same marks measure nothing again.
  const key = JSON.stringify([fractions, words])
  useLayoutEffect(() => {
    const box = boxRef.current
    const ghost = ghostRef.current
    if (!box || !ghost) return
    const [at] = JSON.parse(key) as [number[], string[]]
    const measure = () => {
      const labels = Array.from(ghost.children, (child) => child as HTMLElement)
      const width = box.clientWidth
      const drop = labelsToDrop(
        at.map((fraction, i) => ({ fraction, width: labels[i]?.offsetWidth ?? 0 })),
        width,
      )
      const hide = labelsToHide(
        at.map((fraction, i) => ({
          fraction,
          width: drop[i] ? ((labels[i]?.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0) : (labels[i]?.offsetWidth ?? 0),
        })),
        width,
      )
      const next = at.map((_, i): LabelLook => (hide[i] ? 'none' : drop[i] ? 'value' : 'full'))
      setLooks((current) => (current && current.join() === next.join() ? current : next))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(box)
    return () => observer.disconnect()
  }, [key])
  return { boxRef, ghostRef, looks }
}

/**
 * A value on a scale with named marks, a band and a pin.
 *
 * ```tsx
 * <MarkedScale
 *   label="Room temperature"
 *   min={10}
 *   max={30}
 *   value={21.5}
 *   band={{ low: 19, high: 23, label: 'Comfortable' }}
 *   marks={[{ value: 16, label: 'Heating on' }, { value: 26, label: 'Cooling on' }]}
 *   format={(c) => `${c}°C`}
 * />
 * ```
 */
export function MarkedScale({
  min,
  max,
  value,
  band,
  marks = [],
  label,
  format = defaultFormat,
  emptyText = 'No value',
  className,
}: MarkedScaleProps) {
  const ordered = marksInOrder(marks, min, max)
  const fractions = ordered.map((mark) => scaleFraction(mark.value, min, max))
  const { boxRef, ghostRef, looks } = useLabelLooks(
    fractions,
    ordered.map((mark) => markWords(mark, format)),
  )
  const hasValue = value !== null && Number.isFinite(value)
  const pin = hasValue ? scaleFraction(value, min, max) : null
  const bandLow = band ? scaleFraction(Math.min(band.low, band.high), min, max) : 0
  const bandHigh = band ? scaleFraction(Math.max(band.low, band.high), min, max) : 0
  const look = (i: number): LabelLook => looks?.[i] ?? 'full'
  const anyName = ordered.some((_, i) => look(i) === 'full')

  const meter = hasValue
    ? {
        role: 'meter',
        'aria-valuemin': min,
        'aria-valuemax': max,
        'aria-valuenow': Math.min(max, Math.max(min, value)),
        'aria-valuetext': scaleValueText(value, ordered, format),
      }
    : { role: 'img' }

  return (
    <div data-slot="marked-scale" className={cn('@container/marked-scale w-full min-w-0', className)}>
      <div
        ref={boxRef}
        {...meter}
        aria-label={hasValue ? label : `${label}: ${emptyText}`}
        data-slot="marked-scale-meter"
        data-empty={hasValue ? undefined : true}
        className="relative"
      >
        <div aria-hidden="true">
          <div data-slot="marked-scale-reading" className="relative h-5">
            {pin !== null && (
              <span
                className="absolute top-0 type-caption font-semibold whitespace-nowrap text-foreground tabular-nums"
                style={atFraction(pin)}
              >
                {format(value!)}
              </span>
            )}
          </div>
          <div className="relative flex h-6 items-center">
            <div data-slot="marked-scale-track" className="absolute inset-x-0 h-2 rounded-full bg-muted" />
            {band && (
              <div
                data-slot="marked-scale-band"
                className="absolute h-4 rounded-full border-2 border-primary"
                style={{ left: percent(bandLow), width: percent(bandHigh - bandLow) }}
              />
            )}
            {pin !== null && (
              <div
                data-slot="marked-scale-pin"
                className="absolute h-6 w-1 rounded-full bg-foreground"
                style={atFraction(pin)}
              />
            )}
          </div>
          {ordered.length > 0 && (
            <>
              <div className="relative h-2">
                {fractions.map((fraction, i) => (
                  <div
                    key={i}
                    data-slot="marked-scale-tick"
                    className="absolute top-0 h-2 w-px -translate-x-1/2 bg-muted-foreground"
                    style={{ left: percent(fraction) }}
                  />
                ))}
              </div>
              <div
                data-slot="marked-scale-labels"
                className={cn('relative mt-0.5 h-5', anyName && 'h-10 @max-[480px]/marked-scale:h-5')}
              >
                {ordered.map((mark, i) => look(i) !== 'none' && (
                  <span
                    key={i}
                    data-slot="marked-scale-label"
                    data-dropped={look(i) === 'value' || undefined}
                    className={cn(LABEL, 'absolute top-0')}
                    style={atFraction(fractions[i]!)}
                  >
                    <span className="text-foreground tabular-nums">{format(mark.value)}</span>
                    {look(i) === 'full' && (
                      <span className="text-muted-foreground @max-[480px]/marked-scale:hidden">{mark.label}</span>
                    )}
                  </span>
                ))}
              </div>
              {/* Every label in full, out of sight, to measure what fits. */}
              <div ref={ghostRef} className="invisible absolute top-0 left-0 flex size-0 overflow-hidden">
                {ordered.map((mark, i) => (
                  <span key={i} className={cn(LABEL, 'shrink-0')}>
                    <span className="tabular-nums">{format(mark.value)}</span>
                    <span>{mark.label}</span>
                  </span>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {(ordered.length > 0 || band) && (
        <ul data-slot="marked-scale-marks" aria-label={`${label}, marks`} className="sr-only">
          {ordered.map((mark, i) => (
            <li key={i}>{markWords(mark, format)}</li>
          ))}
          {band && (
            <li>{`${band.label ?? 'Band'}: ${format(Math.min(band.low, band.high))} to ${format(Math.max(band.low, band.high))}`}</li>
          )}
        </ul>
      )}
    </div>
  )
}
