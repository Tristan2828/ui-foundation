import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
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

const BASE_CONTROLS: readonly Control[] = [
  { action: 'up', keys: ['ArrowUp'], buttons: ['up', 'lsUp'], repeat: true },
  { action: 'down', keys: ['ArrowDown'], buttons: ['down', 'lsDown'], repeat: true },
  { action: 'left', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft'], repeat: true },
  { action: 'right', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], repeat: true },
  { action: 'select', keys: ['Enter'], buttons: ['south'] },
  { action: 'back', keys: ['Escape', 'Backspace', 'BrowserBack'], buttons: ['east'] },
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
  children: ReactNode
}

/** One focused item across everything inside, moved by a pad, the arrow keys and the mouse. Inside the Router. */
export function FocusProvider<A extends string>({ controls, onBack, letters = 'xbox', children }: FocusProviderProps<A>) {
  const [engine] = useState(createFocusEngine)
  const table = useMemo<readonly Control[]>(() => [...BASE_CONTROLS, ...(controls ?? [])], [controls])
  const bound = useMemo(() => [FRESH_PRESS, ...table], [table])
  const context = useMemo<FocusContextValue>(() => ({ engine, controls: table, letters }), [engine, table, letters])

  useLayoutEffect(() => engine.setOnBack(onBack), [engine, onBack])

  const fresh = useRef(false)
  const { pad } = useControls({
    controls: bound,
    dominantStick: true,
    onAction: (action, source) => {
      if (action === FRESH) {
        fresh.current = true
        return false
      }
      const repeat = !fresh.current
      fresh.current = false
      return engine.act(action, source, { repeat })
    },
  })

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
