import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { accentAt } from '@/lib/accents'
import { useFocusContext } from './focus-context'
import { glide, milliseconds, type RingBox } from './ring'
import { reducedMotion, remToken } from './scroll'

const DEFAULT_GLIDE_MS = 150

function ringBoxOf(target: Element): RingBox {
  const gap = remToken('--tv-ring-gap', 0.3125)
  const rect = target.getBoundingClientRect()
  const corner = getComputedStyle(target).borderTopLeftRadius
  const radius = Number.parseFloat(corner) || 0
  return {
    x: rect.left - gap,
    y: rect.top - gap,
    width: rect.width + 2 * gap,
    height: rect.height + 2 * gap,
    radius: (corner.endsWith('%') ? (Math.min(rect.width, rect.height) * radius) / 100 : radius) + gap,
  }
}

function glideMs(): number {
  if (reducedMotion()) return 0
  return milliseconds(getComputedStyle(document.documentElement).getPropertyValue('--tv-ring-ms')) ?? DEFAULT_GLIDE_MS
}

/** The one ring, placed on the focused item each frame: never focusable, and away while the mouse is in use. */
export function FocusRing() {
  const { engine } = useFocusContext()
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const ring = ref.current
    if (!ring) return
    let frame = 0
    let key: string | null = null
    let shown: RingBox | null = null
    let from: RingBox | null = null
    let startedAt = 0
    let lasts = 0

    const draw = (time: number) => {
      const focused = engine.focusedElement()
      if (!focused || engine.mode() === 'mouse') {
        ring.hidden = true
        shown = null
        frame = 0
        return
      }
      frame = requestAnimationFrame(draw)
      if (focused.getClientRects().length === 0) {
        engine.check()
        return
      }
      const now = engine.focusedKey()
      if (now !== key || !shown) {
        key = now
        from = shown
        startedAt = time
        lasts = from ? glideMs() : 0
      }
      const drawnOn = focused.querySelector('[data-focus-ring]') ?? focused
      // The ring is on <body>, so it wears the item's accent as its own.
      const accent = accentAt(drawnOn)
      if (ring.dataset.accent !== accent) {
        if (accent) ring.dataset.accent = accent
        else delete ring.dataset.accent
      }
      const target = ringBoxOf(drawnOn)
      const progress = lasts > 0 ? (time - startedAt) / lasts : 1
      shown = from && progress < 1 ? glide(from, target, progress) : target
      ring.style.transform = `translate(${shown.x}px, ${shown.y}px)`
      ring.style.width = `${shown.width}px`
      ring.style.height = `${shown.height}px`
      ring.style.borderRadius = `${shown.radius}px`
      ring.hidden = false
    }
    const wake = () => {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    const unsubscribe = engine.subscribe(wake)
    wake()
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
    }
  }, [engine])

  return createPortal(<div ref={ref} data-tv-ring="" aria-hidden="true" hidden />, document.body)
}
