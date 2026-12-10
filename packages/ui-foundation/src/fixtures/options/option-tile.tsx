import type { ComponentProps, ReactNode } from 'react'
import { cn } from 'cn'
import type { IconComponent } from '@/components/app/icon-component'

// The options pages' stand-in for OverviewPage's tile: the same box, title
// row and value slot as the shipped tile (overview-page.tsx), with the
// slots open so an option can put something else in them. Not shipped:
// tsconfig.build.json leaves out src/fixtures.

export type OptionTileProps = Omit<ComponentProps<'button'>, 'title'> & {
  title: string
  icon?: IconComponent
  /** What sits under the title row, where the value is. */
  children?: ReactNode
}

export function OptionTile({ title, icon: Icon, children, className, ...rest }: OptionTileProps) {
  return (
    <button
      type="button"
      {...rest}
      data-slot="overview-tile"
      aria-expanded={false}
      className={cn(
        'glow-edge flex w-full min-w-0 flex-col items-start gap-0.5 rounded-lg bg-card px-3 py-2.5 text-left text-card-foreground',
        'shadow-(--card-shadow) ring-1 ring-border outline-none hover:bg-muted',
        'focus-visible:ring-3 focus-visible:ring-ring/50',
        className,
      )}
    >
      <span className="flex min-w-0 max-w-full items-center gap-1.5 type-label text-muted-foreground">
        {Icon && <Icon aria-hidden="true" className="size-4 shrink-0 text-link" />}
        <span className="truncate">{title}</span>
      </span>
      {children}
    </button>
  )
}

/** The page around the tiles: a title and the tiles' grid, beside a 16rem sidebar as MoneyValues draws it. */
export function OptionOverview({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div data-slot="shell-width" className="ml-64 p-6">
      <div className="flex flex-col gap-4">
        <h1 className="type-page-title text-foreground">{title}</h1>
        <ul data-slot="overview-tiles" className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
          {children}
        </ul>
      </div>
    </div>
  )
}

export function OptionItem({ children }: { children: ReactNode }) {
  return <li className="flex min-w-0">{children}</li>
}
