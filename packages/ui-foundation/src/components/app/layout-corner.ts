// Where the page's client coordinates (getBoundingClientRect, a caret's
// coords) put the corner of the window that `position: fixed` and the
// visual viewport's offsets are measured from (the layout viewport's).
//
// Most browsers measure both from the same corner, so it's 0, 0. Safari on
// iOS 27 measures client coordinates from the visible area instead: with
// the keyboard up and the page scrolled under it, a fixed element at
// `top: 0` reports its top `visualViewport.offsetTop` above the screen.
// Code that mixes the two (a bar pinned to the keyboard, a menu kept above
// it) subtracts this corner to turn a client position into the fixed one.
//
// Measured with a marker of its own on <body>, outside every transformed
// element, so a transformed ancestor's offset isn't mistaken for it.

let marker: HTMLSpanElement | null = null

/** The fixed layout's top left corner in client coordinates (0, 0 except on iOS 27 with the page scrolled). */
export function layoutCorner(): { top: number; left: number } {
  if (typeof document === 'undefined' || !document.body) return { top: 0, left: 0 }
  if (!marker || !marker.isConnected) {
    marker = document.createElement('span')
    marker.setAttribute('aria-hidden', 'true')
    marker.dataset.slot = 'layout-corner'
    marker.style.cssText = 'position:fixed;top:0;left:0;width:0;height:0;pointer-events:none;visibility:hidden'
    document.body.append(marker)
  }
  const box = marker.getBoundingClientRect()
  return { top: box.top, left: box.left }
}
