import type { Meta, StoryObj } from '@/fixtures/types'
import { SearchIcon, SlidersHorizontalIcon, XIcon } from 'lucide-react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router'
import { FilterBar, FilterSelect } from '@/components/app/filter-bar'
import { MultiChoice } from '@/components/app/multi-choice'
import type { ActiveFilter } from '@/components/app/secondary-filters'
import { Button } from '@/components/ui/button'
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/components/ui/input-group'

// Options for where a list's filter chips and Clear All go once the
// filters make them themselves (FilterBar reading each control's label,
// value and clear): docs/options/619.md. Each option is the same
// houseplants bar with three filters on, two primary (Status: Watch,
// Rooms: Kitchen and Hall) and one behind Filters (Light: Bright): at the
// page's width, drawn by FilterBar, and on a phone, drawn here at 393px
// (FilterBar picks its phone layout from the screen). The phone is the
// same in every option. The chips are written out here, as an app does
// today: the pick is built later.

const STATUSES = [
  { value: 'thriving', label: 'Thriving' },
  { value: 'watch', label: 'Watch' },
  { value: 'resting', label: 'Resting' },
]
const ROOMS = ['Kitchen', 'Hall', 'Bedroom', 'Office', 'Porch']
const LIGHTS = [
  { value: 'Bright', label: 'Bright' },
  { value: 'Medium', label: 'Medium' },
  { value: 'Low', label: 'Low' },
]

type Look = 'today' | 'clear-all' | 'chip-row'

const noop = () => {}

const PRIMARY_CHIPS: ActiveFilter[] = [
  { id: 'status', label: 'Status: Watch', onRemove: noop },
  { id: 'rooms', label: 'Rooms: Kitchen, Hall', onRemove: noop },
]
const SECONDARY_CHIPS: ActiveFilter[] = [{ id: 'light', label: 'Light: Bright', onRemove: noop }]

// SecondaryFilters' chip.
function Chip({ label }: { label: string }) {
  return (
    <span className="inline-flex h-7 items-center gap-0.5 rounded-md bg-muted pr-0.5 pl-2 type-caption text-foreground">
      {label}
      <Button variant="ghost" size="icon-xs" aria-label={`Remove filter: ${label}`}>
        <XIcon aria-hidden="true" />
      </Button>
    </span>
  )
}

function Bar({ look }: { look: Look }) {
  const [rooms, setRooms] = useState(['Kitchen', 'Hall'])
  const bar = (
    <FilterBar
      search={{ value: '', onChange: noop, placeholder: 'Search by name' }}
      primary={
        <>
          <FilterSelect label="Status" options={STATUSES} value="watch" onValueChange={noop} />
          <MultiChoice
            label="Rooms"
            options={ROOMS}
            value={rooms}
            onValueChange={setRooms}
            placeholder="Any room"
            aria-label="Filter by rooms"
            className="w-52"
          />
        </>
      }
      secondary={<FilterSelect label="Light" options={LIGHTS} value="Bright" onValueChange={noop} />}
      active={look === 'chip-row' ? [] : SECONDARY_CHIPS}
      onClear={noop}
    />
  )
  if (look === 'today') return bar
  if (look === 'clear-all') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {bar}
        <Button variant="ghost" size="sm">
          Clear All
        </Button>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      {bar}
      <div className="flex flex-wrap items-center gap-2">
        {[...PRIMARY_CHIPS, ...SECONDARY_CHIPS].map((chip) => (
          <Chip key={chip.id} label={chip.label} />
        ))}
        <Button variant="ghost" size="sm">
          Clear All
        </Button>
      </div>
    </div>
  )
}

// FilterBar's phone layout: the search and Filters on one line, every
// filter's chip on the next, then Clear All.
function PhoneBar() {
  const chips = [...PRIMARY_CHIPS, ...SECONDARY_CHIPS]
  return (
    <div className="flex flex-wrap items-center gap-2">
      <InputGroup className="min-w-0 flex-1 basis-40">
        <InputGroupAddon>
          <SearchIcon aria-hidden="true" />
        </InputGroupAddon>
        <InputGroupInput type="search" placeholder="Search by name" aria-label="Search (phone)" />
      </InputGroup>
      <Button variant="outline">
        <SlidersHorizontalIcon aria-hidden="true" />
        <span>
          Filters<span className="text-[0px]">,</span>
        </span>
        <span className="rounded-full bg-primary px-1.5 type-caption text-primary-foreground tabular-nums">{chips.length}</span>
        <span className="sr-only"> active</span>
      </Button>
      {chips.map((chip) => (
        <Chip key={chip.id} label={chip.label} />
      ))}
      <Button variant="ghost" size="sm">
        Clear All
      </Button>
    </div>
  )
}

function Page({ look }: { look: Look }) {
  return (
    <div className="flex flex-col gap-8">
      <section aria-label="At the page's width" className="flex flex-col gap-3">
        <h1 className="type-page-title">Houseplants</h1>
        <Bar look={look} />
      </section>
      <section aria-label="On a phone" className="flex flex-col gap-2">
        <p className="type-caption text-muted-foreground">On a phone (393px)</p>
        <div className="w-[393px] rounded-lg border border-border p-4">
          <PhoneBar />
        </div>
      </section>
    </div>
  )
}

const meta: Meta = {
  title: 'Options/619',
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

export const Option1AsToday: StoryObj = { name: '1. The same places as today', render: () => <Page look="today" /> }

export const Option2ClearAll: StoryObj = { name: '2. As today, with Clear All at the page width too', render: () => <Page look="clear-all" /> }

export const Option3ChipRow: StoryObj = { name: '3. Every chip on a line under the bar', render: () => <Page look="chip-row" /> }
