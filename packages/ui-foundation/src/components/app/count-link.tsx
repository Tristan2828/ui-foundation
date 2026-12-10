// A count linking to the related records (cell pattern 20): how many
// records of another entity point at this row, as a link to that entity's
// list filtered to them (`/tasks?project=7`, the query string
// useTableUrlState reads).
//
// - Underlined at rest: a bare number doesn't look like it goes anywhere.
//   Foreground, not text-link: --link is for written text.
// - Zero is a plain 0, not a link (a list of nothing is a dead end) and
//   not an em dash (zero is a value).
// - The accessible name is the count, then `label`, so every row's link is
//   distinct ("3 open tasks in Kitchen remodel") and still starts with
//   what it shows. `label` can be its two forms, or a function of the
//   count, so no cell writes `count === 1 ? … : …`.
// - On a touch screen the digit alone is too small a target, so an
//   invisible box at least 24px square (WCAG's minimum target size) is
//   centred on it, inside its cell; the digit and the row don't change.
import { Link, type To } from 'react-router'
import { cn } from 'cn'
import { plural } from '@/lib/plural'

/** A count's words: one string, the forms for one and for many, or a function of the count. */
export type CountLabel = string | { one: string; other: string } | ((count: number) => string)

function labelFor(label: CountLabel, count: number) {
  if (typeof label === 'string') return label
  if (typeof label === 'function') return label(count)
  return plural(count, label.one, label.other)
}

export interface CountLinkProps {
  /** How many related records there are. Count what `to` lists. */
  count: number
  /** The other entity's list, filtered to this row: `/tasks?project=7`. */
  to: To
  /**
   * What's counted and for which row, read after the count: `open tasks in
   * Kitchen remodel`. Give both forms (`{ one: 'open task in Garden',
   * other: 'open tasks in Garden' }`) or a function of the count, and the
   * right one is picked.
   */
  label: CountLabel
  className?: string
}

export function CountLink({ count, to, label, className }: CountLinkProps) {
  if (count === 0) return <span className={cn('tabular-nums', className)}>0</span>
  return (
    <Link
      to={to}
      aria-label={`${count} ${labelFor(label, count)}`}
      data-slot="count-link"
      className={cn(
        'relative rounded-sm tabular-nums text-foreground underline underline-offset-4 outline-none',
        'hover:decoration-2 focus-visible:ring-3 focus-visible:ring-ring/50',
        // The touch target: 24px square at the least, centred on the digit.
        'pointer-coarse:after:absolute pointer-coarse:after:top-1/2 pointer-coarse:after:left-1/2 pointer-coarse:after:size-6',
        'pointer-coarse:after:min-w-full pointer-coarse:after:-translate-x-1/2 pointer-coarse:after:-translate-y-1/2',
        className,
      )}
    >
      {count}
    </Link>
  )
}
