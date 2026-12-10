// The bridge from a picker's Create to the app's own create form
// (cell-patterns.md "A small set", the reference Create): `onCreate` for
// MultiPick, MultiReference or ReferenceCombobox, and the dialog to render
// beside the picker.
//
//   const create = usePickerCreate<ReferenceRecord<number>>((name, done) => (
//     <NewTagDialog name={name} onDone={done} />
//   ))
//   <MultiPick … onCreate={create.onCreate} />
//   {create.dialog}
//
// `render(name, done)` draws the app's form with the typed name; the form
// calls `done(saved)` with the new option once it's saved, or `done(null)`
// on Cancel, and `onCreate`'s promise resolves with that. One form at a
// time: a second Create while one is open cancels the first (it resolves
// `null`), and a `done` from a form that's no longer the open one does
// nothing. Leaving the screen with a form open resolves it `null`.
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

type Open<Option> = { name: string; done: (option: Option | null) => void }

/**
 * The open form, as plain state: which name it was opened with and how to
 * settle it. `onChange` hears the open form (or `null`) whenever it moves.
 */
export function pickerCreateSlot<Option>(onChange: (open: Open<Option> | null) => void) {
  let current: { name: string; resolve: (option: Option | null) => void } | null = null
  const settle = (which: typeof current, option: Option | null) => {
    if (which === null || current !== which) return
    current = null
    which.resolve(option)
    onChange(null)
  }
  return {
    open: (name: string) =>
      new Promise<Option | null>((resolve) => {
        settle(current, null)
        const entry = { name, resolve }
        current = entry
        onChange({ name, done: (option) => settle(entry, option) })
      }),
    cancel: () => settle(current, null),
  }
}

export type PickerCreate<Option> = {
  /** The picker's `onCreate`. */
  onCreate: (name: string) => Promise<Option | null>
  /** The app's form while it's open, else `null`: render it beside the picker. */
  dialog: ReactNode
}

export function usePickerCreate<Option>(render: (name: string, done: (option: Option | null) => void) => ReactNode): PickerCreate<Option> {
  const [open, setOpen] = useState<Open<Option> | null>(null)
  const slot = useRef<ReturnType<typeof pickerCreateSlot<Option>> | null>(null)
  slot.current ??= pickerCreateSlot<Option>(setOpen)
  useEffect(() => () => slot.current?.cancel(), [])
  const onCreate = useCallback((name: string) => slot.current!.open(name), [])
  return { onCreate, dialog: open ? render(open.name, open.done) : null }
}
