import { cn } from 'cn'
import { useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import { Input } from '@/components/ui/input'
import { useFocusable, useInputMode } from '../focus'
import { useFocusContext } from '../focus/focus-context'
import { typesOnScreen } from './keys'

export type TvTextFieldProps = {
  /** The box's focus key, while it is one. */
  id: string
  value: string
  onChange: (value: string) => void
  /** What the text is, for a screen reader. */
  label: string
  placeholder?: string
  /** Enter in the text box. */
  onSubmit?: (value: string) => void
  /** Escape in the text box. */
  onCancel?: () => void
}

// A remote's buttons, as keys.
const REMOTE_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'Escape']

const LOOK = 'h-12 w-full rounded-lg px-4 text-lg md:text-lg'

/**
 * The text being typed: with the pad or a TV's remote, a display of it with a caret, which
 * focus passes by (the keyboard beside it types); with the keys or the
 * mouse, a text box, focused as it appears. Up and down leave the box.
 */
export function TvTextField(props: TvTextFieldProps) {
  return typesOnScreen(useInputMode()) ? <TextDisplay {...props} /> : <TextBox {...props} />
}

function TextDisplay({ value, label, placeholder }: TvTextFieldProps) {
  return (
    <div
      role="textbox"
      aria-readonly
      aria-label={label}
      aria-placeholder={placeholder}
      data-slot="tv-text-display"
      className={cn(LOOK, 'flex items-center justify-end overflow-hidden border border-input text-foreground dark:bg-input/30')}
    >
      {/* At least the field's width, so short text starts at the left; longer text runs off that end and the caret stays in view. */}
      <span className="flex min-w-full shrink-0 items-center whitespace-pre">
        {value}
        <span aria-hidden className="h-[1.2em] w-0.5 shrink-0 animate-pulse bg-foreground motion-reduce:animate-none" />
        {value === '' && placeholder && (
          <span aria-hidden className="text-muted-foreground">
            {placeholder}
          </span>
        )}
      </span>
    </div>
  )
}

function TextBox({ id, value, onChange, label, placeholder, onSubmit, onCancel }: TvTextFieldProps) {
  const { engine } = useFocusContext()
  const { props: item } = useFocusable({ id })
  const box = useRef<HTMLInputElement>(null)
  const pressed = useRef<string | null>(null)
  // The id it last appeared as: StrictMode's second run comes after a restore has landed, and would take focus back.
  const appeared = useRef<string | null>(null)
  const typed = useRef(false)

  useLayoutEffect(() => {
    if (appeared.current !== id) {
      appeared.current = id
      engine.appear(id)
    }
    const end = box.current?.value.length ?? 0
    box.current?.setSelectionRange(end, end)
  }, [engine, id])

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // A key held since before the box was there (the one that opened it) types nothing.
    if (!event.repeat) pressed.current = event.key
    else if (pressed.current !== event.key) {
      event.preventDefault()
      return
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return
    // An app with a remote draws the box only for the mouse. Until something is typed in it, these are the remote's: the press puts the mouse down.
    if (engine.hasRemote() && !typed.current && REMOTE_KEYS.includes(event.key)) {
      event.preventDefault()
      if (!event.repeat) engine.act('select', 'key')
      return
    }
    // Taken here: the engine leaves a text box's keys alone.
    const ends = event.key === 'Enter' ? onSubmit && (() => onSubmit(value)) : event.key === 'Escape' ? onCancel : undefined
    if (ends) {
      event.preventDefault()
      if (!event.repeat) ends()
      return
    }
    // One line has no use for them, and a text box's keys never reach the engine by themselves.
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    if (engine.focusedKey() !== id) engine.focus(id)
    engine.act(event.key === 'ArrowUp' ? 'up' : 'down', 'key', { repeat: event.repeat })
  }

  return (
    <Input
      ref={box}
      data-focus-item={item['data-focus-item']}
      tabIndex={item.tabIndex}
      type="text"
      aria-label={label}
      autoComplete="off"
      spellCheck={false}
      placeholder={placeholder}
      value={value}
      onChange={(event) => {
        typed.current = true
        onChange(event.target.value)
      }}
      onKeyDown={onKeyDown}
      className={cn(LOOK, 'focus-visible:ring-0 input-mouse:focus-visible:ring-3')}
    />
  )
}
