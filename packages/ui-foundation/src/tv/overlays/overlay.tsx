import type { ReactNode } from 'react'
import { cn } from 'cn'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { FocusGroup } from '../focus'

type OverlayProps = {
  /** The trap's key: `useId`'s, so an overlay opened by another never shares it. */
  name: string
  onClose: () => void
  /** A hint bar's words for back. */
  backDoes: string
  className?: string
  children: ReactNode
}

/**
 * A panel over the screen that holds focus while it is mounted. The
 * package's dialog draws it (the backdrop, the title, hiding the page from a
 * screen reader); the focus engine moves focus into it, inside it and back
 * out, so the dialog's own focus handling is off. Mounted only while open:
 * a panel still fading out would still have items focus could be on.
 */
export function Overlay({ name, onClose, backDoes, className, children }: OverlayProps) {
  return (
    <Dialog
      open
      onOpenChange={(open, { event }) => {
        // An Escape the engine took is prevented by now: it may have gone back a page, or only put the mouse away.
        if (!open && !event.defaultPrevented) onClose()
      }}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={false}
        finalFocus={false}
        className={cn('flex max-h-[calc(100dvh-4rem)] w-[34rem] max-w-[calc(100%-4rem)] flex-col sm:max-w-[calc(100%-4rem)]', className)}
      >
        <FocusGroup
          name={name}
          trap
          enter="first"
          onClose={onClose}
          actions={{ back: { does: backDoes, run: onClose } }}
          className="flex min-h-0 flex-col gap-4"
        >
          {children}
        </FocusGroup>
      </DialogContent>
    </Dialog>
  )
}
