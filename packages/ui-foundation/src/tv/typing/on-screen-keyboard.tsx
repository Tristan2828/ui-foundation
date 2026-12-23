import { useState } from 'react'
import { KeyGrid, type KeyGridProps } from './key-grid'

export type OnScreenKeyboardProps = KeyGridProps

/**
 * Keys to type with from a couch, as a group in a page: `search`, the
 * alphabet in capitals that types lower case, or `full`, a QWERTY with
 * Shift and a page of symbols. Back deletes one character while the text
 * differs from what it was when the keyboard appeared, then calls
 * `onCancel`, or passes; Escape does that at once. The app's actions named by `spaceAction`,
 * `submitAction`, `shiftAction` and `pageAction` are shortcuts to those keys.
 */
export function OnScreenKeyboard(props: OnScreenKeyboardProps) {
  const [opened] = useState(props.value)
  return <KeyGrid {...props} opened={opened} />
}
