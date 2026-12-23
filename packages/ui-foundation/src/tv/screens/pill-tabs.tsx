import { cn } from 'cn'
import { Focusable, FocusGroup } from '../focus'

export type PillTab = { key: string; label: string; count?: number }

type PillTabsProps = {
  /** The focus group's key; a tab's is `<name>:<its key>`. */
  name: string
  tabs: readonly PillTab[]
  value: string
  onChange: (key: string) => void
}

/** A row of tabs. A chooses the focused one; moving along them changes nothing. */
export function PillTabs({ name, tabs, value, onChange }: PillTabsProps) {
  return (
    <FocusGroup name={name} enter="current" role="tablist" className="flex flex-wrap gap-3">
      {tabs.map(({ key, label, count }) => {
        const chosen = key === value
        return (
          <Focusable
            key={key}
            id={`${name}:${key}`}
            role="tab"
            aria-selected={chosen}
            current={chosen}
            does="Choose"
            onSelect={() => {
              if (!chosen) onChange(key)
            }}
            className={cn(
              'shrink-0 rounded-lg px-5 py-2 text-base tabular-nums',
              chosen
                ? 'bg-primary font-semibold text-primary-foreground'
                : 'bg-secondary font-medium text-secondary-foreground input-mouse:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_10%)]',
            )}
          >
            {count === undefined ? label : `${label} · ${count}`}
          </Focusable>
        )
      })}
    </FocusGroup>
  )
}
