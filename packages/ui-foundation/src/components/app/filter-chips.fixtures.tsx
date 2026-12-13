import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { Button } from '@/components/ui/button'
import { useTableUrlState } from '@/hooks/use-table-url-state'
import { FilterBar, FilterMultiChoice, FilterSelect } from './filter-bar'
import { useFilterChip } from './filter-chips'
import { FilterDate } from './filter-date'
import { SecondaryFilters } from './secondary-filters'

// Filters that make their own chips (filter-chips.ts), on a list whose
// filters live in the URL (useTableUrlState, under a memory router, where
// two setters in one tick would lose all but the last):
// - Reporting, ReportingFiltered: FilterBar with no `primaryActive`,
//   `active`, `onClear` or `onClearAll`. Status and Rooms in the bar,
//   Light, Watered and a hand-made Has Notes switch (`useFilterChip`)
//   behind Filters. "Hide Light Filter" unmounts Light.
// - AppChips: the same list passing its own chips and Clear All, which
//   win: its chip says "Picked: Thriving", and its Clear All counts.
// - SecondaryAlone: SecondaryFilters on its own, with no `active`.
// The address under the bar is the list's URL query.

const STATUS_OPTIONS = [
  { value: 'thriving', label: 'Thriving' },
  { value: 'watch', label: 'Watch' },
  { value: 'resting', label: 'Resting' },
]
const LIGHT_OPTIONS = [
  { value: 'Bright', label: 'Bright' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Low', label: 'Low' },
]
const ROOMS = ['Hall', 'Kitchen', 'Office', 'Porch']
const FILTERS = ['status', 'light', 'watered', 'notes'] as const
const MULTI = ['rooms'] as const

// A control the package doesn't know, reporting itself with useFilterChip.
function HasNotesSwitch({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  useFilterChip(on ? 'Has Notes' : null, () => onChange(false))
  return (
    <Button variant={on ? 'secondary' : 'outline'} aria-pressed={on} onClick={() => onChange(!on)}>
      Has Notes
    </Button>
  )
}

function ReportingList({ appChips = false }: { appChips?: boolean }) {
  const list = useTableUrlState(FILTERS, MULTI)
  const { filters, multiFilters, setFilter, setFilters, setMultiFilter } = list
  const location = useLocation()
  const [lightShown, setLightShown] = useState(true)
  const [appClears, setAppClears] = useState(0)
  const own = appChips
    ? {
        primaryActive: [
          ...(filters.status ? [{ id: 'status', label: `Picked: ${filters.status}`, onRemove: () => setFilter('status', '') }] : []),
          ...(multiFilters.rooms.length ? [{ id: 'rooms', label: `${multiFilters.rooms.length} rooms`, onRemove: () => setMultiFilter('rooms', []) }] : []),
        ],
        onClearAll: () => {
          setAppClears((count) => count + 1)
          setFilters({ status: '', light: '', watered: '', notes: '', rooms: [] })
        },
      }
    : {}
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <FilterBar
        search={{ value: '', onChange: () => {}, placeholder: 'Search by name' }}
        primary={
          <>
            <FilterSelect label="Status" options={STATUS_OPTIONS} value={filters.status} onValueChange={(value) => setFilter('status', value)} />
            <FilterMultiChoice label="Rooms" options={ROOMS} value={multiFilters.rooms} onValueChange={(rooms) => setMultiFilter('rooms', rooms)} />
          </>
        }
        secondary={
          <>
            {lightShown && (
              <FilterSelect label="Light" options={LIGHT_OPTIONS} value={filters.light} onValueChange={(value) => setFilter('light', value)} />
            )}
            <FilterDate label="Watered" range={false} value={filters.watered} onValueChange={(value) => setFilter('watered', value)} />
            <HasNotesSwitch on={filters.notes === 'true'} onChange={(on) => setFilter('notes', on ? 'true' : '')} />
          </>
        }
        {...own}
      />
      <p className="type-body text-muted-foreground" data-testid="address">
        Address: {location.search || '(plain)'}
      </p>
      {appChips && (
        <p className="type-body" data-testid="app-clears">
          The app's Clear All: {appClears}
        </p>
      )}
      <div>
        <Button size="sm" variant="outline" onClick={() => setLightShown(!lightShown)}>
          {lightShown ? 'Hide Light Filter' : 'Show Light Filter'}
        </Button>
      </div>
    </div>
  )
}

function SecondaryAloneList() {
  const [light, setLight] = useState('Bright')
  const [status, setStatus] = useState('watch')
  return (
    <div className="flex flex-col gap-4 p-4">
      <h1 className="type-page-title">Houseplants</h1>
      <SecondaryFilters>
        <FilterSelect label="Status" options={STATUS_OPTIONS} value={status} onValueChange={setStatus} />
        <FilterSelect label="Light" options={LIGHT_OPTIONS} value={light} onValueChange={setLight} />
      </SecondaryFilters>
    </div>
  )
}

function InRouter({ element, path }: { element: React.ReactNode; path: string }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element }], { initialEntries: [path] }))
  return <RouterProvider router={router} />
}

const FILTERED = '/?status=watch&rooms=Hall&rooms=Office&light=Bright&watered=before-today'

const meta: Meta = {
  title: 'app/Filter chips',
  parameters: { layout: 'fullscreen' },
}
export default meta

export const Reporting: StoryObj = { render: () => <InRouter element={<ReportingList />} path="/" /> }

export const ReportingFiltered: StoryObj = { render: () => <InRouter element={<ReportingList />} path={FILTERED} /> }

export const AppChips: StoryObj = { render: () => <InRouter element={<ReportingList appChips />} path={`${FILTERED.replace('watch', 'thriving')}`} /> }

export const SecondaryAlone: StoryObj = { render: () => <SecondaryAloneList /> }
