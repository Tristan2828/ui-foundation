import { useLayoutEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { FocusGroup, useInputMode } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { KeyCap, KeyGrid } from './key-grid'
import { typesOnScreen, withoutLast, type KeyboardLayout } from './keys'
import { TvTextField } from './tv-text-field'

export type TextEntryProps = {
  open: boolean
  /** What is asked for: the dialog's title. */
  label: string
  /** The text it opens with. It keeps its own from there. */
  value: string
  layout: KeyboardLayout
  submitLabel?: string
  autoCapitalize?: 'first'
  onSubmit: (value: string) => void
  /** Closed without submitting, with the text as it was at open. */
  onCancel: (value: string) => void
}

// An action no table has: heard by nobody, it only says a key was pressed.
const TYPED = 'text-entry:typed'

/** The character a key types, or null. */
function characterOf(event: KeyboardEvent): string | null {
  if ((event.altKey || event.ctrlKey || event.metaKey) && !event.getModifierState('AltGraph')) return null
  return Array.from(event.key).length === 1 ? event.key : null
}

/**
 * Asks for a line of text over the page: the on-screen keyboard while the
 * pad or a TV's remote is in use, a text box and a button while the keys or the mouse are.
 * The text is kept as one turns into the other, and the press that turns it
 * does nothing else, except that a character typed is typed and Escape
 * cancels. In the text box Enter submits and Escape cancels.
 */
export function TextEntry({ open, label, value, layout, submitLabel = 'Done', autoCapitalize, onSubmit, onCancel }: TextEntryProps) {
  const { engine } = useFocusContext()
  const onScreen = typesOnScreen(useInputMode())
  const [text, setText] = useState(value)
  const [opened, setOpened] = useState(value)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setText(value)
      setOpened(value)
    }
  }

  const cancel = () => onCancel(opened)
  const submit = () => onSubmit(text)
  // The engine's mode is already the press's own; what is drawn is still the last one's.
  const turns = () => typesOnScreen(engine.mode()) !== onScreen

  const grid = useRef(onScreen)
  useLayoutEffect(() => {
    grid.current = onScreen
  }, [onScreen])
  // On the window, for a key that is also one of the app's actions: it has
  // turned the grid into the text box by the time it gets here, its target
  // (a grid key) gone from the page. Added once per opening, since a
  // listener added while a key is on its way would miss that key.
  useLayoutEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      const fromGrid = event.target instanceof Element && event.target.closest('[data-slot="on-screen-keyboard"]') !== null
      if (!grid.current && !fromGrid) return
      const character = characterOf(event)
      if (character === null && event.key !== 'Backspace') return
      // With a remote the grid stays, and its own back has deleted.
      if (character === null && engine.mode() === 'remote') return
      event.preventDefault()
      setText((now) => (character === null ? withoutLast(now) : now + character))
      if (engine.mode() === 'pad') engine.act(TYPED, 'key')
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [engine, open])

  return (
    <Dialog
      open={open}
      onOpenChange={(next, details) => {
        // Escape the engine has taken is over, whatever it did.
        if (next || (details.reason === 'escape-key' && details.event.defaultPrevented)) return
        cancel()
      }}
    >
      <DialogContent
        showCloseButton={false}
        initialFocus={false}
        finalFocus={false}
        aria-describedby={undefined}
        className="w-fit p-6 sm:max-w-[calc(100%-2rem)]"
      >
        <FocusGroup
          name="text-entry"
          trap={open}
          enter="first"
          onClose={cancel}
          actions={{ up: turns, down: turns, left: turns, right: turns, select: turns, back: turns }}
          data-layout={layout}
          className="tv-text-entry flex flex-col gap-4"
        >
          <DialogTitle>{label}</DialogTitle>
          <TvTextField id="text-entry:field" label={label} value={text} onChange={setText} onSubmit={onSubmit} onCancel={cancel} />
          {onScreen ? (
            <KeyGrid
              name="text-entry:keys"
              layout={layout}
              value={text}
              onChange={setText}
              opened={opened}
              onSubmit={submit}
              submitLabel={submitLabel}
              autoCapitalize={autoCapitalize}
              onCancel={cancel}
              ignore={turns}
            />
          ) : (
            <KeyCap id="text-entry:submit" tone="submit" does={submitLabel} onSelect={submit} className="self-end px-8">
              {submitLabel}
            </KeyCap>
          )}
        </FocusGroup>
      </DialogContent>
    </Dialog>
  )
}
