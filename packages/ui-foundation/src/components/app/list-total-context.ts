// The list's total, handed by DataTable to what it draws as its
// `pageHeader`, so a ListHeader there shows the count beside its title
// (the list standard's L12) without the app passing `count`. Undefined
// outside a table, and while the table is loading or has failed.
import { createContext } from 'react'

export const ListTotalContext = createContext<number | undefined>(undefined)
