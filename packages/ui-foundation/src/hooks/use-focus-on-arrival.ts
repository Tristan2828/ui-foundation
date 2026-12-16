// The caret put in a box when its page is arrived at: a list's search box,
// so the list can be searched by typing straight away. `ref={useFocusOnArrival()}`
// on the box focuses it the first time it mounts, once: not again when it
// remounts (a phone's layout swapped for a laptop's) or on every render.
// Never on a touch screen (`pointer: coarse`), where a focused text box
// raises the keyboard over the page the person came to read.
import { useCallback, useRef } from 'react'

const TOUCH_SCREEN = '(pointer: coarse)'

/** A ref callback that focuses its element the first time it mounts, unless the pointer is a finger. Give it to one element. */
export function useFocusOnArrival<T extends HTMLElement = HTMLElement>(): (element: T | null) => void {
  const arrived = useRef(false)
  return useCallback((element: T | null) => {
    if (!element || arrived.current) return
    arrived.current = true
    if (!window.matchMedia?.(TOUCH_SCREEN).matches) element.focus()
  }, [])
}
