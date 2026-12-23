import { useCallback, useEffect, useRef, useSyncExternalStore, type RefObject } from 'react'
import { useFocusContext } from '../focus/focus-context'

type CardPlaceOptions = {
  /** Called when focus comes within `nearEnd` cards of the last, and again for each lot of cards added while it is. */
  onNearEnd?: () => void
  nearEnd?: number
}

/** The focused card's place among those drawn in the group, from 1; null while focus is elsewhere. */
export function useCardPlace(groupRef: RefObject<HTMLElement | null>, { onNearEnd, nearEnd = 10 }: CardPlaceOptions): number | null {
  const { engine } = useFocusContext()

  // Read from the page, as the engine does: the cards are the caller's own children, whatever is around them.
  const subscribe = useCallback(
    (onChange: () => void) => {
      const unsubscribe = engine.subscribe(onChange)
      const observer = new MutationObserver(onChange)
      if (groupRef.current) observer.observe(groupRef.current, { childList: true, subtree: true, attributeFilter: ['data-focus-item'] })
      return () => {
        unsubscribe()
        observer.disconnect()
      }
    },
    [engine, groupRef],
  )
  const cards = () => Array.from(groupRef.current?.querySelectorAll('[data-focus-item]') ?? [])
  const place = useSyncExternalStore(subscribe, () => {
    const focused = engine.focusedElement()
    return focused && groupRef.current?.contains(focused) ? cards().indexOf(focused) + 1 : 0
  })
  const count = useSyncExternalStore(subscribe, () => cards().length)

  const latest = useRef(onNearEnd)
  useEffect(() => {
    latest.current = onNearEnd
  })
  const near = place > 0 && count - place <= nearEnd
  useEffect(() => {
    if (near) latest.current?.()
  }, [near, count])

  return place > 0 ? place : null
}
