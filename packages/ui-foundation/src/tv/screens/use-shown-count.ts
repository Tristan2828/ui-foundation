import { useCallback, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router'
import { useFocusContext } from '../focus/focus-context'

/**
 * How many of a paged row to load, and a way to ask for one page more. Kept
 * with the history entry's focus, so after a refetch, Back or a reload as
 * many are loaded as were there, and the card focus goes back to is one of
 * them. `name` is the row's, unique on its page. Call `showMore` only while
 * there are more: it counts on from what was asked for.
 */
export function useShownCount(name: string, pageSize: number): [count: number, showMore: () => void] {
  const { engine } = useFocusContext()
  const entry = useLocation().key
  const read = useCallback(() => engine.countOf(entry, name) ?? pageSize, [engine, entry, name, pageSize])
  const count = useSyncExternalStore(engine.subscribe, read, read)
  const showMore = useCallback(() => engine.keepCount(entry, name, read() + pageSize), [engine, entry, name, pageSize, read])
  return [count, showMore]
}
