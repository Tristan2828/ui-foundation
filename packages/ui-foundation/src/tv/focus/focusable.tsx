import type { ComponentProps } from 'react'
import { useFocusable, type UseFocusableOptions } from './hooks'

type FocusableProps = UseFocusableOptions & Omit<ComponentProps<'button'>, keyof UseFocusableOptions>

/** A plain button focus can land on. */
export function Focusable({ id, onSelect, does, actions, current, start, disabled, onClick, onKeyDown, ...props }: FocusableProps) {
  const { props: item } = useFocusable({ id, onSelect, does, actions, current, start, disabled })
  return (
    <button
      type="button"
      disabled={disabled}
      {...props}
      {...item}
      onClick={(event) => {
        onClick?.(event)
        item.onClick()
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event)
        item.onKeyDown(event)
      }}
    />
  )
}
