// ListEditor for a list that isn't a react-hook-form field array: a value
// and its onChange (a list edited in place, a setting, a list a parent
// holds). `const rows = useListRows(value, onChange, { newItem })` gives
// what ListEditor takes, `<ListEditor {...rows} itemNoun="link" renderItem
// … />`: `items` with a stable key per item, and `onAdd`, `onRemove`,
// `onMove` and `onDuplicate`.
//
// The keys are kept here beside the value, carried through every move and
// remove, so the value needs no key of its own and a row's fields aren't
// remounted when it moves (a key by index would move the text, not the
// field). Pass the value as the list's state holds it: a value that comes
// back as a new array from elsewhere keeps the keys by place.
import { useState } from 'react'

export type ListRowsOptions<T> = {
  /** The blank item Add appends. */
  newItem: () => T
  /** The copy Duplicate inserts after its original; a shallow copy unless given (leave out anything a copy mustn't share, a saved id). */
  copy?: (item: T) => T
}

export type ListRows = {
  items: { id: string }[]
  onAdd: () => void
  onRemove: (index: number) => void
  onMove: (from: number, to: number) => void
  onDuplicate: (index: number) => void
}

/** `list` with the entry at `from` moved to `to`. */
export function moved<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list]
  const [entry] = next.splice(from, 1)
  next.splice(to, 0, entry)
  return next
}

const shallowCopy = <T>(item: T): T => (item !== null && typeof item === 'object' ? (Array.isArray(item) ? ([...item] as T) : { ...item }) : item)

/**
 * The keys and the edits, as plain state: `sync(value)` gives the rows for
 * this value, and each edit hands the next value to `onChange` with its
 * keys already lined up.
 */
export function listRows<T>() {
  let count = 0
  const fresh = () => `row-${++count}`
  let held: { value: readonly T[]; keys: string[] } | null = null
  return (value: readonly T[], onChange: (next: T[]) => void, { newItem, copy = shallowCopy }: ListRowsOptions<T>): ListRows => {
    if (held === null || held.value !== value) {
      const before = held?.keys ?? []
      held = { value, keys: value.map((_, index) => before[index] ?? fresh()) }
    }
    const { keys } = held
    const commit = (next: T[], nextKeys: string[]) => {
      held = { value: next, keys: nextKeys }
      onChange(next)
    }
    return {
      items: keys.map((id) => ({ id })),
      onAdd: () => commit([...value, newItem()], [...keys, fresh()]),
      onRemove: (index) =>
        commit(
          value.filter((_, at) => at !== index),
          keys.filter((_, at) => at !== index),
        ),
      onMove: (from, to) => commit(moved(value, from, to), moved(keys, from, to)),
      onDuplicate: (index) =>
        commit(
          [...value.slice(0, index + 1), copy(value[index]), ...value.slice(index + 1)],
          [...keys.slice(0, index + 1), fresh(), ...keys.slice(index + 1)],
        ),
    }
  }
}

export function useListRows<T>(value: readonly T[], onChange: (next: T[]) => void, options: ListRowsOptions<T>): ListRows {
  const [rows] = useState(() => listRows<T>())
  return rows(value, onChange, options)
}
