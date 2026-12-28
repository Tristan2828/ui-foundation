import { useContext, useState, type ReactNode } from 'react'
import { cn } from 'cn'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { AccentContext } from '@/hooks/use-accent'
import { accentAt } from '@/lib/accents'
import { FocusGroup } from '../focus'
import { useFocusContext } from '../focus/focus-context'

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
 *
 * It wears the section accent of the item it was opened from, else of the
 * element it is written in. A page's own needs nothing.
 */
export function Overlay({ name, onClose, backDoes, className, children }: OverlayProps) {
  const { engine } = useFocusContext()
  const around = useContext(AccentContext)
  const [accent] = useState(() => accentAt(engine.focusedElement()) ?? around)
  return (
    <AccentContext value={accent}>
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
    </AccentContext>
  )
}
