import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { MemoryRouter } from 'react-router'
import { DataTable } from '@/components/app/data-table'
import { ListHeader } from '@/components/app/list-header'

// Options for a quieter group-heading look, for a feed whose headings are
// a day or a source rather than a category: docs/options/603.md. Each is
// the same framed news feed grouped by day (`groupBy`), its headings'
// label restyled from outside the way a named variant would draw it: the
// pick is built later. Today's heading comes first, for comparison.

type Story = { id: number; title: string; source: string; time: string; day: 'today' | 'yesterday' | 'mon' }

const DAYS = { today: 'Today', yesterday: 'Yesterday', mon: 'Monday, Dec 7' } as const

const STORIES: Story[] = [
  { id: 1, title: 'City council approves the riverside bike path', source: 'Metro Desk', time: '9:40 AM', day: 'today' },
  { id: 2, title: 'Heat pumps outsell gas boilers for the first time', source: 'Energy Weekly', time: '8:15 AM', day: 'today' },
  { id: 3, title: 'The library extends weekend hours through winter', source: 'Town Crier', time: '7:02 AM', day: 'today' },
  { id: 4, title: 'A slow start to the ski season in the Alps', source: 'Mountain News', time: '6:30 PM', day: 'yesterday' },
  { id: 5, title: 'Local bakery wins the regional bread prize', source: 'Town Crier', time: '11:20 AM', day: 'yesterday' },
  { id: 6, title: 'Rail line closure: what changes for commuters', source: 'Metro Desk', time: '4:05 PM', day: 'mon' },
  { id: 7, title: 'Why the comet was brighter than forecast', source: 'Sky & Space', time: '9:00 AM', day: 'mon' },
]

const columns: LegacyColumnDef<Story, unknown>[] = [
  { accessorKey: 'title', header: 'Story', enableSorting: false, cell: ({ row }) => <span className="font-medium">{row.original.title}</span> },
  { accessorKey: 'source', header: 'Source', enableSorting: false },
  { accessorKey: 'time', header: 'Time', enableSorting: false },
]

// The heading's label is GroupLabel's `type-label` span; each look
// restyles it (and the count after it) from the table's wrapper.
const LOOKS = {
  today: '',
  eyebrow:
    '[&_[data-slot=table-group-heading]_.type-label]:text-xs [&_[data-slot=table-group-heading]_.type-label]:font-semibold ' +
    '[&_[data-slot=table-group-heading]_.type-label]:uppercase [&_[data-slot=table-group-heading]_.type-label]:tracking-wider ' +
    '[&_[data-slot=table-group-heading]_.type-label]:text-muted-foreground',
  smallCaps:
    '[&_[data-slot=table-group-heading]_.type-label]:[font-variant-caps:all-small-caps] [&_[data-slot=table-group-heading]_.type-label]:font-medium ' +
    '[&_[data-slot=table-group-heading]_.type-label]:tracking-wide [&_[data-slot=table-group-heading]_.type-label]:text-muted-foreground',
  captionRule:
    '[&_[data-slot=table-group-heading]_.type-label]:type-caption [&_[data-slot=table-group-heading]_.type-label]:font-medium ' +
    '[&_[data-slot=table-group-heading]_.type-label]:text-muted-foreground ' +
    '[&_[data-slot=table-group-heading]_th>span]:flex! [&_[data-slot=table-group-heading]_th>span]:w-full [&_[data-slot=table-group-heading]_th>span]:items-center ' +
    "[&_[data-slot=table-group-heading]_th>span]:after:h-px [&_[data-slot=table-group-heading]_th>span]:after:flex-1 [&_[data-slot=table-group-heading]_th>span]:after:bg-border [&_[data-slot=table-group-heading]_th>span]:after:content-['']",
} as const

function Feed({ look }: { look: keyof typeof LOOKS }) {
  return (
    <div className={LOOKS[look]}>
      <DataTable
        look="framed"
        pageHeader={<ListHeader title="News" count={STORIES.length} />}
        columns={columns}
        opens={{ kind: 'page', to: (story) => `/news/${story.id}` }}
        groupBy={(story) => ({ key: story.day, label: DAYS[story.day] })}
        groupSummary={(rows) => `${rows.length} ${rows.length === 1 ? 'story' : 'stories'}`}
        data={STORIES}
        total={STORIES.length}
        page={1}
        pageSize={50}
        onPageChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        isLoading={false}
        error={null}
        getRowId={(story) => String(story.id)}
        emptyTitle="No stories yet"
      />
    </div>
  )
}

const meta: Meta = {
  title: 'Options/603',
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

export const Today0: StoryObj = { name: 'Today, for comparison', render: () => <Feed look="today" /> }

export const Option1Eyebrow: StoryObj = { name: '1. Eyebrow: small capitals, spaced, muted', render: () => <Feed look="eyebrow" /> }

export const Option2SmallCaps: StoryObj = { name: '2. True small caps, muted', render: () => <Feed look="smallCaps" /> }

export const Option3CaptionRule: StoryObj = { name: '3. A muted caption and a rule', render: () => <Feed look="captionRule" /> }
