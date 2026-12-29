import { cn } from 'cn'
import { ArrowBigUpIcon, DeleteIcon } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { FocusGroup, useInputMode, type InputSource } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { Focusable } from '../focus/focusable'
import type { FocusActions } from '../focus/engine'
import {
  cycleShift,
  isDigit,
  LETTER_KEYS,
  SEARCH_KEYS,
  shiftAfter,
  SYMBOL_KEYS,
  typedBy,
  typesOnScreen,
  withoutLast,
  type KeyboardLayout,
  type Shift,
} from './keys'

/** A key's look, and that of the button beside a text box. */
export function KeyCap({ tone = 'key', className, ...props }: ComponentProps<typeof Focusable> & { tone?: 'key' | 'on' | 'submit' }) {
  return (
    <Focusable
      {...props}
      className={cn(
        'tv-key flex min-w-0 items-center justify-center rounded-lg text-base font-semibold whitespace-nowrap select-none',
        tone === 'key' && 'bg-secondary text-secondary-foreground input-mouse:hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_10%)]',
        tone === 'on' && 'bg-foreground text-background',
        tone === 'submit' && 'bg-primary text-primary-foreground input-mouse:hover:bg-primary/80',
        className,
      )}
    />
  )
}

export type KeyGridProps = {
  /** The focus group's key; each key's own starts with it. */
  name: string
  layout: KeyboardLayout
  value: string
  onChange: (value: string) => void
  onSubmit: (value: string) => void
  submitLabel?: string
  autoCapitalize?: 'first'
  onCancel?: () => void
  spaceAction?: string
  submitAction?: string
  shiftAction?: string
  pageAction?: string
}

const SHIFT_NAME: Record<Shift, string> = { off: 'Shift', next: 'Shift, next letter', locked: 'Shift, locked' }

/** The keys themselves. `opened` is the text back stops deleting at; `ignore` says a press is to do nothing. */
export function KeyGrid({
  name,
  layout,
  value,
  onChange,
  onSubmit,
  submitLabel = 'Done',
  autoCapitalize,
  onCancel,
  spaceAction = 'secondary',
  submitAction = 'menu',
  shiftAction = 'shift',
  pageAction = 'symbols',
  opened,
  ignore,
}: KeyGridProps & { opened: string; ignore?: () => boolean }) {
  const { engine } = useFocusContext()
  const onScreen = typesOnScreen(useInputMode())
  const full = layout === 'full'
  const empty = value === ''
  const [shift, setShift] = useState<Shift>(autoCapitalize === 'first' && empty ? 'next' : 'off')
  const [symbols, setSymbols] = useState(false)
  const [wasEmpty, setWasEmpty] = useState(empty)
  if (empty !== wasEmpty) {
    setWasEmpty(empty)
    if (empty && autoCapitalize === 'first' && shift === 'off') setShift('next')
  }

  const type = (key: string) => {
    onChange(value + (full ? typedBy(key, shift) : key))
    setShift(shiftAfter(key, shift))
    if (symbols && !isDigit(key)) setSymbols(false)
  }
  const space = () => onChange(`${value} `)
  const remove = () => onChange(withoutLast(value))
  const clear = () => onChange('')
  const submit = () => onSubmit(value)
  const nextShift = () => setShift(cycleShift(shift))
  const changePage = () => setSymbols(!symbols)

  const shortcut = (does: string, run: () => void) => ({
    does,
    run: () => {
      if (!ignore?.()) run()
    },
  })
  const deletes = !empty && value !== opened
  // The pad's button deletes, then cancels, and so do Backspace and a remote's Back. A keyboard's Escape cancels at once.
  const back = (source: InputSource) => {
    const atOnce = source === 'key' && engine.mode() !== 'remote' && engine.pressedKey() !== 'Backspace'
    if (!atOnce && ignore?.()) return
    if (deletes && !atOnce) remove()
    else if (onCancel) onCancel()
    else return false
  }
  const backDoes = onScreen && deletes ? 'Delete' : onCancel && 'Cancel'
  const actions: FocusActions<string> = {
    [spaceAction]: shortcut('Space', space),
    [submitAction]: shortcut(submitLabel, submit),
    ...(full && {
      [shiftAction]: shortcut('Shift', nextShift),
      [pageAction]: shortcut(symbols ? 'Letters' : 'Symbols', changePage),
    }),
    back: backDoes ? { does: backDoes, run: back } : back,
  }

  const rows = !full ? SEARCH_KEYS : symbols ? SYMBOL_KEYS : LETTER_KEYS
  // The first letter: the full layout's top row is digits.
  const startRow = full ? 1 : 0
  return (
    <FocusGroup
      name={name}
      enter="first"
      actions={actions}
      role="group"
      aria-label="On-screen keyboard"
      data-slot="on-screen-keyboard"
      data-layout={layout}
      data-focus-no-hold=""
      className="tv-keys"
    >
      {rows.map((row, y) =>
        Array.from(row, (key, x) => (
          <KeyCap key={`${y}-${x}`} id={`${name}:${y}:${x}`} start={y === startRow && x === 0} does="Type" onSelect={() => type(key)} className={cn(full && 'col-span-2')}>
            {full ? typedBy(key, shift) : key.toUpperCase()}
          </KeyCap>
        )),
      )}
      {full && (
        <>
          <KeyCap
            id={`${name}:shift`}
            does="Shift"
            aria-label={SHIFT_NAME[shift]}
            tone={shift === 'off' ? 'key' : 'on'}
            onSelect={nextShift}
            className="col-span-3"
          >
            {shift === 'locked' ? 'CAPS' : <ArrowBigUpIcon aria-hidden className="size-6" />}
          </KeyCap>
          <KeyCap
            id={`${name}:page`}
            does={symbols ? 'Letters' : 'Symbols'}
            aria-label={symbols ? 'Letters' : 'Symbols'}
            onSelect={changePage}
            className="col-span-3"
          >
            {symbols ? 'abc' : '&?!'}
          </KeyCap>
        </>
      )}
      <KeyCap id={`${name}:space`} does="Space" onSelect={space} className={full ? 'col-span-5' : 'col-span-3'}>
        Space
      </KeyCap>
      <KeyCap id={`${name}:delete`} does="Delete" aria-label="Delete" onSelect={remove} className="col-span-2">
        {full ? <DeleteIcon aria-hidden className="size-6" /> : 'Delete'}
      </KeyCap>
      <KeyCap id={`${name}:clear`} does="Clear" onSelect={clear} className={full ? 'col-span-3' : 'col-span-2'}>
        Clear
      </KeyCap>
      <KeyCap id={`${name}:submit`} does={submitLabel} tone="submit" onSelect={submit} className={full ? 'col-span-4' : 'col-span-2'}>
        <span className="truncate px-2">{submitLabel}</span>
      </KeyCap>
    </FocusGroup>
  )
}
