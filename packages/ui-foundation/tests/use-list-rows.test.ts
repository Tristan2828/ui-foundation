// useListRows's keys and edits, as plain state (listRows): a key per item
// that follows it through moves, removes and duplicates, so a row's fields
// aren't remounted when it moves. ListEditor driven by it is
// e2e/list-editor.spec.ts's "a controlled list".
import { describe, expect, it } from 'vitest'
import { listRows, moved } from '../src/hooks/use-list-rows'

type Link = { url: string }

// A list held as state, its rows read again after each change.
function held(start: Link[]) {
  const rows = listRows<Link>()
  let value = start
  const read = () => rows(value, (next) => (value = next), { newItem: () => ({ url: '' }) })
  return { read, value: () => value }
}

describe('moved', () => {
  it('moves one entry and leaves the list it was given alone', () => {
    const list = ['a', 'b', 'c']
    expect(moved(list, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moved(list, 2, 1)).toEqual(['a', 'c', 'b'])
    expect(list).toEqual(['a', 'b', 'c'])
  })
})

describe('listRows', () => {
  it('keeps each item\'s key through a move', () => {
    const list = held([{ url: 'a' }, { url: 'b' }, { url: 'c' }])
    const [a, b, c] = list.read().items.map((item) => item.id)
    list.read().onMove(2, 0)
    expect(list.value().map((link) => link.url)).toEqual(['c', 'a', 'b'])
    expect(list.read().items.map((item) => item.id)).toEqual([c, a, b])
  })

  it('drops the removed item\'s key, and gives an added or duplicated one a new key', () => {
    const list = held([{ url: 'a' }, { url: 'b' }])
    const [a, b] = list.read().items.map((item) => item.id)
    list.read().onRemove(0)
    expect(list.read().items.map((item) => item.id)).toEqual([b])
    list.read().onAdd()
    expect(list.value()).toEqual([{ url: 'b' }, { url: '' }])
    const keys = list.read().items.map((item) => item.id)
    expect(keys[0]).toBe(b)
    expect(new Set([a, b, keys[1]]).size).toBe(3)

    list.read().onDuplicate(0)
    expect(list.value()).toEqual([{ url: 'b' }, { url: 'b' }, { url: '' }])
    const after = list.read().items.map((item) => item.id)
    expect(after[0]).toBe(b)
    expect(after[2]).toBe(keys[1])
    expect(new Set(after).size).toBe(3)
    // A copy, not the same object.
    expect(list.value()[1]).not.toBe(list.value()[0])
  })

  it('a value changed elsewhere keeps the keys by place', () => {
    const rows = listRows<string>()
    const first = rows(['a', 'b'], () => {}, { newItem: () => '' }).items.map((item) => item.id)
    const next = rows(['x', 'y', 'z'], () => {}, { newItem: () => '' }).items.map((item) => item.id)
    expect(next.slice(0, 2)).toEqual(first)
    expect(next).toHaveLength(3)
  })
})
