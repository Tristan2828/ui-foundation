// A record's status as an icon, a colour and its word (record
// standard 5B), the same in a table's cell, a record's header and a
// select's options. Every status an app has sorts into one of eight kinds,
// and the kind decides the icon and the colour; the word is the status's
// own ("As needed", "On hold"), so nothing needs learning and the kind
// still reads without colour, by its icon's shape.
//
//   active     In use or under way now            a ring with a dot    success text
//   next       Picked to start next               a ring with an arrow a gold (status-next text)
//   planned    Not started yet: an idea, queued   a dashed ring        info text
//   again      Finished before, queued again      a loop arrow         a purple (status-again text)
//   paused     Started, then held; expected back  a ring with bars     warning text
//   done       Finished as meant                  a ring with a tick   a teal (status-done text)
//   ended      Stopped without finishing          a ring with a slash  a plum (status-ended text)
//   attention  Overdue, failing or blocked        a warning triangle   destructive text
//
// The icons are one map, STATUS_KIND_ICONS (lib/status-kinds.ts): changing one there
// changes it everywhere. A screen can pass its own `icon` for one place.
// Colours are the *-text tokens only, so the
// word clears 4.5:1 and the icon 3:1 on the page and on a card in both
// themes (the fixtures' axe and glyph checks measure every kind).
//
// `iconOnly` draws the icon alone, for a column narrower than the words or
// a phone: the word is a tooltip on hover and keyboard focus (the mark
// takes focus) and is read by a screen reader. StatusIcon is the icon by
// itself, for a group heading or a menu whose own words name the status;
// StatusLegend names the kinds a board or an overview shows as icons.
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  STATUS_KINDS,
  STATUS_KIND_ICONS,
  STATUS_KIND_LABELS,
  STATUS_KIND_TONES,
  type StatusKind,
} from '@/lib/status-kinds'
import type { IconComponent } from './icon-component'

export type StatusMarkProps = {
  kind: StatusKind
  /** The status's own word ("As needed"). Defaults to the kind's (STATUS_KIND_LABELS). */
  children?: ReactNode
  /** This place's own icon, in place of the kind's. */
  icon?: IconComponent
  /**
   * The icon alone, for a narrow column or a phone: the word shows in a
   * tooltip on hover and keyboard focus, and a screen reader reads it.
   * Where marks show without words, a StatusLegend near them names the kinds.
   */
  iconOnly?: boolean
  className?: string
}

/**
 * A status as its kind's icon and colour with its word: a `<span>`, so it
 * goes wherever a badge did (a cell, EntityView's `badges`, an
 * OptionSelect's `render`). The icon is decorative; the word says it.
 */
export function StatusMark({ kind, children, icon, iconOnly, className }: StatusMarkProps) {
  const Icon = icon ?? STATUS_KIND_ICONS[kind]
  const word = children ?? STATUS_KIND_LABELS[kind]
  if (iconOnly) {
    return (
      <Tooltip>
        <TooltipTrigger
          render={
            <span
              data-kind={kind}
              data-icon-only=""
              tabIndex={0}
              className={cn(
                'inline-flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                STATUS_KIND_TONES[kind],
                className,
              )}
            />
          }
        >
          <Icon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="sr-only">{word}</span>
        </TooltipTrigger>
        <TooltipContent>{word}</TooltipContent>
      </Tooltip>
    )
  }
  return (
    <span
      data-slot="status-mark"
      data-kind={kind}
      className={cn('inline-flex min-w-0 items-center gap-1.5 type-label whitespace-nowrap', STATUS_KIND_TONES[kind], className)}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      <span className="min-w-0 truncate">{word}</span>
    </span>
  )
}

export type StatusIconProps = {
  kind: StatusKind
  /**
   * Its name, where nothing beside it says the status: the icon is then an
   * image with this name. Without one it's decorative (aria-hidden), for a
   * group heading or a menu item whose words name it.
   */
  label?: string
  className?: string
}

/** A status kind's icon in its colour, as StatusMark draws it, without the word. */
export function StatusIcon({ kind, label, className }: StatusIconProps) {
  const Icon = STATUS_KIND_ICONS[kind]
  const named = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true as const }
  return (
    <Icon
      data-slot="status-icon"
      data-kind={kind}
      {...named}
      className={cn('size-3.5 shrink-0', STATUS_KIND_TONES[kind], className)}
    />
  )
}

export type StatusLegendProps = {
  /** The kinds the screen shows, in the order to list them. Defaults to all eight (STATUS_KINDS). */
  kinds?: readonly StatusKind[]
  /** A kind's word here, in place of its own (STATUS_KIND_LABELS). */
  labels?: Partial<Record<StatusKind, string>>
  /** The list's name for a screen reader. Defaults to "Status key". */
  'aria-label'?: string
  className?: string
}

/**
 * A key to the status kinds, each its icon and word: beside a board or an
 * overview whose marks show as icons alone.
 */
export function StatusLegend({ kinds = STATUS_KINDS, labels, 'aria-label': ariaLabel, className }: StatusLegendProps) {
  return (
    <ul
      data-slot="status-legend"
      aria-label={ariaLabel ?? 'Status key'}
      className={cn('flex flex-wrap items-center gap-x-4 gap-y-1', className)}
    >
      {kinds.map((kind) => (
        <li key={kind}>
          <StatusMark kind={kind}>{labels?.[kind]}</StatusMark>
        </li>
      ))}
    </ul>
  )
}
