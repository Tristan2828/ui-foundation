// A table inside a record: its list of related records, the ten newest
// under a section's heading, then View all N to the whole list filtered to
// this record, so a long care log doesn't push the rest of the record away.
// A DataTable with `limit` and `viewAll` and nothing to page or sort: the
// app's query asks for `limit` rows, newest first, and the total.
//
// Or the record's own rows (an account's balances, an item's prices),
// every one of them (`limit={null}`), each value edited in its cell (cell
// pattern 18), Delete a row action, `add` a row at the foot, and no
// `opens`: the rows open nothing. Grouped (an invoice's lines by kind),
// each heading can carry the group's own sums under their columns
// (`groupTotals`), with `totals` (one row or several) at the foot.
//
//   <RelatedTable
//     columns={VISIT_COLUMNS}
//     opens={{ kind: 'dialog', to: (visit) => `/health/visits/${visit.id}` }}
//     query={visits}
//     emptyTitle="No visits yet"
//     viewAll={{ to: `/health/visits?provider=${provider.id}` }}
//   />
import { useMemo } from 'react'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { DataTable, type DataTableOpens, type DataTableProps } from './data-table'
import { rowsOf } from './query-state'
import type { DataTableViewAll } from './data-table-tools'

export type RelatedTableProps<TData extends Record<string, unknown>> = Pick<
  DataTableProps<TData>,
  | 'columns'
  | 'query'
  | 'data'
  | 'total'
  | 'isLoading'
  | 'error'
  | 'onRetry'
  | 'emptyTitle'
  | 'emptyDescription'
  | 'emptyAction'
  | 'getRowId'
  | 'visibleColumns'
  | 'highlightRow'
  | 'rowActions'
  | 'rowName'
  | 'phoneRow'
  | 'onRowClick'
  | 'width'
  | 'add'
  | 'detailPanel'
  | 'detailLabel'
  | 'detailWidth'
  | 'detailRow'
  | 'onDetailRowChange'
  | 'header'
  | 'totals'
  | 'groupBy'
  | 'groupSummary'
  | 'groupTotals'
  | 'aria-label'
> & {
  /** How a row opens its record, as on every list. Left out for a record's own rows, which open nothing. */
  opens?: DataTableOpens<TData>
  /** The most rows shown: 10 unless set; `null` for all of them (a record's own rows), with no View all. */
  limit?: number | null
  /** The whole list, filtered to this record: shown when `total` is over `limit`. */
  viewAll?: DataTableViewAll
}

const noop = () => {}
const NO_SORT: never[] = []

export function RelatedTable<TData extends Record<string, unknown>>({
  columns,
  limit = 10,
  ...props
}: RelatedTableProps<TData>) {
  // The headers aren't sort buttons: the newest come first, and View all
  // has the list's own sorting.
  const unsorted = useMemo(
    () => columns.map((column) => ({ ...column, enableSorting: false }) as LegacyColumnDef<TData, unknown>),
    [columns],
  )
  return (
    <DataTable
      {...props}
      columns={unsorted}
      limit={limit ?? Infinity}
      page={1}
      pageSize={limit ?? Math.max(1, (props.data ?? rowsOf(props.query?.data) ?? []).length)}
      onPageChange={noop}
      sorting={NO_SORT}
      onSortingChange={noop}
    />
  )
}
