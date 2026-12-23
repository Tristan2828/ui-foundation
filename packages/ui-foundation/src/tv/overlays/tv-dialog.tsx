import { useId, type ReactNode } from 'react'
import { cn } from 'cn'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Focusable, FocusGroup } from '../focus'
import { Overlay } from './overlay'

export type TvDialogAction = {
  /** Unique in the dialog. */
  key: string
  label: string
  tone?: 'danger'
  onSelect: () => void
}

export type TvDialogProps = {
  open: boolean
  onClose: () => void
  title: string
  /** What it is asking, in a line or two. */
  children: ReactNode
  actions: TvDialogAction[]
  /** Default "Cancel". */
  cancelLabel?: string
}

const BUTTON =
  'inline-flex h-[var(--control-height,--spacing(9))] shrink-0 items-center justify-center rounded-lg px-6 text-sm font-semibold whitespace-nowrap input-mouse:hover:opacity-90'

/**
 * A question over the screen. It opens on Cancel, its first button, so a
 * stray press does nothing, and back cancels. An action runs its
 * `onSelect`, then `onClose`.
 */
export function TvDialog({ open, ...props }: TvDialogProps) {
  return open ? <OpenDialog {...props} /> : null
}

function OpenDialog({ onClose, title, children, actions, cancelLabel = 'Cancel' }: Omit<TvDialogProps, 'open'>) {
  const name = useId()
  return (
    <Overlay name={name} onClose={onClose} backDoes={cancelLabel} className="p-6">
      <DialogTitle className="text-lg leading-snug font-semibold">{title}</DialogTitle>
      <DialogDescription render={<div />} className="min-h-0 overflow-y-auto">
        {children}
      </DialogDescription>
      <FocusGroup name={`${name}/actions`} enter="first" className="mt-2 flex flex-wrap gap-4">
        <Focusable id={`${name}/cancel`} start does={cancelLabel} onSelect={onClose} className={cn(BUTTON, 'bg-secondary text-secondary-foreground')}>
          {cancelLabel}
        </Focusable>
        {actions.map((action) => (
          <Focusable
            key={action.key}
            id={`${name}/action/${action.key}`}
            does={action.label}
            onSelect={() => {
              action.onSelect()
              onClose()
            }}
            className={cn(
              BUTTON,
              action.tone === 'danger' ? 'bg-destructive text-destructive-foreground' : 'bg-primary text-primary-foreground',
            )}
          >
            {action.label}
          </Focusable>
        ))}
      </FocusGroup>
    </Overlay>
  )
}
