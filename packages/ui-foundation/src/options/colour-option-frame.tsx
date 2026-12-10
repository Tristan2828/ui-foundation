import type { ReactNode } from 'react'

// The header every colour and mark option page shares: the option's
// number and short name, then one line on what it changes, above the
// option itself. Options pages only: nothing here ships.
export function ColourOptionFrame({
  number,
  name,
  changes,
  children,
}: {
  number: number
  name: string
  changes: ReactNode
  children: ReactNode
}) {
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <header className="flex flex-col gap-1">
        <h1 className="type-page-title text-foreground">
          Option {number}: {name}
        </h1>
        <p className="type-body text-muted-foreground">{changes}</p>
      </header>
      {children}
    </div>
  )
}
