// The frame an options page's state sits in: its number and short name,
// a line on what it does, and what the app writes for it, above the
// option drawn with realistic data. The words are paragraphs, not
// headings, so they never join the outline the option itself shows.
import type { ReactNode } from 'react'
import { cn } from 'cn'

export function OptionFrame({
  number,
  name,
  what,
  code,
  recommended = false,
  className,
  children,
}: {
  /** The option's number; 0 is today's look, shown for reference. */
  number: number
  name: string
  what: ReactNode
  code?: string
  recommended?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div className={cn('flex w-full max-w-[72rem] flex-col gap-4 p-6', className)}>
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 type-section-title text-foreground">
          <span className="tabular-nums">{number === 0 ? 'Today' : `Option ${number}`}</span>
          <span aria-hidden="true" className="text-muted-foreground">
            ·
          </span>
          <span>{name}</span>
          {recommended && (
            <span className="rounded-md bg-muted px-2 py-0.5 type-caption text-foreground">Recommended</span>
          )}
        </p>
        <p className="max-w-prose type-body text-muted-foreground">{what}</p>
        {code && (
          <pre className="mt-1 max-w-full overflow-x-auto rounded-md bg-muted px-3 py-2 font-mono text-xs text-foreground">
            {code}
          </pre>
        )}
      </div>
      {children}
    </div>
  )
}
