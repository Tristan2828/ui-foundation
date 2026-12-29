import type { ComponentProps, MouseEvent } from 'react'
import { cn } from 'cn'
import { Focusable, useFocus } from '../focus'
import type { ItemProps } from './item-props'

type MediaItemProps = ItemProps &
  Pick<ComponentProps<'button'>, 'className' | 'children'> & {
    /** Its group's current one. */
    current?: boolean
  }

/** The button a MediaCard and a MediaRow are. A right-click runs its `menu` action, if it has one. */
export function MediaItem({ className, current = false, ...props }: MediaItemProps) {
  const { focus } = useFocus()
  const menu = props.actions?.menu
  const onContextMenu = (event: MouseEvent) => {
    if (!menu) return
    event.preventDefault()
    // Focused first, so a menu it opens gives focus back here.
    focus(props.id)
    if (typeof menu === 'function') menu('key')
    else menu.run('key')
  }
  return (
    <Focusable
      {...props}
      current={current}
      aria-current={current ? 'true' : undefined}
      onContextMenu={onContextMenu}
      className={cn('group/media text-left', className)}
    />
  )
}
