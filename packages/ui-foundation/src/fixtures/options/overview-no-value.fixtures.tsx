import type { Meta, StoryObj } from '@/fixtures/types'
import { BookOpenIcon, CameraIcon, FilmIcon, Gamepad2Icon, HeadphonesIcon, TicketIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import type { IconComponent } from '@/components/app/icon-component'
import { OverviewPage } from '@/components/app/overview-page'
import { OptionItem, OptionOverview, OptionTile } from './option-tile'

// Options for #558, an OverviewPage tile whose part has no `value`
// (docs/options/558.md). A media overview where one part of six has a
// value and every part has a `line`, as an app's is. Now is the page as
// shipped: an icon and a title. 1 puts the line in the value's slot; 2
// a quieter line under the title; 3 the line in the value's slot, muted,
// on up to two lines. Each is a look to pick, not the feature.
const meta: Meta = {
  title: 'Options/558',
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

type MediaPart = { id: string; title: string; icon: IconComponent; value?: string; line: string }

const PARTS: MediaPart[] = [
  { id: 'reading', title: 'Reading', icon: BookOpenIcon, value: '3 books', line: 'Two started this month' },
  { id: 'watchlist', title: 'Watchlist', icon: FilmIcon, line: '12 films and 4 series to start' },
  { id: 'listening', title: 'Listening', icon: HeadphonesIcon, line: '5 new episodes across 3 podcasts' },
  { id: 'games', title: 'Games', icon: Gamepad2Icon, line: 'Playing Hollow Pines, 18 in the backlog' },
  { id: 'photos', title: 'Photos', icon: CameraIcon, line: '214 new since the Nov 30 import' },
  { id: 'events', title: 'Events', icon: TicketIcon, line: 'Next: Harbour Lights, Feb 14' },
]

// The tile's headline, as the shipped tile draws it.
function Value({ children }: { children: ReactNode }) {
  return (
    <span data-slot="overview-tile-value" className="w-full truncate type-numeric text-foreground">
      {children}
    </span>
  )
}

export const Now: StoryObj = {
  name: 'Now: an icon and a title',
  render: () => (
    <div data-slot="shell-width" className="ml-64 p-6">
      <OverviewPage title="Media" parts={PARTS.map((part) => ({ ...part, to: `/${part.id}` }))} />
    </div>
  ),
}

// 1. The line where the value would be: body type in the foreground, cut
// to one line, the slot's height held so every tile in the row matches.
export const Option1LineAsValue: StoryObj = {
  name: '1. The line in the value’s place',
  render: () => (
    <OptionOverview title="Media">
      {PARTS.map((part) => (
        <OptionItem key={part.id}>
          <OptionTile title={part.title} icon={part.icon}>
            {part.value ? (
              <Value>{part.value}</Value>
            ) : (
              <span
                data-slot="overview-tile-line"
                className="flex min-h-(--type-numeric-leading) w-full items-center type-body font-medium text-foreground"
              >
                <span className="truncate">{part.line}</span>
              </span>
            )}
          </OptionTile>
        </OptionItem>
      ))}
    </OptionOverview>
  ),
}

// 2. A quieter line under the title, the value's slot left empty: the
// tile says what's there without looking like a figure.
export const Option2LineUnderTitle: StoryObj = {
  name: '2. A quieter line under the title',
  render: () => (
    <OptionOverview title="Media">
      {PARTS.map((part) => (
        <OptionItem key={part.id}>
          <OptionTile title={part.title} icon={part.icon}>
            {part.value ? (
              <Value>{part.value}</Value>
            ) : (
              <span data-slot="overview-tile-line" className="w-full truncate type-caption text-muted-foreground">
                {part.line}
              </span>
            )}
          </OptionTile>
        </OptionItem>
      ))}
    </OptionOverview>
  ),
}

// 3. The line in the value's slot, muted, on up to two lines: nothing cut
// at 170px, and a tile with a value still reads as the one with a figure.
export const Option3TwoMutedLines: StoryObj = {
  name: '3. The line in the value’s place, muted, two lines',
  render: () => (
    <OptionOverview title="Media">
      {PARTS.map((part) => (
        <OptionItem key={part.id}>
          <OptionTile title={part.title} icon={part.icon}>
            {part.value ? (
              <Value>{part.value}</Value>
            ) : (
              <span data-slot="overview-tile-line" className="line-clamp-2 w-full type-body text-muted-foreground">
                {part.line}
              </span>
            )}
          </OptionTile>
        </OptionItem>
      ))}
    </OptionOverview>
  ),
}
