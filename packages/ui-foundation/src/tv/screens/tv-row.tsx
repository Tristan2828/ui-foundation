import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Focusable } from '../focus'
import type { ItemProps } from './item-props'

type TvRowProps = ItemProps & {
  title: string
  description?: ReactNode
  /** Text at the right: what a setting is now. */
  value?: ReactNode
  /** On or off, drawn as a switch. A runs `onSelect`, which changes it. */
  checked?: boolean
  tone?: 'danger'
  /** The open one of a list of sections. */
  current?: boolean
}

/** A row of a TvList: a setting, a section, something to do. */
export function TvRow({ title, description, value, checked, tone, current = false, ...item }: TvRowProps) {
  return (
    <Focusable
      {...item}
      current={current}
      role={checked === undefined ? undefined : 'switch'}
      aria-checked={checked}
      aria-current={current ? 'true' : undefined}
      className={cn(
        'flex w-full items-center gap-6 rounded-lg px-5 py-3 text-left input-mouse:hover:bg-accent input-mouse:hover:text-accent-foreground',
        current ? 'bg-accent text-accent-foreground' : 'bg-card text-card-foreground',
      )}
    >
      <span className="block min-w-0 grow">
        <span className={cn('block truncate text-base', current ? 'font-semibold' : 'font-medium', tone === 'danger' && 'text-destructive-text')}>{title}</span>
        {description !== undefined && <span className="block text-sm text-muted-foreground">{description}</span>}
      </span>
      {value !== undefined && <span className="shrink-0 text-base text-muted-foreground">{value}</span>}
      {checked !== undefined && <SwitchLook checked={checked} />}
    </Focusable>
  )
}

// ui/switch's look, on a row that is itself the switch.
function SwitchLook({ checked }: { checked: boolean }) {
  return (
    <span aria-hidden className={cn('flex w-9 shrink-0 rounded-full p-0.5 transition-colors', checked ? 'bg-primary' : 'bg-input dark:bg-input/80')}>
      <span
        className={cn(
          'block size-4 rounded-full bg-background transition-transform motion-reduce:transition-none',
          checked ? 'translate-x-full dark:bg-primary-foreground' : 'dark:bg-foreground',
        )}
      />
    </span>
  )
}
