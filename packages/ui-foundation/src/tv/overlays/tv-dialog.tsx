import { useId, type ReactNode } from 'react'
import { DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { FocusGroup } from '../focus'
import { TvButton } from '../screens/tv-button'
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
        <TvButton id={`${name}/cancel`} variant="secondary" start does={cancelLabel} onSelect={onClose}>
          {cancelLabel}
        </TvButton>
        {actions.map((action) => (
          <TvButton
            key={action.key}
            id={`${name}/action/${action.key}`}
            variant={action.tone === 'danger' ? 'danger' : 'primary'}
            does={action.label}
            onSelect={() => {
              action.onSelect()
              onClose()
            }}
          >
            {action.label}
          </TvButton>
        ))}
      </FocusGroup>
    </Overlay>
  )
}
