// The save a `<Markdown>` hands its ticked text to when it isn't given
// `onTasksChange`: set by a long-text value edited in place (EditableValue,
// EntityView's section with a long-text `edit`) around what it shows, so
// the text's task boxes tick wherever the text can be edited, saving
// through the same save as its editor. Null where nothing can save.
import { createContext } from 'react'

export type TasksSave = (markdown: string) => Promise<unknown>

export const MarkdownTasksSaveContext = createContext<TasksSave | null>(null)
