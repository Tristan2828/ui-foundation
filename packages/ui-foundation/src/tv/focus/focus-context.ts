import { createContext, useContext } from 'react'
import type { Control, PadState } from '@/hooks/use-controls'
import type { FocusEngine } from './engine'

export type FocusContextValue = {
  engine: FocusEngine
  /** The kit's base table followed by the app's: what a hint bar lists. */
  controls: readonly Control[]
  letters: 'xbox' | 'nintendo'
}

export const FocusContext = createContext<FocusContextValue | null>(null)

/** The controller's state, apart from the rest so only what shows it draws again. */
export const PadContext = createContext<PadState>('none')

/** The key of the FocusGroup around; null on the page itself. */
export const FocusGroupContext = createContext<string | null>(null)

export function useFocusContext(): FocusContextValue {
  const value = useContext(FocusContext)
  if (!value) throw new Error('A couch part needs a <FocusProvider> above it (TvShell has one).')
  return value
}
