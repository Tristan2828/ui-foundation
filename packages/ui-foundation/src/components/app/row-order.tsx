// A row's order buttons, for any list an app draws: Up and Down beside the
// row from md up, and on a phone one ⋯ button whose menu holds Move Up and
// Move Down (and the row's other actions, `menuItems`). ListEditor's rows
// use it, and so does WidgetLayoutSheet; a settings table's rows or a list
// edited in place can too.
//
// Up and Down keep the focus on the button pressed, so pressing it again
// moves the row on: at either end the button is disabled but stays
// focusable (`aria-disabled`), and after a move that re-orders the rows
// the focus goes back to it. A polite live region says where the row went
// ("link 1, 1 of 3"); `announce={false}` when the list says it itself.
//
// A row with actions of its own puts them first in the ⋯ menu
// (`menuItemsBefore`), and that ⋯ then shows at every width, after the
// buttons. A row that reads as text has no buttons at all (`menuOnly`):
// one ⋯ at every width, 44px on a phone.
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ArrowDownIcon, ArrowUpIcon, EllipsisIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export type RowOrderProps = {
  /** The row's place in the list. */
  index: number
  /** How many rows the list has. */
  count: number
  /** How the buttons name the row: "Move link 2 up", "Actions for link 2". */
  name: string
  /** Moves the row from `from` to `to` (one place up or down). */
  onMove: (from: number, to: number) => void
  /** The buttons can't be used (a change is saving); they keep the focus. */
  disabled?: boolean
  /** More buttons after Up and Down, beside the row from md up (ListEditor's Duplicate and Remove). */
  buttons?: ReactNode
  /** More items in the phone's ⋯ menu, after Move Up and Move Down (DropdownMenuItem, a separator). */
  menuItems?: ReactNode
  /**
   * The row's own actions, first in the ⋯ menu, then a separator and Move
   * Up (DropdownMenuItem, or a DropdownMenuGroup with its label). The ⋯
   * then shows at every width, after the buttons from md up.
   */
  menuItemsBefore?: ReactNode
  /** One ⋯ at every width and no buttons (`buttons` isn't drawn): for rows that read as text. Below md the ⋯ is 44px. */
  menuOnly?: boolean
  /** `false`: Up and Down at every width, no ⋯ menu (a sheet that has the room). */
  phoneMenu?: boolean
  /** `false`: no live region of its own, when the list announces a move itself. */
  announce?: boolean
  /** The `data-slot` names of the buttons' group and the ⋯ button, for a list that has its own (ListEditor's `list-editor-row-buttons`). */
  slots?: { buttons?: string; menu?: string }
  className?: string
}

export function RowOrder({
  index,
  count,
  name,
  onMove,
  disabled = false,
  buttons,
  menuItems,
  menuItemsBefore,
  menuOnly = false,
  phoneMenu = true,
  announce = true,
  slots,
  className,
}: RowOrderProps) {
  const up = useRef<HTMLButtonElement>(null)
  const down = useRef<HTMLButtonElement>(null)
  // The button a move came from, to have the focus again once the rows
  // are re-ordered (moving a row's element can take the focus off it).
  const moved = useRef<'up' | 'down' | null>(null)
  const region = useRef<HTMLSpanElement>(null)
  const first = index === 0
  const last = index === count - 1

  useLayoutEffect(() => {
    const from = moved.current
    if (from === null) return
    moved.current = null
    const button = from === 'up' ? up.current : down.current
    if (button && document.activeElement !== button) button.focus()
    if (region.current) region.current.textContent = `${name}, ${index + 1} of ${count}`
  })

  const move = (by: -1 | 1) => {
    const to = index + by
    if (disabled || to < 0 || to >= count) return
    moved.current = by === -1 ? 'up' : 'down'
    onMove(index, to)
  }

  const hasMenu = phoneMenu || menuOnly || menuItemsBefore != null
  // The ⋯ shows beside the buttons from md up when it holds more than they do.
  const menuEverywhere = menuOnly || menuItemsBefore != null

  return (
    <>
      {!menuOnly && (
        <div data-slot={slots?.buttons ?? 'row-order'} className={cn('flex items-start gap-1', phoneMenu && 'max-md:hidden', className)}>
          <Button
            ref={up}
            type="button"
            variant="ghost"
            size="icon-sm"
            data-move="-1"
            aria-label={`Move ${name} up`}
            disabled={disabled || first}
            focusableWhenDisabled
            onClick={() => move(-1)}
          >
            <ArrowUpIcon aria-hidden="true" />
          </Button>
          <Button
            ref={down}
            type="button"
            variant="ghost"
            size="icon-sm"
            data-move="1"
            aria-label={`Move ${name} down`}
            disabled={disabled || last}
            focusableWhenDisabled
            onClick={() => move(1)}
          >
            <ArrowDownIcon aria-hidden="true" />
          </Button>
          {buttons}
        </div>
      )}
      {hasMenu && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={`Actions for ${name}`}
                title="Actions"
                disabled={disabled}
                focusableWhenDisabled
                data-slot={slots?.menu ?? 'row-order-menu'}
                className={cn(!menuEverywhere && 'md:hidden', menuOnly && 'max-md:size-11')}
              />
            }
          >
            <EllipsisIcon aria-hidden="true" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-max min-w-44">
            {menuItemsBefore != null && (
              <>
                {menuItemsBefore}
                <DropdownMenuSeparator />
              </>
            )}
            <DropdownMenuItem disabled={first} onClick={() => move(-1)}>
              <ArrowUpIcon aria-hidden="true" />
              Move Up
            </DropdownMenuItem>
            <DropdownMenuItem disabled={last} onClick={() => move(1)}>
              <ArrowDownIcon aria-hidden="true" />
              Move Down
            </DropdownMenuItem>
            {menuItems}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {announce && (
        <span ref={region} aria-live="polite" className="sr-only" />
      )}
    </>
  )
}
