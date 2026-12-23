import { useEffect, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useFocusActivity } from '../focus/hooks'
import { createIdleChrome } from './idle-chrome'

export type UseIdleChromeOptions = {
  /** How long after the last press or mouse move it hides. Default 3500. */
  hideAfterMs?: number
  /** Keeps it showing: paused, a menu open, the end reached. */
  hold?: boolean
}

export type UseIdleChrome = {
  visible: boolean
  /**
   * Shows the chrome and starts the wait again, as every action and mouse
   * move does by itself. Called in an action's handler, it returns whether
   * the chrome was showing before that press, so the first press can only
   * reveal it: `if (!bump()) return`.
   */
  bump: () => boolean
}

/** Whether a player's or a reader's chrome shows: it hides once nothing has been pressed or moved for a while, and the cursor with it. */
export function useIdleChrome({ hideAfterMs = 3500, hold = false }: UseIdleChromeOptions = {}): UseIdleChrome {
  const [chrome] = useState(createIdleChrome)
  const visible = useSyncExternalStore(chrome.subscribe, chrome.visible, chrome.visible)
  useLayoutEffect(() => chrome.configure({ hideAfterMs, hold }), [chrome, hideAfterMs, hold])
  useEffect(() => chrome.start(), [chrome])
  useFocusActivity(chrome.bump)

  // styles/tv/player.css hides the cursor from this.
  useEffect(() => {
    if (visible) return
    const root = document.documentElement
    root.dataset.tvIdle = ''
    return () => {
      delete root.dataset.tvIdle
    }
  }, [visible])

  return { visible, bump: chrome.bump }
}
