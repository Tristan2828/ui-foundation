import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { MemoryRouter } from 'react-router'
import { DataTable } from '@/components/app/data-table'
import { FilterBar } from '@/components/app/filter-bar'
import { ListHeader } from '@/components/app/list-header'
import { Badge } from '@/components/ui/badge'

// Options for a framed list's columns while a search narrows its rows
// (default `width="content"`): docs/options/601.md. "Before" is the list
// with nothing typed; each option is the same list with "ba" typed. The
// behaviour is drawn here, not by DataTable: holding the widths collapses
// the rows the search leaves out (`visibility: collapse`, which keeps
// their say in the column widths), and the frame's floor is the width
// the list had before typing, measured and then typed into. The pick is
// built later.

type Status = 'thriving' | 'watch' | 'resting' | 'gone'
const STATUS_LABELS: Record<Status, string> = { thriving: 'Thriving', watch: 'Watch', resting: 'Resting', gone: 'Gone' }
const STATUS_BADGE: Record<Status, 'tinted-success' | 'tinted-warning' | 'tinted-info' | 'outline'> = {
  thriving: 'tinted-success',
  watch: 'tinted-warning',
  resting: 'tinted-info',
  gone: 'outline',
}

type Plant = { id: number; name: string; status: Status; rooms: string; light: string; kind: string; watered: string }

const PLANTS: Plant[] = [
  { id: 1, name: 'Fiddle leaf fig', status: 'thriving', rooms: 'Hall', light: 'Bright', kind: 'Foliage', watered: 'Nov 9' },
  { id: 2, name: 'Basil', status: 'watch', rooms: 'Kitchen', light: 'Bright', kind: 'Herb', watered: 'Nov 10' },
  { id: 3, name: 'Snake plant', status: 'resting', rooms: 'Bedroom, Office', light: 'Low', kind: 'Succulent', watered: 'Oct 28' },
  { id: 4, name: 'Peace lily', status: 'thriving', rooms: 'Office', light: 'Medium', kind: 'Flowering', watered: 'Nov 8' },
  { id: 5, name: 'A pothos with a very long name from the market', status: 'thriving', rooms: 'Kitchen, Hall, Porch', light: 'Medium', kind: 'Foliage', watered: 'Nov 7' },
  { id: 6, name: 'Bay laurel', status: 'watch', rooms: 'Porch', light: 'Bright', kind: 'Herb', watered: 'Nov 2' },
  { id: 7, name: 'Rosemary', status: 'gone', rooms: 'Porch', light: 'Bright', kind: 'Herb', watered: 'Sep 30' },
  { id: 8, name: 'Jade', status: 'watch', rooms: 'Office', light: 'Bright', kind: 'Succulent', watered: 'Nov 1' },
]

const columns: LegacyColumnDef<Plant, unknown>[] = [
  { accessorKey: 'name', header: 'Name', cell: ({ row }) => <span className="font-medium">{row.original.name}</span> },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => <Badge variant={STATUS_BADGE[row.original.status]}>{STATUS_LABELS[row.original.status]}</Badge>,
  },
  { accessorKey: 'rooms', header: 'Rooms', enableSorting: false },
  { accessorKey: 'light', header: 'Light' },
  { accessorKey: 'kind', header: 'Kind' },
  { accessorKey: 'watered', header: 'Watered' },
]

type Mode = 'before' | 'hold-widths' | 'frame-floor' | 'refit'

const noop = () => {}

function PlantsList({ mode }: { mode: Mode }) {
  // The frame's floor: the width the list had before typing, measured
  // once its fonts are in, then "ba" is typed.
  const root = useRef<HTMLDivElement>(null)
  const [floor, setFloor] = useState<number | null>(null)
  useEffect(() => {
    if (mode !== 'frame-floor') return
    void document.fonts.ready.then(() => {
      const frame = root.current?.querySelector('[data-look="framed"]')
      if (frame) setFloor(Math.round(frame.getBoundingClientRect().width))
    })
  }, [mode])
  const term = mode === 'before' || (mode === 'frame-floor' && floor === null) ? '' : 'ba'
  const matches = PLANTS.filter((plant) => plant.name.toLowerCase().includes(term))
  // Holding the widths: every loaded row stays in the table, the ones the
  // search leaves out collapsed.
  const data = mode === 'hold-widths' ? PLANTS : matches
  const hidden = mode === 'hold-widths' ? PLANTS.filter((plant) => !matches.includes(plant)) : []
  const collapse = hidden.map((plant) => `tr[data-row-key="${plant.id}"]`).join(', ')
  const style = floor === null ? undefined : ({ '--data-table-last-width': `${floor}px` } as CSSProperties)
  return (
    <div ref={root} style={style}>
      {collapse && <style>{`${collapse} { visibility: collapse; }`}</style>}
      <DataTable
        look="framed"
        pageHeader={<ListHeader title="Houseplants" newAction={{ label: 'New plant', onClick: noop }} />}
        columns={columns}
        opens={{ kind: 'page', to: (plant) => `/plants/${plant.id}` }}
        toolbar={<FilterBar search={{ value: term, onChange: noop, placeholder: 'Search by name' }} />}
        columnsMenu={{ storageKey: 'fixtures:options-601:columns' }}
        data={data}
        total={matches.length}
        page={1}
        pageSize={50}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        error={null}
        getRowId={(plant) => String(plant.id)}
        emptyTitle="No plants match your search"
      />
    </div>
  )
}

const meta: Meta = {
  title: 'Options/601',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}

export default meta

export const Before0: StoryObj = { name: 'Before typing, for comparison', render: () => <PlantsList mode="before" /> }

export const Option1HoldWidths: StoryObj = { name: '1. The columns hold their widths', render: () => <PlantsList mode="hold-widths" /> }

export const Option2FrameFloor: StoryObj = { name: '2. The frame holds its width, the columns spread', render: () => <PlantsList mode="frame-floor" /> }

export const Option3Refit: StoryObj = { name: '3. Leave it: the columns re-fit', render: () => <PlantsList mode="refit" /> }
