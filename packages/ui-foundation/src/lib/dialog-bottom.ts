// The room an open dialog or sheet (ui/dialog.tsx, ui/sheet.tsx) takes at
// the window's bottom, as `--dialog-bottom` on <html>: a phone's toasts sit
// above it (ui/sonner.tsx), so none lies over its buttons.
//
// - A sheet from the bottom (a `Sheet`, a confirm on a phone) takes its
//   whole height: the toast sits over the dimmed page above it.
// - One too tall for a toast to fit above it (a form, the whole screen on a
//   phone) takes the room of its bar of buttons, at the bottom.
// - One that stands clear of the bottom takes none, and so does a closed
//   sheet kept mounted (`keepMounted`).
//
// With one dialog over another, the one on top counts.

import type { Ref, RefCallback } from 'react'

/** The bars that hold a dialog's buttons: DialogFooter, FormDialog's own, and SheetFooter. */
const BAR = '[data-slot="dialog-footer"], [data-slot="form-dialog-bar"], [data-slot="sheet-footer"]'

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

const mounted = new Set<HTMLElement>()

// The last in the page is the one on top: each opens after, or inside, the
// one under it. Base UI marks one kept mounted while closed `hidden`.
function onTop(): HTMLElement | undefined {
  return [...mounted].filter((element) => !element.hidden).reduce<HTMLElement | undefined>(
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

// What moves a popup or its bar: a dialog slides in by an animation, a
// sheet by a transition, and a sheet's bar can be in what scrolls.
const MOVES = ['animationend', 'transitionend', 'scroll'] as const

/** A dialog's popup, for as long as it's in the page. Returns its release. */
function holdDialogBottom(popup: HTMLElement): () => void {
  mounted.add(popup)
  publish()
  // Its size changes with what's in it.
  const resized = new ResizeObserver(publish)
  resized.observe(popup)
  for (const bar of popup.querySelectorAll(BAR)) resized.observe(bar)
  // Opened, closed, and let go from where its slide starts.
  const changed = new MutationObserver(publish)
  changed.observe(popup, { attributeFilter: ['hidden', 'data-starting-style'] })
  // Capture: a scroll inside it doesn't bubble.
  for (const move of MOVES) popup.addEventListener(move, publish, { capture: true, passive: true })
  window.addEventListener('resize', publish)
  return () => {
    resized.disconnect()
    changed.disconnect()
    for (const move of MOVES) popup.removeEventListener(move, publish, { capture: true })
    window.removeEventListener('resize', publish)
    mounted.delete(popup)
    publish()
  }
}

/** A popup's ref callback that says what room it takes, for as long as it's open; `ref` is the caller's own, kept. */
export function dialogBottomRef(ref: Ref<HTMLDivElement> | undefined): RefCallback<HTMLDivElement> {
  return (popup) => {
    if (!popup) return
    const release = holdDialogBottom(popup)
    const theirs = typeof ref === 'function' ? ref(popup) : undefined
    if (ref && typeof ref !== 'function') ref.current = popup
    return () => {
      release()
      if (typeof theirs === 'function') theirs()
      else if (typeof ref === 'function') ref(null)
      else if (ref) ref.current = null
    }
  }
}
