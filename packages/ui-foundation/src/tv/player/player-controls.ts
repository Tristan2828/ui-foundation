import type { Control } from '@/hooks/use-controls'

export type PlayerAction =
  | 'playPause'
  | 'seekBack'
  | 'seekForward'
  | 'seekBackLong'
  | 'seekForwardLong'
  | 'chapterPrev'
  | 'chapterNext'
  | 'chapters'
  | 'captions'
  | 'menu'

/** What `seekBack` and `seekForward` move by. */
export const SEEK_SECONDS = 10
/** What `seekBackLong` and `seekForwardLong` move by. */
export const SEEK_LONG_SECONDS = 60

/**
 * A player's keys and buttons, for an app to add to its controls table, all
 * or some. `playPause` shares the pad's bottom button with `select`, and a
 * press fires both, as OK does on a TV's remote: a player takes `playPause`
 * and leaves `select` alone.
 */
export const PLAYER_CONTROLS: readonly Control<PlayerAction>[] = [
  { action: 'playPause', keys: ['Space', 'k', 'Enter', 'MediaPlayPause'], buttons: ['south'], remote: 'Play/Pause' },
  { action: 'seekBack', keys: ['j', 'MediaRewind'], buttons: ['l1'], remote: 'Rewind', repeat: true },
  { action: 'seekForward', keys: ['l', 'MediaFastForward'], buttons: ['r1'], remote: 'Fast-Forward', repeat: true },
  { action: 'seekBackLong', keys: ['Ctrl+ArrowLeft'], buttons: ['l2'] },
  { action: 'seekForwardLong', keys: ['Ctrl+ArrowRight'], buttons: ['r2'] },
  { action: 'chapterPrev', keys: ['[', 'PageUp'] },
  { action: 'chapterNext', keys: [']', 'PageDown'] },
  { action: 'chapters', keys: ['x'], buttons: ['west'] },
  { action: 'captions', keys: ['c'], buttons: ['north'] },
  { action: 'menu', keys: ['m'], buttons: ['start'], remote: 'Hold OK' },
]
