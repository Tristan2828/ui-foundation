import type { Meta, StoryObj } from '@/fixtures/types'
import { AlertCircleIcon, InboxIcon, LogInIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, MemoryRouter } from 'react-router'
import { EntityView, type EntityViewSection } from '@/components/app/entity-view'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'

// Options for one quiet line shared by a record section that's empty
// (PartEmpty's line size) and one that failed to load (ErrorState's line
// size): docs/options/547.md. Each option is the same record, a project,
// with four sections drawn in that option's line: Linked notes (empty,
// with a way to start), Guides (empty, nothing to start), Pages (failed,
// Try Again) and Shared with (a lapsed sign-in, Sign In Again). The lines
// are drawn here, not by the components: the pick is built later.

type Look = 'inline-link' | 'outline-button' | 'far-end' | 'dashed-strip'

type Line =
  | { kind: 'empty'; text: string; action?: { label: string; to: string } }
  | { kind: 'error'; title: string; action: 'retry' | 'sign-in' }

const ROW_CLASS: Record<Look, string> = {
  'inline-link': 'flex flex-wrap items-center gap-x-1.5 gap-y-1',
  'outline-button': 'flex flex-wrap items-center gap-x-3 gap-y-1',
  'far-end': 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1',
  'dashed-strip': 'flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-md border border-dashed border-border px-3 py-2',
}

function ActionButton({ look, children, to, onClick }: { look: Look; children: ReactNode; to?: string; onClick?: () => void }) {
  const linkLook = look === 'inline-link' || look === 'far-end'
  const variant = linkLook ? 'link' : 'outline'
  const size = linkLook ? 'sm' : 'xs'
  const className = linkLook ? 'h-auto px-0 py-0' : undefined
  return to !== undefined ? (
    <Button variant={variant} size={size} className={className} nativeButton={false} render={<Link to={to} />}>
      {children}
    </Button>
  ) : (
    <Button variant={variant} size={size} className={className} onClick={onClick}>
      {children}
    </Button>
  )
}

function SectionLine({ look, line }: { look: Look; line: Line }) {
  const noop = () => {}
  if (line.kind === 'empty') {
    return (
      <div data-slot="part-empty" data-state="empty" data-size="line" className={ROW_CLASS[look]}>
        <span className="inline-flex items-center gap-1.5 type-body text-muted-foreground">
          {look === 'dashed-strip' && <InboxIcon aria-hidden="true" className="size-4 shrink-0" />}
          {line.text}
        </span>
        {line.action && (
          <ActionButton look={look} to={line.action.to}>
            {line.action.label}
          </ActionButton>
        )}
      </div>
    )
  }
  return (
    <div data-state="error" data-size="line" className={ROW_CLASS[look]}>
      <span className="inline-flex items-center gap-1.5 type-body text-destructive-text">
        <AlertCircleIcon aria-hidden="true" className="size-4 shrink-0" />
        {line.title}
      </span>
      {line.action === 'sign-in' ? (
        <ActionButton look={look} onClick={noop}>
          <LogInIcon aria-hidden="true" />
          Sign In Again
        </ActionButton>
      ) : (
        <ActionButton look={look} onClick={noop}>
          Try Again
        </ActionButton>
      )}
    </div>
  )
}

function sections(look: Look): EntityViewSection[] {
  return [
    {
      title: 'Details',
      fields: [
        { label: 'Owner', value: 'Sam Rivera' },
        { label: 'Due', value: 'Jan 15, 2027' },
        { label: 'Budget', value: '$4,200' },
      ],
    },
    {
      title: 'Linked notes',
      content: <SectionLine look={look} line={{ kind: 'empty', text: 'No linked notes yet.', action: { label: 'Add a Note', to: '/notes/new' } }} />,
    },
    { title: 'Guides', content: <SectionLine look={look} line={{ kind: 'empty', text: 'No guides for this project.' }} /> },
    { title: 'Pages', content: <SectionLine look={look} line={{ kind: 'error', title: "Couldn't load the pages.", action: 'retry' }} /> },
    { title: 'Shared with', content: <SectionLine look={look} line={{ kind: 'error', title: 'Sign-in expired.', action: 'sign-in' }} /> },
  ]
}

function Record({ look }: { look: Look }) {
  return (
    <div className="max-w-4xl">
      <EntityView
        layout="column"
        isLoading={false}
        back={{ to: '/', label: 'Projects' }}
        title="Office move"
        badges={<Badge variant="outline">In progress</Badge>}
        actions={<Button variant="outline">Edit</Button>}
        sections={sections(look)}
      />
    </div>
  )
}

const meta: Meta = {
  title: 'Options/547',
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

export const Option1InlineLink: StoryObj = { name: '1. Words, then a link', render: () => <Record look="inline-link" /> }

export const Option2OutlineButton: StoryObj = { name: '2. Words, then a small button', render: () => <Record look="outline-button" /> }

export const Option3FarEnd: StoryObj = { name: '3. Words left, the link at the far end', render: () => <Record look="far-end" /> }

export const Option4DashedStrip: StoryObj = { name: '4. A one-line dashed strip', render: () => <Record look="dashed-strip" /> }
