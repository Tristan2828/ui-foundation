// What the on-screen keyboard's keys are and what a press types. No React:
// key-grid.tsx draws it.

import type { InputMode } from '../focus/engine'

export type KeyboardLayout = 'search' | 'full'

/** Off, the next letter only, or every letter. */
export type Shift = 'off' | 'next' | 'locked'

export const SEARCH_KEYS = ['abcdefghi', 'jklmnopqr', 'stuvwxyz0', '123456789'] as const

/** The full layout's two pages, on the same cells, so a change of page keeps focus where it is. */
export const LETTER_KEYS = ['1234567890', 'qwertyuiop', "asdfghjkl'", 'zxcvbnm-.,'] as const
export const SYMBOL_KEYS = ['1234567890', '&?!:;"()/@', '#+*=%$_~<>', "-.,'[]{}|\\"] as const

/** Whether typing is on the keys drawn on screen: with the pad or a remote. With a keyboard or the mouse it is in a text box. */
export const typesOnScreen = (mode: InputMode) => mode === 'pad' || mode === 'remote'

export const isLetter = (key: string) => /^[a-z]$/.test(key)
export const isDigit = (key: string) => /^\d$/.test(key)

const NEXT_SHIFT: Record<Shift, Shift> = { off: 'next', next: 'locked', locked: 'off' }
export const cycleShift = (shift: Shift): Shift => NEXT_SHIFT[shift]

/** What a key types, and so what it shows, with Shift as it is. */
export const typedBy = (key: string, shift: Shift) => (isLetter(key) && shift !== 'off' ? key.toUpperCase() : key)

/** Shift once `key` is typed: a letter uses up "next letter only". */
export const shiftAfter = (key: string, shift: Shift): Shift => (shift === 'next' && isLetter(key) ? 'off' : shift)

/** The text without its last character, a pair of surrogates counting as one. */
export const withoutLast = (text: string) => Array.from(text).slice(0, -1).join('')
