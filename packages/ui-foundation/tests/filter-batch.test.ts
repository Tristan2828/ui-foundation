// A clear-all's setters written as one update per list (lib/filter-batch.ts).
// The bar's chips, Clear and Clear All in a browser: e2e/filter-chips.spec.ts.
import { describe, expect, it } from 'vitest'
import { batchFilterChanges, queueFilterChanges } from '../src/lib/filter-batch'

type Changes = Record<string, string | string[] | undefined>

// A list's setter as useTableUrlState writes it: queue inside a batch,
// else write now.
function listOf(writes: Changes[]) {
  const key = {}
  const write = (changes: Changes) => writes.push(changes)
  return (changes: Changes) => {
    if (!queueFilterChanges(key, write, changes)) write(changes)
  }
}

describe('batchFilterChanges', () => {
  it('outside a batch, each change is written at once', () => {
    const writes: Changes[] = []
    const set = listOf(writes)
    set({ status: '' })
    set({ rooms: [] })
    expect(writes).toEqual([{ status: '' }, { rooms: [] }])
  })

  it("inside one, a list's changes are written once, together, at its end", () => {
    const writes: Changes[] = []
    const set = listOf(writes)
    batchFilterChanges(() => {
      set({ status: '' })
      set({ rooms: [] })
      expect(writes).toEqual([])
    })
    expect(writes).toEqual([{ status: '', rooms: [] }])
  })

  it('two lists in one batch each write their own', () => {
    const first: Changes[] = []
    const second: Changes[] = []
    const [a, b] = [listOf(first), listOf(second)]
    batchFilterChanges(() => {
      a({ status: '' })
      b({ light: '' })
      a({ kind: '' })
    })
    expect(first).toEqual([{ status: '', kind: '' }])
    expect(second).toEqual([{ light: '' }])
  })

  it('a batch inside a batch joins it, and a throw still writes what was queued', () => {
    const writes: Changes[] = []
    const set = listOf(writes)
    batchFilterChanges(() => {
      set({ status: '' })
      batchFilterChanges(() => set({ light: '' }))
    })
    expect(writes).toEqual([{ status: '', light: '' }])

    writes.length = 0
    expect(() =>
      batchFilterChanges(() => {
        set({ status: '' })
        throw new Error('a clear failed')
      }),
    ).toThrow('a clear failed')
    expect(writes).toEqual([{ status: '' }])
    set({ rooms: [] })
    expect(writes).toEqual([{ status: '' }, { rooms: [] }])
  })
})
