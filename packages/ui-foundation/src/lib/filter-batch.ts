// Several filters cleared by one press (FilterBar's Clear All, the Filters
// panel's Clear Filters), written as one update.
//
// Each filter clears itself with its own setter, so a clear-all is a
// string of setter calls in one tick. useTableUrlState's setters each
// write the URL from the filters of the last render, so a string of them
// would lose all but the last at a default view or under a memory router.
// While `batchFilterChanges` runs, a setter queues its changes here
// instead (`queueFilterChanges`); at its end each list writes what it
// queued in one call.

type Changes = Record<string, string | string[] | undefined>
type Queued = { write: (changes: Changes) => void; changes: Changes }

let queue: Map<object, Queued> | null = null

/** Runs `run`, then writes each list's queued filter changes in one update. */
export function batchFilterChanges(run: () => void) {
  if (queue !== null) {
    run()
    return
  }
  const queued = new Map<object, Queued>()
  queue = queued
  try {
    run()
  } finally {
    queue = null
    for (const { write, changes } of queued.values()) write(changes)
  }
}

/**
 * Inside `batchFilterChanges`: adds `changes` to what list `key` writes at
 * its end and returns true. Outside it, returns false: write them now.
 */
export function queueFilterChanges(key: object, write: (changes: Changes) => void, changes: Changes): boolean {
  if (queue === null) return false
  const queued = queue.get(key)
  if (queued) {
    queued.write = write
    Object.assign(queued.changes, changes)
  } else {
    queue.set(key, { write, changes: { ...changes } })
  }
  return true
}
