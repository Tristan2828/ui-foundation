import { staleEntries, type Memory } from './rules'

// Focus kept per history entry (React Router's `location.key`), in memory
// and in sessionStorage, so Back and a reload land where focus was.

export const STORAGE_PREFIX = 'ui-foundation:tv-focus:'

/** One history entry's focus: each group's last item, the last item focused outside a trap, and how many each paged row had loaded. */
export type EntryFocus = { memory: Memory; last: string | null; counts: Record<string, number>; at: number }

function read(key: string): EntryFocus | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(STORAGE_PREFIX + key) ?? 'null') as Partial<EntryFocus> | null
    if (!kept || typeof kept.memory !== 'object' || kept.memory === null) return null
    return { memory: kept.memory, last: kept.last ?? null, counts: kept.counts ?? {}, at: kept.at ?? 0 }
  } catch {
    return null
  }
}

function dropStale() {
  const names = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.key(i) ?? '')
  const kept = names.filter((name) => name.startsWith(STORAGE_PREFIX)).map((name) => name.slice(STORAGE_PREFIX.length))
  for (const key of staleEntries(kept.map((key) => ({ key, at: read(key)?.at ?? 0 })))) sessionStorage.removeItem(STORAGE_PREFIX + key)
}

export function createEntries() {
  const entries = new Map<string, EntryFocus>()
  let newest = 0
  const get = (key: string): EntryFocus => {
    const entry = entries.get(key) ?? read(key) ?? { memory: {}, last: null, counts: {}, at: 0 }
    entries.set(key, entry)
    return entry
  }
  return {
    get,
    /** Saves what is given and keeps the rest. */
    set(key: string, focus: Partial<Omit<EntryFocus, 'at'>>) {
      // Two saves in one millisecond keep their order.
      newest = Math.max(Date.now(), newest + 1)
      const entry = { ...get(key), ...focus, at: newest }
      entries.set(key, entry)
      for (const stale of staleEntries([...entries].map(([key, { at }]) => ({ key, at })))) entries.delete(stale)
      try {
        sessionStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(entry))
        dropStale()
      } catch {
        // Storage blocked or full: Back still works, a reload starts afresh.
      }
    },
  }
}
