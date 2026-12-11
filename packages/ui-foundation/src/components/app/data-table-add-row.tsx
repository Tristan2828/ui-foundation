// DataTable's `add`: a row at the table's foot for adding one of a
// record's own rows (an account's balances, an item's prices), its fields
// under the columns they fill. The fields are the app's own controls and
// state; the row runs the rest: Enter in a field or the button adds, the
// button says Adding… while it runs, a refusal shows under the row, and a
// row added puts the focus back on the first field for the next one.
import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { PlusIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { TableCell, TableFooter, TableRow } from '@/components/ui/table'

export type DataTableAdd = {
  /**
   * The new row's fields, keyed by the id of the column each sits under:
   * the app's own controls (an Input, a DateField, a ChoiceButtons), each
   * with its own accessible name ("New balance: amount") and its value in
   * the app's state.
   */
  cells: Partial<Record<string, ReactNode>>
  /** The button's words, e.g. "Add Balance". */
  label: string
  /**
   * Adds the row from the app's state: the create mutation's
   * `mutateAsync`. A rejection (an AppError) shows its message under the
   * row and keeps the fields; a resolve clears the message, and the app
   * empties its fields. Return a message instead to refuse before anything
   * is sent (a required field left blank).
   */
  onAdd: () => Promise<unknown> | string | null | undefined | void
}

type Column = { id: string; align?: 'center' | 'right' }

const ALIGN_CLASS = { center: 'text-center', right: 'text-right' } as const

// The row: a muted tint so it reads as not yet a row, on the body's
// density; the button's column takes what the fields leave.
const ADD_FOOTER_CLASS = 'border-t border-border bg-transparent font-normal'
const ADD_ROW_CLASS = 'bg-muted/40 hover:bg-muted/40'
const ADD_CELL_CLASS = 'py-1.5 align-top'

// Enter adds from a text field. A control that takes Enter for itself
// (a date box committing its day, a combobox picking) marks it handled.
const ENTER_SKIP = 'textarea, button, [role="combobox"][aria-expanded="true"]'

function errorText(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' && error.message) return error.message
  return 'The row could not be added.'
}

/**
 * The column the button goes in: the first one after the last field, or
 * the last column when the fields fill every one.
 */
function addButtonColumn(columns: readonly Column[], cells: DataTableAdd['cells']) {
  let last = -1
  columns.forEach((column, index) => {
    if (cells[column.id] !== undefined) last = index
  })
  return Math.min(last + 1, columns.length - 1)
}

export function DataTableAddRow({
  add,
  columns,
  cellClassName,
}: {
  add: DataTableAdd
  columns: readonly Column[]
  /** A pinned edge's opaque cell, by column index. */
  cellClassName?: (index: number) => string | undefined
}) {
  const row = useRef<HTMLTableRowElement>(null)
  const [pending, setPending] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const buttonAt = addButtonColumn(columns, add.cells)

  const submit = async () => {
    if (pending) return
    let result: ReturnType<DataTableAdd['onAdd']>
    try {
      result = add.onAdd()
    } catch (error) {
      setProblem(errorText(error))
      return
    }
    if (typeof result === 'string') {
      setProblem(result)
      return
    }
    if (!result || typeof (result as Promise<unknown>).then !== 'function') {
      setProblem(null)
      return
    }
    setPending(true)
    try {
      await result
      setProblem(null)
      row.current?.querySelector<HTMLElement>('input, select, textarea, button, [tabindex]:not([tabindex="-1"])')?.focus()
    } catch (error) {
      setProblem(errorText(error))
    } finally {
      setPending(false)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.key !== 'Enter' || event.defaultPrevented || event.nativeEvent.isComposing) return
    const target = event.target as HTMLElement
    if (target.tagName !== 'INPUT' || target.closest(ENTER_SKIP)) return
    event.preventDefault()
    void submit()
  }

  return (
    <TableFooter data-slot="table-add" className={ADD_FOOTER_CLASS}>
      <TableRow ref={row} data-slot="table-add-row" aria-busy={pending || undefined} className={ADD_ROW_CLASS} onKeyDown={onKeyDown}>
        {columns.map((column, index) => (
          <TableCell key={column.id} className={cn(ADD_CELL_CLASS, column.align && ALIGN_CLASS[column.align], cellClassName?.(index))}>
            {index === buttonAt ? (
              <span className={cn('flex items-center gap-2', column.align === 'right' && 'justify-end')}>
                {add.cells[column.id]}
                <Button size="sm" disabled={pending} onClick={() => void submit()}>
                  <PlusIcon aria-hidden="true" />
                  {pending ? 'Adding…' : add.label}
                </Button>
              </span>
            ) : (
              add.cells[column.id]
            )}
          </TableCell>
        ))}
      </TableRow>
      {problem && (
        <TableRow data-slot="table-add-error" className="hover:bg-transparent">
          <TableCell colSpan={columns.length} className="py-1 whitespace-normal">
            <p role="alert" className="type-body text-destructive">
              {problem}
            </p>
          </TableCell>
        </TableRow>
      )}
    </TableFooter>
  )
}
