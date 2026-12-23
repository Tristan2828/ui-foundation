// When a player's chrome shows: React-free, so its rules are unit tested
// with fake timers (tests/tv-player.test.ts). use-idle-chrome.ts owns one.

export type IdleChromeOptions = { hideAfterMs: number; hold: boolean }

export type IdleChrome = ReturnType<typeof createIdleChrome>

export function createIdleChrome() {
  const listeners = new Set<() => void>()
  let options: IdleChromeOptions = { hideAfterMs: 3500, hold: false }
  let visible = true
  let running = false
  let timer: ReturnType<typeof setTimeout> | undefined
  // One press bumps more than once: the engine's activity, then the screen's
  // own handler asking. All of them get what was true before the first.
  let before: boolean | null = null

  const set = (next: boolean) => {
    if (next === visible) return
    visible = next
    for (const listener of listeners) listener()
  }

  const arm = () => {
    clearTimeout(timer)
    if (running && !options.hold) timer = setTimeout(() => set(false), options.hideAfterMs)
  }

  return {
    visible: () => visible,
    /** Shows it and starts the wait again. Returns whether it was showing before this press. */
    bump: (): boolean => {
      if (before === null) {
        before = visible
        queueMicrotask(() => {
          before = null
        })
      }
      const was = before
      set(true)
      arm()
      return was
    },
    /** A hold shows it for as long as it lasts; the wait starts over when it ends. */
    configure: (next: IdleChromeOptions) => {
      if (next.hold === options.hold && next.hideAfterMs === options.hideAfterMs) return
      const holdChanged = next.hold !== options.hold
      options = next
      if (holdChanged) set(true)
      arm()
    },
    /** Starts the wait. Returns the stop. */
    start: () => {
      running = true
      arm()
      return () => {
        running = false
        clearTimeout(timer)
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
  }
}
