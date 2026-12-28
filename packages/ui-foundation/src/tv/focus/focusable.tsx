import type { ComponentProps } from 'react'
import { useAccentLoaded } from '@/hooks/use-accent'
import type { AccentChoice } from '@/lib/accents'
import { useFocusable, type UseFocusableOptions } from './hooks'

type FocusableProps = UseFocusableOptions & {
  /** A section accent for this item, the ring on it and what is opened from it. */
  accent?: AccentChoice
} & Omit<ComponentProps<'button'>, keyof UseFocusableOptions>

/** A plain button focus can land on. */
export function Focusable({ id, onSelect, does, actions, current, start, disabled, accent, onClick, onKeyDown, ...props }: FocusableProps) {
  useAccentLoaded(accent)
  const { props: item } = useFocusable({ id, onSelect, does, actions, current, start, disabled })
  return (
    <button
      type="button"
      disabled={disabled}
      data-accent={accent}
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
