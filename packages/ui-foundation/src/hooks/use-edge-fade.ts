// A row that scrolls sideways (a record's tabs on a phone) fades out at
// each edge that has more past it, so a cut item reads as "more this way"
// rather than as a cut word. No more either way, no fade.
import { useEffect, useState, type CSSProperties } from 'react'

/** How wide the fade is at an edge with more past it. */
const FADE = '1.5rem'

export type EdgeFade = { start: boolean; end: boolean }

/** The mask that fades the edges `fade` names, or nothing. */
export function edgeFadeStyle(fade: EdgeFade): CSSProperties | undefined {
  if (!fade.start && !fade.end) return undefined
  const from = fade.start ? `transparent, #000 ${FADE}` : '#000'
  const to = fade.end ? `#000 calc(100% - ${FADE}), transparent` : '#000'
  const mask = `linear-gradient(to right, ${from}, ${to})`
  return { maskImage: mask, WebkitMaskImage: mask }
}

/** Which edges of `element` have more past them, kept as it scrolls or resizes. */
export function useEdgeFade(element: HTMLElement | null): EdgeFade {
  const [fade, setFade] = useState<EdgeFade>({ start: false, end: false })
  useEffect(() => {
    if (!element) return
    const measure = () => {
      // A px of slack: a fractional width can leave scrollLeft a hair short.
      const start = element.scrollLeft > 1
      const end = element.scrollLeft + element.clientWidth < element.scrollWidth - 1
      setFade((current) => (current.start === start && current.end === end ? current : { start, end }))
    }
    measure()
    element.addEventListener('scroll', measure, { passive: true })
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    for (const child of element.children) observer.observe(child)
    return () => {
      element.removeEventListener('scroll', measure)
      observer.disconnect()
    }
  }, [element])
  return fade
}
