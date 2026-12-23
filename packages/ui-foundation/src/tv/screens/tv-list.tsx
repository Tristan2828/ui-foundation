import type { ReactNode } from 'react'
import { FocusGroup, type Enter } from '../focus'

type TvListProps = {
  /** The focus group's key. */
  name: string
  /** Where focus lands on entering: `remembered` (default), `current` for a list of sections, `first`. */
  enter?: Enter
  children: ReactNode
}

/** A column of TvRows or MediaRows. */
export function TvList({ name, enter, children }: TvListProps) {
  return (
    <FocusGroup name={name} enter={enter} className="flex flex-col gap-2.5">
      {children}
    </FocusGroup>
  )
}
