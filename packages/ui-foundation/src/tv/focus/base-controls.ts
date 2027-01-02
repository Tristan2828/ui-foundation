import type { Control } from '@/hooks/use-controls'
import type { Direction } from './rules'

export type BaseAction = Direction | 'select' | 'back'

/** The actions every couch app has, with their keys, buttons and names on a remote: what `FocusProvider` binds before the app's own. For a legend or a guide, never for `controls`. */
export const BASE_CONTROLS: readonly Control<BaseAction>[] = [
  { action: 'up', keys: ['ArrowUp'], buttons: ['up', 'lsUp'], remote: 'Up', repeat: true },
  { action: 'down', keys: ['ArrowDown'], buttons: ['down', 'lsDown'], remote: 'Down', repeat: true },
  { action: 'left', keys: ['ArrowLeft'], buttons: ['left', 'lsLeft'], remote: 'Left', repeat: true },
  { action: 'right', keys: ['ArrowRight'], buttons: ['right', 'lsRight'], remote: 'Right', repeat: true },
  { action: 'select', keys: ['Enter'], buttons: ['south'], remote: 'OK' },
  { action: 'back', keys: ['Escape', 'Backspace', 'BrowserBack'], buttons: ['east'], remote: 'Back' },
]
