import type { ReactNode } from 'react'
import { cn } from 'cn'

const TONES = {
  plain: 'bg-background/90 font-medium text-foreground',
  primary: 'bg-primary font-semibold text-primary-foreground',
}

type MediaBadgeProps = {
  /** `primary` for the one that says where to go next. Default `plain`, which text in a MediaCard's corner gets by itself. */
  tone?: keyof typeof TONES
  children: ReactNode
}

/** The badge in a MediaCard's corner. Small where the card's shape says so (`--tv-landscape-badge`, `--tv-portrait-badge`). */
export function MediaBadge({ tone = 'plain', children }: MediaBadgeProps) {
  return (
    <span data-tv-badge="" className={cn('block rounded-md px-2 py-0.5 text-xs tabular-nums', TONES[tone])}>
      {children}
    </span>
  )
}
