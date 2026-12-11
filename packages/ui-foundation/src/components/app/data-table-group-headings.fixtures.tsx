import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { MemoryRouter } from 'react-router'
import { DataTable } from './data-table'
import { ListHeader } from './list-header'

// A news feed grouped by day (`groupBy`), its headings in the quieter
// `groupHeadingLook="eyebrow"`: small, uppercase, spaced and muted, for a
// feed whose headings are a day or a source rather than a category. Axe
// measures it in both themes (e2e/fixtures-visual.spec.ts);
// e2e/data-table-grouping.spec.ts checks the look.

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

const meta: Meta = {
  title: 'app/DataTable group headings',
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

export const Eyebrow: StoryObj = {
  render: () => (
    <DataTable
      look="framed"
      pageHeader={<ListHeader title="News" count={STORIES.length} />}
      columns={columns}
      opens={{ kind: 'page', to: (story) => `/news/${story.id}` }}
      groupBy={(story) => ({ key: story.day, label: DAYS[story.day] })}
      groupHeadingLook="eyebrow"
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
  ),
}
