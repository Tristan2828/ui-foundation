// Bringing the focused item into view: its row sideways by just enough, its
// page up or down to the middle, or to the top when all of it fits. `scrollIntoView` is never used: it also
// scrolls the page behind a dialog.

const BLOCK = '[data-focus-block]'
// A block taller than this much of its scroller is not centred; its item is.
const TALLEST_BLOCK = 0.8

const isPageScroller = (el: Element) => el === document.scrollingElement

function scrolls(el: Element, axis: 'x' | 'y'): boolean {
  const room = axis === 'x' ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight
  if (room <= 1) return false
  const style = getComputedStyle(el)
  const overflow = axis === 'x' ? style.overflowX : style.overflowY
  // The page itself scrolls without asking to.
  return overflow === 'auto' || overflow === 'scroll' || (isPageScroller(el) && overflow !== 'hidden' && overflow !== 'clip')
}

function scrollerOf(item: Element, axis: 'x' | 'y', within: Element): Element | null {
  for (let el = item.parentElement; el; el = el.parentElement) {
    if (scrolls(el, axis)) return el
    // Inside a trap, what is behind it stays still.
    if (el === within && within !== document.body) return null
  }
  return null
}

/** A `rem` token's size in pixels. */
export function remToken(name: string, fallback: number): number {
  const style = getComputedStyle(document.documentElement)
  const rem = Number.parseFloat(style.getPropertyValue(name))
  return (Number.isFinite(rem) ? rem : fallback) * (Number.parseFloat(style.fontSize) || 16)
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Scrolls `item`'s row and page so it is in view. `within`: the open trap's element, or the body. */
export function bringIntoView(item: Element, within: Element, smooth: boolean) {
  const behavior: ScrollBehavior = smooth && !reducedMotion() ? 'smooth' : 'auto'

  const row = scrollerOf(item, 'x', within)
  if (row) {
    const pad = remToken('--tv-scroll-pad', 3.75)
    const view = edgesOf(row)
    const rect = item.getBoundingClientRect()
    const before = rect.left - (view.left + pad)
    const after = rect.right - (view.right - pad)
    // With no room for both sides' pad, the item's start wins.
    const by = before < 0 ? before : after > 0 ? Math.min(after, before) : 0
    if (by !== 0) row.scrollTo({ left: row.scrollLeft + by, behavior })
  }

  const page = scrollerOf(item, 'y', within)
  if (page) {
    // Only the room at its foot is past the screen: all there is to see fits, from the top.
    // Asked for even when it is there, since a page can have been scrolled while it was longer.
    const fits = page.scrollHeight - page.clientHeight <= Number.parseFloat(getComputedStyle(page).paddingBottom) + 1
    const view = edgesOf(page)
    const height = view.bottom - view.top
    const block = item.closest(BLOCK)
    const blockRect = block && page.contains(block) && block !== page ? block.getBoundingClientRect() : null
    const rect = blockRect && blockRect.height <= height * TALLEST_BLOCK ? blockRect : item.getBoundingClientRect()
    const toTop = -page.scrollTop
    const to = fits ? toTop : Math.max(toTop, (rect.top + rect.bottom) / 2 - (view.top + view.bottom) / 2)
    const by = to + Math.max(0, overBottom(item) - to - view.bottom)
    if (Math.abs(by) >= 1) page.scrollTo({ top: page.scrollTop + by, behavior })
  }
}

// Where what the item draws past its own box ends (`data-focus-over`: a longer
// title over the gap below), with a little room. It counts only when the
// screen's foot would cut it off.
const OVER_ROOM = 0.5
function overBottom(item: Element): number {
  const over = item.querySelector('[data-focus-over]')?.getBoundingClientRect()
  if (!over || over.bottom <= item.getBoundingClientRect().bottom + 1) return -Infinity
  return over.bottom + OVER_ROOM * (Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16)
}

// The part of the window a scroller shows its content in.
function edgesOf(scroller: Element) {
  if (isPageScroller(scroller)) return { top: 0, left: 0, bottom: scroller.clientHeight, right: scroller.clientWidth }
  const rect = scroller.getBoundingClientRect()
  return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right }
}
