import type { ComponentProps } from 'react'
import type { FocusActions } from './engine'
import { FocusGroupContext } from './focus-context'
import { useGroupHandlers } from './hooks'
import type { Enter } from './rules'

type FocusGroupProps = {
  /** The group's key: what it remembers is kept under it. */
  name: string
  /** Where focus lands on entering: its last item (`remembered`, the default), its `current` one, or its `first`. */
  enter?: Enter
  /** Focus can't leave it while it is drawn, and goes back to where it was when it goes. Needs `onClose`. */
  trap?: boolean
  /** What back does in a trap. */
  onClose?: () => void
  /** The newest toast's Undo can be pressed while this trap is the one on top: a player's. Without it a trap keeps that action too. */
  toastUndo?: boolean
  /** The group back goes to from this one, when nothing in this one took it: a panel's list. */
  backTo?: string
  /** Actions taken while focus is in the group. */
  actions?: FocusActions<string>
  /** Scrolled to as one: a row with its title is centred whole. */
  block?: boolean
} & ComponentProps<'div'>

/** A row, a list, a grid, a dialog: items focus moves among before it leaves for the next group. */
export function FocusGroup({ name, enter = 'remembered', trap = false, onClose, toastUndo, backTo, actions, block = false, ...props }: FocusGroupProps) {
  useGroupHandlers(name, { actions, onClose, toastUndo, backTo })
  return (
    <FocusGroupContext value={name}>
      <div
        {...props}
        data-focus-group={name}
        data-focus-enter={enter}
        data-focus-trap={trap ? '' : undefined}
        data-focus-block={block ? '' : undefined}
      />
    </FocusGroupContext>
  )
}
