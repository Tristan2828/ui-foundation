import { useEffect, useMemo, useRef } from 'react'

// A focus a game controller moves across a grid of cards, by where the
// cards are drawn, so it works for a wrapping grid at any width and across
// a grouped list's headings. The hook binds no buttons: a screen declares
// its own controls (useControls) and calls `move`, `press` or `restore`
// from its `onAction`. docs/foundation/controls.md "A grid of cards".
//
// The items are the elements marked `data-grid-item="<key>"` (DataTable's
// cards are). The focused one carries `data-grid-focused` until it loses
// focus, so a click elsewhere or a Tab away takes the ring off. The last
// focused key is kept in sessionStorage, so coming back to the screen
// (a route away and back, a reload) can land on it again.
//
// The nearest-item rule is `nearestItem`, a function of rectangles, unit
// tested in tests/use-grid-focus.test.ts.

export type GridDirection = 'up' | 'down' | 'left' | 'right'

/** What the rule reads of an item: its key and where it's drawn. */
export type GridRect = { top: number; bottom: number; left: number; right: number }

export type GridItemBox = { key: string; rect: GridRect }

const middleX = (rect: GridRect) => (rect.left + rect.right) / 2
const middleY = (rect: GridRect) => (rect.top + rect.bottom) / 2

// Sub-pixel layouts put a row's edges a fraction apart.
const SLACK = 1

/**
 * The item nearest `from` in `direction`, or null at an edge. Left and
 * right: items whose vertical middle is within `from`'s top and bottom, on
 * that side, the closest middle. Up and down: items wholly above or below,
 * the nearest row first, then the closest horizontal middle in that row.
 */
export function nearestItem<T extends GridItemBox>(from: GridRect, items: readonly T[], direction: GridDirection): T | null {
  const x = middleX(from)
  if (direction === 'left' || direction === 'right') {
    const side = direction === 'left' ? -1 : 1
    let best: T | null = null
    let bestDistance = Infinity
    for (const item of items) {
      const y = middleY(item.rect)
      if (y < from.top || y > from.bottom) continue
      const distance = (middleX(item.rect) - x) * side
      if (distance <= SLACK) continue
      if (distance < bestDistance) {
        best = item
        bestDistance = distance
      }
    }
    return best
  }
  const gapOf = (rect: GridRect) => (direction === 'up' ? from.top - rect.bottom : rect.top - from.bottom)
  const beyond = items.filter((item) => gapOf(item.rect) >= -SLACK)
  if (beyond.length === 0) return null
  const nearest = beyond.reduce((a, b) => (gapOf(b.rect) < gapOf(a.rect) ? b : a))
  const row = beyond.filter((item) => {
    const y = middleY(item.rect)
    return y >= nearest.rect.top && y <= nearest.rect.bottom
  })
  return row.reduce((a, b) => (Math.abs(middleX(b.rect) - x) < Math.abs(middleX(a.rect) - x) ? b : a))
}

export type UseGridFocusOptions = {
  /** The sessionStorage name the focused key is remembered under (`ui-foundation:grid-focus:<rememberAs>`). */
  rememberAs: string
  /** Where the items are looked for. Default: the whole page. */
  within?: () => Element | null | undefined
}

export type GridFocus = {
  /** With nothing focused, focuses the remembered item (else the first in view) and returns true; otherwise the nearest that way, false at an edge. */
  move: (direction: GridDirection) => boolean
  /** Clicks the focused item's `[data-grid-main]`, else its first link; false with nothing focused or nothing to click. */
  press: () => boolean
  /** The focused item's key, or null. */
  focusedKey: () => string | null
  /** Focuses the remembered item if it's drawn, scrolled to the middle; false otherwise. */
  restore: () => boolean
  /** Drops the remembered key (the screen's view changed). */
  forget: () => void
}

const FOCUSED = 'data-grid-focused'
const STORAGE_PREFIX = 'ui-foundation:grid-focus:'

function readKey(name: string): string | null {
  try {
    return sessionStorage.getItem(name)
  } catch {
    return null
  }
}

function writeKey(name: string, key: string | null) {
  try {
    if (key === null) sessionStorage.removeItem(name)
    else sessionStorage.setItem(name, key)
  } catch {
    // Storage blocked: the focus still moves, it just isn't remembered.
  }
}

function inView(rect: DOMRect) {
  return rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth
}

export function useGridFocus({ rememberAs, within }: UseGridFocusOptions): GridFocus {
  // Read at call time, so a screen may pass a fresh arrow each render.
  const withinRef = useRef(within)
  useEffect(() => {
    withinRef.current = within
  })
  return useMemo(() => {
    const storageName = STORAGE_PREFIX + rememberAs
    const items = (): HTMLElement[] => {
      const root = withinRef.current?.() ?? document.body
      return Array.from(root.querySelectorAll<HTMLElement>('[data-grid-item]')).filter((el) => el.getClientRects().length > 0)
    }
    const focused = (): HTMLElement | null => {
      const root = withinRef.current?.() ?? document.body
      const el = root.querySelector<HTMLElement>(`[data-grid-item][${FOCUSED}]`)
      return el && el.getClientRects().length > 0 ? el : null
    }
    const byKey = (key: string | null) => (key === null ? null : (items().find((el) => el.dataset.gridItem === key) ?? null))

    const focusItem = (el: HTMLElement, block: ScrollLogicalPosition) => {
      for (const other of document.querySelectorAll(`[${FOCUSED}]`)) if (other !== el) other.removeAttribute(FOCUSED)
      el.focus({ preventScroll: true })
      el.setAttribute(FOCUSED, '')
      el.addEventListener(
        'focusout',
        function clear(event) {
          // A focus moving within the item (its own button) leaves it on.
          if (event.relatedTarget instanceof Node && el.contains(event.relatedTarget)) {
            el.addEventListener('focusout', clear, { once: true })
            return
          }
          el.removeAttribute(FOCUSED)
        },
        { once: true },
      )
      el.scrollIntoView({ block, inline: 'nearest' })
      writeKey(storageName, el.dataset.gridItem ?? null)
    }

    const restore = () => {
      const el = byKey(readKey(storageName))
      if (!el) return false
      focusItem(el, 'center')
      return true
    }

    return {
      move(direction) {
        const from = focused()
        if (!from) {
          if (restore()) return true
          const all = items()
          const first = all.find((el) => inView(el.getBoundingClientRect())) ?? all[0]
          if (!first) return false
          focusItem(first, 'nearest')
          return true
        }
        const boxes = items()
          .filter((el) => el !== from)
          .map((el) => ({ key: el.dataset.gridItem ?? '', rect: el.getBoundingClientRect(), el }))
        const next = nearestItem(from.getBoundingClientRect(), boxes, direction)
        if (!next) return false
        focusItem(next.el, 'nearest')
        return true
      },
      press() {
        const el = focused()
        const target = el?.querySelector<HTMLElement>('[data-grid-main]') ?? el?.querySelector<HTMLElement>('a[href]')
        if (!target) return false
        target.click()
        return true
      },
      focusedKey: () => focused()?.dataset.gridItem ?? null,
      restore,
      forget: () => writeKey(storageName, null),
    }
  }, [rememberAs])
}
