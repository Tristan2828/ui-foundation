// What a list's search box needs of its rows: focus moved into them, so ↓
// in the box goes to the first row, where the list's own ↑ and ↓ take
// over. DataTable gives it to its `ref`, and to whatever its `toolbar`
// draws through this context (FilterBar's search reads it), so a search
// box in the table's own toolbar needs nothing passed.
import { createContext, useContext } from 'react'

export type DataTableHandle = {
  /**
   * Moves focus into the rows: the list's tab stop in a table whose rows
   * open (the picked row, else the first), else the first row's first
   * link or control (its title), the same in a phone's row list and a card
   * layout. False, with focus left where it was, while there's no row to
   * go to: loading, empty, failed, or a first row with nothing to focus.
   */
  focusRows: () => boolean
}

export const DataTableRowsContext = createContext<DataTableHandle | null>(null)

/** The rows of the DataTable whose toolbar this is drawn in, or null outside one. */
export function useDataTableRows(): DataTableHandle | null {
  return useContext(DataTableRowsContext)
}
