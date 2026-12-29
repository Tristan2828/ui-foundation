import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useControls, type Control } from '@/hooks/use-controls'
import { createFocusEngine, type FocusEngine } from './engine'
import { FocusContext, PadContext, type FocusContextValue } from './focus-context'
import { FocusRing } from './focus-ring'

// Fires on a direction's first press only: what repeats after it, without
// this before it, is a held one (engine.ts treats the two differently, and
// `useControls` doesn't say which it is).
const FRESH = 'focus:fresh-press'
const FRESH_PRESS: Control = {
  action: FRESH,
  keys: ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'],
  buttons: ['up', 'down', 'left', 'right', 'lsUp', 'lsDown', 'lsLeft', 'lsRight'],
}

// Enter and the pad's bottom button when a hold means something: the engine
// is told of the press once, and runs everything on it (`withoutPress` takes
// the button off those). An action that repeats while held keeps its own.
const PRESS = 'focus:press'
const PRESS_KEY = 'Enter'
const PRESS_BUTTON = 'south'
const PRESS_CONTROL: Control = { action: PRESS, keys: [PRESS_KEY], buttons: [PRESS_BUTTON] }
const withoutPress = (control: Control): Control =>
  control.repeat
    ? control
    : { ...control, keys: control.keys?.filter((key) => key !== PRESS_KEY), buttons: control.buttons?.filter((button) => button !== PRESS_BUTTON) }

const actionsOn = (table: readonly Control[], isOn: (control: Control) => boolean | undefined) =>
  table.filter((control) => !control.repeat && isOn(control)).map(({ action }) => action)

const BASE_CONTROLS: readonly Control[] = [
  { action: 'up', keys: ['ArrowUp'], buttons: ['up', 'lsUp'], repeat: true },
  { action: 'down', keys: ['ArrowDown'], buttons: ['down', 'lsDown'], repeat: true },
  { action: 'left', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft'], repeat: true },
  { action: 'right', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], repeat: true },
  { action: 'select', keys: ['Enter'], buttons: ['south'], remote: 'OK' },
  { action: 'back', keys: ['Escape', 'Backspace', 'BrowserBack'], buttons: ['east'], remote: 'Back' },
]

// Rendered before the app, so its effects run before any page's: the engine
// is on the new history entry by the time a page asks for its focus.
function EngineOnPage({ engine }: { engine: FocusEngine }) {
  const { key } = useLocation()
  useLayoutEffect(() => engine.start(), [engine])
  useLayoutEffect(() => engine.setEntry(key), [engine, key])
  return null
}

// Rendered after the app, so its effect runs after the new page's own.
function EngineAfterPage({ engine }: { engine: FocusEngine }) {
  const { key } = useLocation()
  useLayoutEffect(() => engine.arrived(), [engine, key])
  return null
}

type FocusProviderProps<A extends string> = {
  /** The app's own actions, after the directions, `select` and `back`. */
  controls?: readonly Control<A>[]
  /** What back does when nothing else took it. */
  onBack?: () => void
  /** The letters on every pad glyph. Default `xbox`. */
  letters?: 'xbox' | 'nintendo'
  /** The keys are a TV's own remote: hints name its buttons, and typing is on the on-screen keyboard. */
  remote?: boolean
  /** The action holding Enter or the pad's bottom button runs, where it is taken. There a short press acts on the release. */
  holdSelect?: NoInfer<A>
  children: ReactNode
}

/** One focused item across everything inside, moved by a pad, the arrow keys and the mouse. Inside the Router. */
export function FocusProvider<A extends string>({ controls, onBack, letters = 'xbox', remote = false, holdSelect, children }: FocusProviderProps<A>) {
  const [engine] = useState(() => createFocusEngine({ remote }))
  const table = useMemo<readonly Control[]>(() => [...BASE_CONTROLS, ...(controls ?? [])], [controls])
  const bound = useMemo(() => (holdSelect === undefined ? [FRESH_PRESS, ...table] : [FRESH_PRESS, PRESS_CONTROL, ...table.map(withoutPress)]), [table, holdSelect])
  const context = useMemo<FocusContextValue>(() => ({ engine, controls: table, letters }), [engine, table, letters])

  useLayoutEffect(() => engine.setOnBack(onBack), [engine, onBack])
  useLayoutEffect(
    () =>
      engine.setButtons({
        remote,
        hold: holdSelect,
        key: actionsOn(table, ({ keys }) => keys?.includes(PRESS_KEY)),
        pad: actionsOn(table, ({ buttons }) => buttons?.includes(PRESS_BUTTON)),
        media: actionsOn(table, ({ keys }) => keys?.includes('MediaPlayPause')),
      }),
    [engine, remote, holdSelect, table],
  )

  const fresh = useRef(false)
  const { pad } = useControls({
    controls: bound,
    dominantStick: true,
    onButtonUp: (button) => {
      if (button === PRESS_BUTTON) engine.letGo('pad')
    },
    onAction: (action, source) => {
      if (action === PRESS) return engine.press(source)
      if (action === FRESH) {
        fresh.current = true
        return false
      }
      const repeat = !fresh.current
      fresh.current = false
      return engine.act(action, source, { repeat })
    },
  })

  useEffect(() => {
    if (pad !== 'connected') engine.padGone()
  }, [engine, pad])

  return (
    <FocusContext value={context}>
      <PadContext value={pad}>
        <EngineOnPage engine={engine} />
        {children}
        <EngineAfterPage engine={engine} />
        <FocusRing />
      </PadContext>
    </FocusContext>
  )
}
