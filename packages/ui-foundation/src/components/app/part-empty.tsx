// A part with nothing in it yet: the card stays,
// with "Nothing here yet" and one way to start ("Add the first line"), as
// an empty list does. The foundation's Empty at card size: no big
// illustration, a dashed border, the message and one outline button.
//
// `WidgetCard`'s `empty` prop draws this in its body in place of the
// plain `emptyMessage` line; an overview part uses the same component for
// its own `empty`. The button is a link (`to`) or a plain button
// (`onClick`).
//
// `size="line"` is a record section's empty: one quiet line, no box, the
// muted words and the action as an extra-small outline button beside
// them. ErrorState's `size="line"` is the same line for a section that
// failed to load.
import { Link, type To } from 'react-router'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader } from '@/components/ui/empty'

export type PartEmptyAction = { label: string; to: To; onClick?: never } | { label: string; onClick: () => void; to?: never }

export type PartEmptyState = {
  /** What it says. Defaults to "Nothing here yet". */
  text?: string
  /** The one way to start: a link to where the first one is added, or a button that opens it. */
  action?: PartEmptyAction
}

export type PartEmptyProps = PartEmptyState & {
  /** `line` for a record's section: one quiet line, no box. */
  size?: 'default' | 'line'
  className?: string
}

function ActionButton({ action, size }: { action: PartEmptyAction; size: 'sm' | 'xs' }) {
  return action.to !== undefined ? (
    <Button size={size} variant="outline" nativeButton={false} render={<Link to={action.to} />}>
      {action.label}
    </Button>
  ) : (
    <Button size={size} variant="outline" onClick={action.onClick}>
      {action.label}
    </Button>
  )
}

export function PartEmpty({ text = 'Nothing here yet', action, size = 'default', className }: PartEmptyProps) {
  if (size === 'line') {
    return (
      <div
        data-slot="part-empty"
        data-state="empty"
        data-size="line"
        className={cn('flex flex-wrap items-center gap-x-3 gap-y-1', className)}
      >
        <span className="type-body text-muted-foreground">{text}</span>
        {action && <ActionButton action={action} size="xs" />}
      </div>
    )
  }
  return (
    <Empty data-slot="part-empty" data-state="empty" data-size="default" className={cn('gap-3 border p-4', className)}>
      <EmptyHeader>
        <EmptyDescription>{text}</EmptyDescription>
      </EmptyHeader>
      {action && (
        <EmptyContent>
          <ActionButton action={action} size="sm" />
        </EmptyContent>
      )}
    </Empty>
  )
}
