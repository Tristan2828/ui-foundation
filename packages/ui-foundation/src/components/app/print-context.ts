// Whether what's rendering is a printed copy (PrintNotes, EntityView's
// Print Notes and usePrintNotes among them: print-notes-copy.tsx). Content that has a screen-only side reads it:
// <Markdown> keeps its headings plain and unfolded and its task boxes as
// pictures, since paper has nothing to click.
import { createContext, useContext } from 'react'

export const PrintingContext = createContext(false)

/** True inside a printed copy (PrintNotes): a record's notes, or a note. */
export function usePrinting() {
  return useContext(PrintingContext)
}
