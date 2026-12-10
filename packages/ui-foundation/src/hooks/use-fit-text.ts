// One line of text that steps its font size down until it fits its box,
// never below `min` of its own size (then it's cut, as before): a tile's
// headline value, where "$1,240,330.12" in the numeric type is wider than
// the narrowest tile. A value that fits keeps its size, so only the long
// ones change. The box's width is the element's own (give it the room:
// `w-full` in a column), measured again whenever it resizes or `value`
// changes, and once the page's fonts have loaded; its line height is the
// class's, so the box keeps its height.
import { useLayoutEffect, useRef } from 'react'

export function useFitText<T extends HTMLElement>(value: unknown, min = 0.7) {
  const ref = useRef<T>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    const fit = () => {
      element.style.fontSize = ''
      const natural = element.scrollWidth
      const room = element.clientWidth
      if (natural <= room || room === 0) return
      const full = parseFloat(getComputedStyle(element).fontSize)
      // A first guess from the widths, then down a step at a time while it
      // still doesn't fit: glyph widths snap to pixels at small sizes, so
      // text doesn't shrink exactly with its size.
      let scale = Math.max(min, Math.floor((room / natural) * 100) / 100)
      element.style.fontSize = `${(full * scale).toFixed(2)}px`
      while (element.scrollWidth > element.clientWidth && scale > min) {
        scale = Math.max(min, scale - 0.02)
        element.style.fontSize = `${(full * scale).toFixed(2)}px`
      }
    }
    fit()
    // A web font that arrives later changes the text's width.
    let live = true
    void document.fonts?.ready.then(() => live && fit())
    if (typeof ResizeObserver === 'undefined') return () => void (live = false)
    let width = element.clientWidth
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return
      width = element.clientWidth
      fit()
    })
    observer.observe(element)
    return () => {
      live = false
      observer.disconnect()
    }
  }, [value, min])
  return ref
}
