// How a list's filters report themselves to the bar that holds them.
//
// FilterBar (and SecondaryFilters on its own) keeps a list of the filters
// inside it. Each filter control calls `useFilterChip` with the words of
// its value ("Status: Active", the words its control shows) or null while
// it's off, and how to take itself off. The bar draws a chip for each one
// that's on, in the order the controls mounted (the order they stand, with
// one mounted later last), and its Clear and Clear All
// take each one off, as one update (lib/filter-batch.ts).
//
// A filter that unmounts leaves the list, and one that's cleared drops its
// chip. FilterSelect, FilterDate, FilterMultiChoice and MultiChoice with a
// `label` report themselves; any other control in the bar (a
// MultiReference) calls `useFilterChip` once to do the same.
import { createContext, createElement, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { batchFilterChanges } from '@/lib/filter-batch'
import type { ActiveFilter } from './secondary-filters'

/** Where a filter stands: in the bar itself, or behind its Filters button. */
export type FilterPlace = 'primary' | 'secondary'

type Reported = { place: FilterPlace; label: string; clear: () => void }

type FilterChipsApi = {
  add: (id: string) => void
  set: (id: string, reported: Reported | null) => void
  remove: (id: string) => void
}

type FilterChipsContextValue = { api: FilterChipsApi; place: FilterPlace }

const FilterChipsContext = createContext<FilterChipsContextValue | null>(null)

/**
 * The bar's side: the filters inside it that are on, in the order they
 * stand, their clears, and `provide`, which puts the filters inside it on
 * the list at a place.
 */
export function useFilterChipList() {
  // A filter's place in the Map is where it mounted, so its chip keeps its
  // place when it comes on later.
  const [entries, setEntries] = useState<ReadonlyMap<string, Reported | null>>(() => new Map())
  const api = useMemo<FilterChipsApi>(
    () => ({
      add: (id) => setEntries((was) => (was.has(id) ? was : new Map(was).set(id, null))),
      set: (id, reported) =>
        setEntries((was) => {
          const before = was.get(id)
          if (!was.has(id)) return was
          if (before === reported) return was
          if (before && reported && before.label === reported.label && before.place === reported.place) return was
          return new Map(was).set(id, reported)
        }),
      remove: (id) =>
        setEntries((was) => {
          if (!was.has(id)) return was
          const next = new Map(was)
          next.delete(id)
          return next
        }),
    }),
    [],
  )
  const on = [...entries.entries()].filter((entry): entry is [string, Reported] => entry[1] !== null)
  const chipsOf = (place?: FilterPlace): ActiveFilter[] =>
    on
      .filter(([, reported]) => place === undefined || reported.place === place)
      .map(([id, reported]) => ({ id, label: reported.label, onRemove: reported.clear }))
  const clearOf = (place?: FilterPlace) => () =>
    batchFilterChanges(() => {
      for (const [, reported] of on) if (place === undefined || reported.place === place) reported.clear()
    })
  const places = useMemo<Record<FilterPlace, FilterChipsContextValue>>(
    () => ({ primary: { api, place: 'primary' }, secondary: { api, place: 'secondary' } }),
    [api],
  )
  const provide = (place: FilterPlace, children: ReactNode) =>
    createElement(FilterChipsContext.Provider, { value: places[place] }, children)
  return { chipsOf, clearOf, provide }
}

/**
 * A filter control's report to the FilterBar or SecondaryFilters around
 * it: `words` is its chip's text while it's on ("Status: Active", what the
 * control shows), null while it's off; `clear` takes it off. Outside a bar
 * it does nothing.
 */
export function useFilterChip(words: string | null, clear: () => void) {
  const context = useContext(FilterChipsContext)
  const id = useId()
  const clearRef = useRef(clear)
  useEffect(() => {
    clearRef.current = clear
  })
  const api = context?.api
  const place = context?.place
  useEffect(() => {
    if (!api) return
    api.add(id)
    return () => api.remove(id)
  }, [api, id])
  useEffect(() => {
    if (!api || !place) return
    api.set(id, words === null ? null : { place, label: words, clear: () => clearRef.current() })
  }, [api, id, place, words])
}
