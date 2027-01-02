import type { ReactNode } from 'react'
import { CardsFrame, type CardsProps } from './cards-frame'

type CardGridProps = CardsProps & {
  title?: ReactNode
  /** The narrowest a card gets, a CSS length in `rem`. Default `20rem`. */
  minCard?: string
}

/** Cards in rows that wrap, each as wide as its column. */
export function CardGrid({ minCard = '20rem', ...props }: CardGridProps) {
  return (
    <CardsFrame
      {...props}
      className="grid gap-x-4 gap-y-6 py-3 [--tv-card-width:100%] [--tv-card-focus-lines:var(--tv-grid-focus-title-lines)]"
      style={{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${minCard}), 1fr))` }}
    />
  )
}
