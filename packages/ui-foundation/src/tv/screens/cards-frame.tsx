import { Children, useId, useRef, type CSSProperties, type ReactNode } from 'react'
import { FocusGroup } from '../focus'
import { useCardPlace } from './use-card-place'

/** What a Shelf and a CardGrid share. */
export type CardsProps = {
  /** The focus group's key. */
  name: string
  /** Beside the title: where the cards are from, how many. */
  note?: ReactNode
  /** How many there are in all, drawn or not: the focused card's place is then shown ("7 of 125"). */
  total?: number
  /** Focus is within `nearEnd` cards of the last one drawn: time to load more. Called again once more are drawn, if it still is. */
  onNearEnd?: () => void
  /** Default 10. */
  nearEnd?: number
  /** A line in place of the cards when there are none. Without it nothing is drawn then. */
  empty?: string
  children?: ReactNode
}

type CardsFrameProps = CardsProps & { title?: ReactNode; className: string; style?: CSSProperties; isShelf?: boolean }

/** The title line over a block of cards, scrolled to as one. `className` lays the cards out. */
export function CardsFrame({ children, empty, ...props }: CardsFrameProps) {
  if (Children.toArray(children).length > 0) return <Filled {...props}>{children}</Filled>
  if (empty === undefined) return null
  return (
    <div className="flex flex-col gap-1.5">
      <TitleLine title={props.title} note={props.note} />
      <p className="py-2 text-sm text-muted-foreground">{empty}</p>
    </div>
  )
}

function Filled({ name, title, note, total, onNearEnd, nearEnd, className, style, isShelf, children }: Omit<CardsFrameProps, 'empty'>) {
  const group = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const place = useCardPlace(group, { onNearEnd, nearEnd })
  return (
    <FocusGroup ref={group} name={name} block role="group" aria-labelledby={title === undefined ? undefined : titleId} className="flex flex-col gap-1.5">
      <TitleLine titleId={titleId} title={title} note={note} place={total === undefined || place === null ? undefined : `${place} of ${total}`} />
      <div data-tv-shelf={isShelf ? '' : undefined} className={className} style={style}>
        {children}
      </div>
    </FocusGroup>
  )
}

// Stacked and whole on a phone, where the rail leaves too little for one line.
function TitleLine({ titleId, title, note, place }: { titleId?: string; title?: ReactNode; note?: ReactNode; place?: string }) {
  if (title === undefined && note === undefined && place === undefined) return null
  return (
    <div className="flex flex-col items-start md:flex-row md:items-baseline md:gap-3">
      {title !== undefined && (
        <h2 id={titleId} className="max-w-full wrap-break-word text-xl font-semibold md:truncate">
          {title}
        </h2>
      )}
      {note !== undefined && <span className="max-w-full wrap-break-word text-sm md:max-w-none md:shrink-0 text-muted-foreground">{note}</span>}
      {place !== undefined && <span className="shrink-0 text-sm text-muted-foreground tabular-nums">{place}</span>}
    </div>
  )
}
