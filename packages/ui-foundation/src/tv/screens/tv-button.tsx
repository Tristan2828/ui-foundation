import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Focusable } from '../focus'
import type { ItemProps } from './item-props'

const VARIANTS = {
  primary: 'bg-primary font-semibold text-primary-foreground input-mouse:hover:bg-primary/80',
  secondary: 'bg-secondary font-medium text-secondary-foreground input-mouse:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_10%)]',
  danger: 'bg-destructive font-semibold text-destructive-foreground input-mouse:hover:bg-destructive/90',
}

type TvButtonProps = ItemProps & {
  variant: keyof typeof VARIANTS
  /** Where a group with `enter="first"` starts. */
  start?: boolean
  children: ReactNode
}

/** A button at couch size. */
export function TvButton({ variant, children, ...item }: TvButtonProps) {
  return (
    <Focusable
      {...item}
      className={cn('inline-flex shrink-0 items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-lg whitespace-nowrap [&_svg]:size-5', VARIANTS[variant])}
    >
      {children}
    </Focusable>
  )
}
