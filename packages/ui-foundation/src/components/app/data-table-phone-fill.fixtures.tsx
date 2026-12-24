import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { Button } from '@/components/ui/button'
import { DataTable } from './data-table'

// `meta.fill` with columns folded under it on a phone (`meta.phoneUnder`),
// a button at the row's end: the name gives way to the button, at every
// density (e2e/data-table-phone-fill.spec.ts).
// - Folded: the dates fold under the name.
// - NotFolded: the same columns, none folding: the name keeps its 12rem and
//   the table scrolls sideways on a narrow screen.

type Removed = { id: number; name: string; updated: string; created: string }

const REMOVED: Removed[] = [
  { id: 1, name: 'Packing list', updated: 'Updated today, 9:15 PM', created: 'Created Nov 19, 2025' },
  { id: 2, name: 'What to carry on the long ridge walk when the weather may turn before the afternoon', updated: 'Updated Dec 2', created: 'Created Nov 28' },
]

const noop = () => {}

const removedColumns = (folded: boolean): LegacyColumnDef<Removed, unknown>[] => [
  { id: 'name', header: 'Name', meta: { fill: true }, cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  { id: 'updated', header: 'Updated', meta: folded ? { phoneUnder: 'name' } : undefined, cell: ({ row }) => row.original.updated },
  { id: 'created', header: 'Created', meta: folded ? { phoneUnder: 'name' } : undefined, cell: ({ row }) => row.original.created },
  {
    id: 'restore',
    header: () => <span className="sr-only">Actions</span>,
    meta: { align: 'right' },
    cell: ({ row }) => (
      <Button size="sm" variant="outline" aria-label={`Restore ${row.original.name}`}>
        Restore
      </Button>
    ),
  },
]
const FOLDED = removedColumns(true)
const NOT_FOLDED = removedColumns(false)

function RemovedList({ columns }: { columns: LegacyColumnDef<Removed, unknown>[] }) {
  return (
    <main className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title text-foreground">Removed</h1>
      <DataTable<Removed>
        columns={columns}
        width="full"
        opens={{ kind: 'rows' }}
        data={REMOVED}
        total={REMOVED.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="Nothing removed"
        aria-label="Removed"
      />
    </main>
  )
}

const meta: Meta = {
  title: 'app/DataTablePhoneFill',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}
export default meta

export const Folded: StoryObj = { render: () => <RemovedList columns={FOLDED} /> }

export const NotFolded: StoryObj = { render: () => <RemovedList columns={NOT_FOLDED} /> }
