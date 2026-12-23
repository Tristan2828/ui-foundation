import { createContext } from 'react'

/** The app's action that undoes, by its name in the app's controls table (TvToaster's `undoAction`). */
export const UndoActionContext = createContext('undo')
