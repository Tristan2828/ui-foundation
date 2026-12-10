import type { Meta, StoryObj } from '@/fixtures/types'
import { MemoryRouter } from 'react-router'
import type { AppError } from '@/api/contracts'
import { EntityView } from './entity-view'
import { ErrorState } from './error-state'
import { WidgetCard } from './widget-card'
import { PartEmpty } from './part-empty'

// A part with nothing in it yet: the card-size empty on its own (a link
// and a button start it, and a text with no action), and in a WidgetCard
// through its `empty` prop beside one without. A record's sections at
// `size="line"`: two empty (one with a way to start), one failed (Try
// Again) and one with a lapsed sign-in (Sign In Again). Axe and the glyph check
// measure them in both themes (e2e/fixtures-visual.spec.ts).
const meta: Meta = {
  title: 'app/PartEmpty',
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

export const Default: StoryObj = {
  render: () => (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <PartEmpty action={{ label: 'Add the first line', to: '/budget/new' }} />
      <PartEmpty text="No deals yet" action={{ label: 'Add a purchase', onClick: () => {} }} />
      <PartEmpty text="Nothing to review" />
    </div>
  ),
}

export const InWidgetCards: StoryObj = {
  render: () => (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      <WidgetCard
        title="Budget"
        isLoading={false}
        isEmpty
        emptyMessage="Not set up"
        empty={{ action: { label: 'Add the first line', to: '/budget/new' } }}
      />
      <WidgetCard title="Deals" isLoading={false} isEmpty emptyMessage="No deals right now" />
    </div>
  ),
}

const FAILED: AppError = { kind: 'server', message: 'The server hit an error. It has been reported.' }
const LAPSED: AppError = { kind: 'proxy_auth', message: 'Your sign-in has expired. Reload the page to sign in again.' }

export const SectionLines: StoryObj = {
  render: () => (
    <div className="max-w-4xl">
      <EntityView
        layout="column"
        isLoading={false}
        back={{ to: '/', label: 'Projects' }}
        title="Office move"
        sections={[
          { title: 'Details', fields: [{ label: 'Owner', value: 'Sam Rivera' }] },
          {
            title: 'Linked notes',
            content: <PartEmpty size="line" text="No linked notes yet." action={{ label: 'Add a Note', to: '/notes/new' }} />,
          },
          { title: 'Guides', content: <PartEmpty size="line" text="No guides for this project." /> },
          { title: 'Pages', content: <ErrorState size="line" error={FAILED} onRetry={() => {}} /> },
          { title: 'Shared with', content: <ErrorState size="line" error={LAPSED} onRetry={() => {}} /> },
        ]}
      />
    </div>
  ),
}
