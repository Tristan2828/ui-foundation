// A record's key numbers in a row (EntityView's `strip`): each a small
// muted label over its value in the section title's size, side by side
// and wrapping onto a second line when the page is narrow. A <dl>, so a
// screen reader reads each label with its value. The values are the
// screen's own markup, formatted as its cells are (a count, a date, a
// badge), and an empty one reads as `emptyLabel` (a dash), never a blank.
//
// `icon` (record page standard 5.2): the concept's icon at 13px
// before the label's word, in the label's muted tone, from the app's icon
// vocabulary (a `CalendarIcon` for a date, `HashIcon` for a count). The
// word stays: the icon is decorative.
//
// As wide as its numbers (record standard 2A): the box hugs them
// (`width="content"`, the default) instead of running the page's width
// into empty space, and wraps them inside the page when it's narrow.
// `width="full"` keeps the box across the page.
//
// Nothing moves on hover or focus: an inline <EditableValue> as a
// stat's value keeps its pencil's room at rest here (KeepPencilRoomContext),
// as a table cell's does. Its room opening on hover moved the values after
// it along and wrapped a nearly full row, so the hovered value slid out
// from under the mouse and a click opened the next one.
//
// A value's extras, as a rail fact's: `info`, a few words
// behind an info button after the value (a tooltip on hover and keyboard
// focus, a line under the value on a touch screen, read with the value by
// a screen reader), and `action`, a small button under the value. Both
// are there at rest, so hovering moves nothing. `info` isn't `hint`:
// a stat's `hint` was already its caption line ("of 12").
//
// A value edited in place takes `edit` (an `inPlace` preset), as a rail
// fact does: KeyStats draws the inline EditableValue and, when it's
// empty, `emptyLabel` inside it. `value` is the figure as formatted (a
// count, `formatMoney(x)`, a date) with nothing around it: the strip sets
// the type and the tabular figures.
//
// `loading`: the labels, each with a bar where its value goes, while the
// strip's own query is out, never the empty dash. KeyStatsSkeleton is the
// strip's box before even the labels are known (EntityView's loading
// skeleton, `stripFigures`), the same height as a loaded strip.
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Skeleton } from '@/components/ui/skeleton'
import type { EditInPlace } from './edit-in-place'
import { EditableValue } from './editable-value'
import { EmptyText } from './empty-value'
import { EMPTY_DASH } from '@/lib/empty-value'
import type { IconComponent } from './icon-component'
import type { EntityViewFactAction } from './entity-view-facts'
import { FactAction, FactHint } from './fact-extras'
import { KeepPencilRoomContext } from './keep-pencil-room'

export type KeyStat = {
  label: string
  /**
   * The figure, formatted as its cell is (`formatMoney(x)`, a date, a
   * count), with nothing around it. With `edit`, defaults to the edit's
   * own `shown`.
   */
  value?: ReactNode
  /** Editable in place, as a rail fact is (`inPlace.number`, `inPlace.date`): drawn inline. */
  edit?: EditInPlace
  /** A few words under the value ("of 12", "since May"), in caption type. */
  hint?: ReactNode
  /** The concept's icon, drawn at 13px before the label (decorative: the label still says it). */
  icon?: IconComponent
  /**
   * A few words on the value, behind an info button after it: a
   * tooltip on hover and keyboard focus, a line under the value on a touch
   * screen. A screen reader reads it with the value.
   */
  info?: string
  /** A small button under the value, as a rail fact's `action`. */
  action?: EntityViewFactAction
}

/** A strip value's action: the same shape as a rail fact's. */
export type KeyStatAction = EntityViewFactAction

export type KeyStatsProps = {
  stats: readonly KeyStat[]
  /** What an empty value reads as. Defaults to a dash, read as "Not set". */
  emptyLabel?: string
  /** `content` (the default): as wide as its numbers. `full`: across the page. */
  width?: 'content' | 'full'
  /** The strip's own query is out: the labels, with a bar for each value. */
  loading?: boolean
  className?: string
}

const BOX_CLASS = 'flex flex-wrap gap-x-8 gap-y-3 rounded-lg border border-border bg-card px-4 py-3 text-card-foreground'
const VALUE_CLASS = 'type-section-title tabular-nums break-words text-foreground'

// A value's bar, on a line of the value's own height.
function ValueBar() {
  return (
    <span className="flex items-center">
      <span aria-hidden="true" className="w-0 overflow-hidden">
        &nbsp;
      </span>
      <Skeleton className="h-4 w-12" />
    </span>
  )
}

/** The strip's box while the record loads: `figures` labels and values as bars, a loaded strip's height. */
export function KeyStatsSkeleton({ figures, className }: { figures: number; className?: string }) {
  return (
    <div data-slot="key-stats" data-state="loading" className={cn(BOX_CLASS, 'w-fit max-w-full', className)}>
      {Array.from({ length: figures }, (_, at) => (
        <div key={at} className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center type-caption">
            <span aria-hidden="true" className="w-0 overflow-hidden">
              &nbsp;
            </span>
            <Skeleton className="h-3 w-14" />
          </span>
          <span className={VALUE_CLASS}>
            <ValueBar />
          </span>
        </div>
      ))}
    </div>
  )
}

const isEmpty = (value: ReactNode) => value === null || value === undefined || value === false || value === ''

export function KeyStats({ stats, emptyLabel = EMPTY_DASH, width = 'content', loading = false, className }: KeyStatsProps) {
  const shown = (stat: KeyStat) => {
    if (loading)
      return (
        <>
          <ValueBar />
          <span className="sr-only">Loading</span>
        </>
      )
    const value = stat.value !== undefined ? stat.value : stat.edit?.shown
    const plain = isEmpty(value) ? <EmptyText text={emptyLabel} className="type-body text-muted-foreground" /> : value
    return stat.edit ? (
      <EditableValue label={stat.label} edit={stat.edit} layout="inline">
        {plain}
      </EditableValue>
    ) : (
      plain
    )
  }
  return (
    <KeepPencilRoomContext.Provider value>
      <dl
        data-slot="key-stats"
        data-width={width}
        data-state={loading ? 'loading' : undefined}
        aria-busy={loading || undefined}
        className={cn(
          BOX_CLASS,
          width === 'content' && 'w-fit max-w-full',
          className,
        )}
      >
        {stats.map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="flex min-w-0 flex-col gap-0.5">
              <dt className={cn('type-caption text-muted-foreground', Icon && 'inline-flex items-center gap-1')}>
                {Icon && <Icon aria-hidden="true" className="size-3.25 shrink-0" />}
                {stat.label}
              </dt>
              <dd className={VALUE_CLASS}>
                {stat.info ? (
                  <span className="inline-flex max-w-full flex-wrap items-center gap-x-1">
                    <span className="min-w-0 max-w-full">{shown(stat)}</span>
                    <FactHint label={stat.label} hint={stat.info} />
                  </span>
                ) : (
                  shown(stat)
                )}
              </dd>
              {!loading && stat.hint && <dd className="type-caption text-muted-foreground">{stat.hint}</dd>}
              {!loading && stat.action && (
                <dd data-slot="key-stats-action" className="mt-1">
                  <FactAction action={stat.action} />
                </dd>
              )}
            </div>
          )
        })}
      </dl>
    </KeepPencilRoomContext.Provider>
  )
}
