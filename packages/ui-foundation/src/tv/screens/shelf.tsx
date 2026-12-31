import type { ReactNode } from 'react'
import { CardsFrame, type CardsProps } from './cards-frame'

// The row runs through the page's side padding, so cards leave at the
// screen's edge, and has room above and below for a lifted one.
const ROW = '-mx-(--tv-page-pad) flex gap-4 overflow-x-auto overflow-y-hidden px-(--tv-page-pad) py-3 [scrollbar-width:none] *:shrink-0'

/** A titled row of cards that scrolls sideways. */
export function Shelf(props: CardsProps & { title: ReactNode }) {
  return <CardsFrame {...props} className={ROW} isShelf />
}
