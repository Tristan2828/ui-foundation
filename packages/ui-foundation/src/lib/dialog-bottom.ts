// The room an open dialog takes at the window's bottom, as
// `--dialog-bottom` on <html>: a phone's toasts sit above it (ui/sonner.tsx),
// so none lies over a dialog's buttons.
//
// - A sheet from the bottom (a confirm on a phone) takes its whole height:
//   the toast sits over the dimmed page above it.
// - One too tall for a toast to fit above it (a form, the whole screen on a
//   phone) takes the room of its bar of buttons, at the bottom.
// - One that stands clear of the bottom takes none.
//
// With one dialog over another, the one on top counts.

/** The bars that hold a dialog's buttons: DialogFooter, and FormDialog's own. */
const BAR = '[data-slot="dialog-footer"], [data-slot="form-dialog-bar"]'

/** The room a toast needs, its gaps from the window's edge and the dialog included: three lines and a button. */
const TOAST_ROOM = 128

export type DialogEdges = {
  /** The window's height. */
  window: number
  /** The dialog's top and bottom edges, down from the window's top. */
  top: number
  bottom: number
  /** The top edge of its bar of buttons, if it has one. */
  bar?: number
}

/** How far up from the window's bottom a toast must start to leave the dialog's buttons clear. */
export function dialogBottom({ window: height, top, bottom, bar }: DialogEdges): number {
  if (height - bottom >= TOAST_ROOM) return 0
  if (top >= TOAST_ROOM) return Math.round(height - top)
  return bar === undefined ? 0 : Math.max(0, Math.round(height - bar))
}

const open = new Set<HTMLElement>()

// The last in the page is the one on top: each opens after, or inside, the one under it.
function onTop(): HTMLElement | undefined {
  return [...open].reduce<HTMLElement | undefined>(
    (top, element) => (top && !(top.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING) ? top : element),
    undefined,
  )
}

function publish() {
  const root = document.documentElement
  const dialog = onTop()
  const box = dialog?.getBoundingClientRect()
  const room =
    dialog && box
      ? dialogBottom({
          window: window.innerHeight,
          top: box.top,
          bottom: box.bottom,
          bar: [...dialog.querySelectorAll(BAR)].at(-1)?.getBoundingClientRect().top,
        })
      : 0
  if (room > 0) root.style.setProperty('--dialog-bottom', `${room}px`)
  else root.style.removeProperty('--dialog-bottom')
}

/** An open dialog's popup, for as long as it's in the page. Returns its release. */
export function holdDialogBottom(popup: HTMLElement): () => void {
  open.add(popup)
  publish()
  // Its size changes with what's in it, and its place as it slides in.
  const resized = new ResizeObserver(publish)
  resized.observe(popup)
  for (const bar of popup.querySelectorAll(BAR)) resized.observe(bar)
  popup.addEventListener('animationend', publish)
  window.addEventListener('resize', publish)
  return () => {
    resized.disconnect()
    popup.removeEventListener('animationend', publish)
    window.removeEventListener('resize', publish)
    open.delete(popup)
    publish()
  }
}
