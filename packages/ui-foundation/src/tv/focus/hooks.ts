import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type KeyboardEvent } from 'react'
import { useLocation } from 'react-router'
import type { Control, PadState } from '@/hooks/use-controls'
import type { FocusActions, Handlers, InputMode, RestoreHold } from './engine'
import { FocusGroupContext, PadContext, useFocusContext } from './focus-context'

const wordsIn = ({ actions, does }: Handlers) =>
  JSON.stringify([does, Object.entries(actions ?? {}).map(([action, handler]) => [action, typeof handler === 'object' ? handler.does : undefined])])

/** Keeps a group's handlers (null: the page's) in the engine while the caller is mounted. */
export function useGroupHandlers(group: string | null, { actions, onClose, backTo, isToast, toastUndo }: Omit<Handlers, 'does'>) {
  const { engine } = useFocusContext()
  const handlers = useRef<Handlers>({})
  useLayoutEffect(() => {
    const changed = wordsIn(handlers.current) !== wordsIn({ actions })
    Object.assign(handlers.current, { actions, onClose, backTo, isToast, toastUndo })
    if (changed) engine.handlersChanged({ group })
  })
  useLayoutEffect(() => {
    const remove = engine.addGroup(group, handlers.current)
    engine.handlersChanged({ group })
    return () => {
      remove()
      engine.handlersChanged({ group })
    }
  }, [engine, group])
}

export type UseFocusableOptions = {
  /** The item's key, unique among the items drawn at once. */
  id: string
  onSelect?: () => void
  /** A hint bar's words for `select`. */
  does?: string
  actions?: FocusActions<string>
  /** Its group's current one: the open section, the chosen tab. */
  current?: boolean
  /** Where a group with `enter="first"` starts. */
  start?: boolean
  /** Focus passes it by, and a click does nothing. */
  disabled?: boolean
}

/** What an element needs to be an item of the focus engine. Spread `props` on it. */
export function useFocusable({ id, onSelect, does, actions, current = false, start = false, disabled = false }: UseFocusableOptions) {
  const { engine } = useFocusContext()
  const handlers = useRef<Handlers>({})
  useLayoutEffect(() => {
    const changed = wordsIn(handlers.current) !== wordsIn({ actions, does })
    Object.assign(handlers.current, { actions, does })
    if (changed) engine.handlersChanged({ item: id })
  })
  useLayoutEffect(() => engine.addItem(id, handlers.current), [engine, id])

  return {
    props: {
      'data-focus-item': disabled ? undefined : id,
      'data-focus-current': current ? '' : undefined,
      'data-focus-start': start ? '' : undefined,
      tabIndex: -1 as const,
      onClick: () => {
        if (!disabled) onSelect?.()
      },
      onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
        // A native button or link presses itself, and a press already taken is over.
        if (event.defaultPrevented || event.repeat || event.target !== event.currentTarget) return
        if (event.key !== 'Enter' && event.key !== ' ') return
        if (event.currentTarget.matches('button, a[href]')) return
        event.preventDefault()
        event.currentTarget.click()
      },
    },
  }
}

export type UseFocus = {
  /** Focuses a drawn item; false when it isn't drawn. */
  focus: (key: string) => boolean
  /** Focuses the first of `keys` that is drawn, or enters `group`, as soon as one can be. Ends when the user moves or the history entry changes. */
  request: (keys: readonly string[], options?: { group?: string }) => void
  focusedKey: () => string | null
}

export function useFocus(): UseFocus {
  const { engine } = useFocusContext()
  return useMemo(() => ({ focus: engine.focus, request: engine.request, focusedKey: engine.focusedKey }), [engine])
}

/** The focused item's key, re-rendering as it changes: for a "57 of 125". */
export function useFocusedKey(): string | null {
  const { engine } = useFocusContext()
  return useSyncExternalStore(engine.subscribe, engine.focusedKey, engine.focusedKey)
}

/** Whether focus is in the group with this name, however deep. */
export function useFocusWithin(name: string): boolean {
  const { engine } = useFocusContext()
  const read = () => engine.isWithin(name)
  return useSyncExternalStore(engine.subscribe, read, read)
}

/** Whether a controller is there: `connected`, `none`, or `unsupported` for one the browser can't map. */
export function usePad(): PadState {
  return useContext(PadContext)
}

/** Which of the pad, the keys (`remote` when they are a TV's own remote) and the mouse is in use. */
export function useInputMode(): InputMode {
  const { engine } = useFocusContext()
  return useSyncExternalStore(engine.subscribe, engine.mode, engine.mode)
}

/** Takes actions while mounted: inside a FocusGroup, while focus is in it; outside any, for the page. */
export function useFocusActions(actions: FocusActions<string>): void {
  useGroupHandlers(useContext(FocusGroupContext), { actions })
}

/**
 * Lands focus where it was when the page was last here (Back, a reload),
 * once `ready`; with that item gone, on the first of `fallback` that is
 * drawn, else in the page's `content` group. Nothing is focused until then.
 */
export function useFocusRestore({ ready, fallback }: { ready: boolean; fallback?: readonly string[] }): void {
  const { engine } = useFocusContext()
  const entry = useLocation().key
  const latest = useRef(fallback)
  const hold = useRef<RestoreHold | null>(null)
  const heldFor = useRef<string | null>(null)
  useLayoutEffect(() => {
    latest.current = fallback
  })
  useLayoutEffect(() => {
    const held = engine.hold({ stay: heldFor.current !== null && heldFor.current !== entry })
    hold.current = held
    heldFor.current = entry
    return () => {
      if (held) engine.drop(held)
    }
  }, [engine, entry])
  useLayoutEffect(() => {
    if (ready && hold.current) engine.release(hold.current, latest.current ?? [])
  }, [engine, entry, ready])
}

// For the kit's own parts; not exported from the entry.

/** What an action does now, in the words of whoever would take it: a hint bar's. */
export function useDoesNow(actions: readonly string[]): (string | undefined)[] {
  const { engine } = useFocusContext()
  const read = useCallback(() => JSON.stringify(actions.map((action) => engine.doesNow(action) ?? null)), [engine, actions])
  const now = useSyncExternalStore(engine.subscribe, read, read)
  return useMemo(() => (JSON.parse(now) as (string | null)[]).map((words) => words ?? undefined), [now])
}

/** Names a control's button on a TV's remote, or undefined: `Hold OK` only while a hold runs that action. */
export function useRemoteName(): (control: Control) => string | undefined {
  const { engine } = useFocusContext()
  const held = useSyncExternalStore(engine.subscribe, engine.holdNow, engine.holdNow)
  return ({ action, remote }) => (remote === 'Hold OK' && action !== held ? undefined : remote)
}

/** Whether a toast's Undo can be pressed now: not under an open menu or dialog. */
export function useHearsToasts(): boolean {
  const { engine } = useFocusContext()
  return useSyncExternalStore(engine.subscribe, engine.hearsToasts, engine.hearsToasts)
}

/** Calls back on every action and every mouse move, whatever they do. */
export function useFocusActivity(onActivity: () => void): void {
  const { engine } = useFocusContext()
  const latest = useRef(onActivity)
  useEffect(() => {
    latest.current = onActivity
  })
  useEffect(() => engine.onActivity(() => latest.current()), [engine])
}
