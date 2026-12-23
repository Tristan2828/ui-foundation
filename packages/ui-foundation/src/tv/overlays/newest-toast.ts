// Which toast is the newest, by the order they were shown: only that one
// can be undone, whether or not it has an Undo of its own.

let newest = 0
const listeners = new Set<() => void>()

/** Makes room for a new toast, now the newest. Returns its number. */
export function nextToast(): number {
  newest += 1
  for (const listener of listeners) listener()
  return newest
}

export const newestToast = () => newest

export function onNewestToast(listener: () => void) {
  listeners.add(listener)
  return () => void listeners.delete(listener)
}
