import type { Meta, StoryObj } from '@/fixtures/types'
import { EllipsisIcon, PlusIcon } from 'lucide-react'
import { MemoryRouter } from 'react-router'
import { cn } from 'cn'
import { ListHeader } from '@/components/app/list-header'
import { Button } from '@/components/ui/button'

// Options for a list's title, ⋯ and New on one row on a phone:
// docs/options/613.md. Open at 393px. Each option shows three lists, a
// short title (Houseplants 12), a ten-letter one with a long New
// (Medications 131) and a long one (Recurring payments 48), with a
// phone's own 16px margin rather than the harness's. Today is first, drawn
// by ListHeader itself; the options draw the title row here, the way
// ListHeader would below 48rem: the pick is built later.

type Mode = 'icon-new' | 'title-wraps' | 'title-truncates'

const LISTS = [
  { title: 'Houseplants', count: 12, newLabel: 'New plant' },
  { title: 'Medications', count: 131, newLabel: 'New medication' },
  { title: 'Recurring payments', count: 48, newLabel: 'New payment' },
] as const

function TitleRow({ mode, title, count, newLabel }: { mode: Mode; title: string; count: number; newLabel: string }) {
  return (
    <div data-slot="list-header" className="flex flex-col">
      <div className="flex flex-nowrap items-start justify-between gap-x-3">
        <h1
          className={cn(
            'min-w-0 type-page-title text-foreground',
            mode === 'title-truncates' ? 'flex items-baseline gap-2' : 'flex-1',
          )}
        >
          {mode === 'title-truncates' ? (
            <>
              <span className="truncate">{title}</span>
              <span className="shrink-0 type-body font-normal tabular-nums text-muted-foreground">
                <span className="sr-only">, </span>
                {count}
              </span>
            </>
          ) : (
            <>
              {title}{' '}
              <span className="type-body font-normal whitespace-nowrap tabular-nums text-muted-foreground">
                <span className="sr-only">, </span>
                {count}
              </span>
            </>
          )}
        </h1>
        <div className="flex shrink-0 items-center gap-2">
          <Button size="icon-sm" variant="outline" aria-label={`More for ${title}`}>
            <EllipsisIcon aria-hidden="true" />
          </Button>
          {mode === 'icon-new' ? (
            <Button size="icon-sm" aria-label={newLabel}>
              <PlusIcon aria-hidden="true" />
            </Button>
          ) : (
            <Button size="sm">
              <PlusIcon aria-hidden="true" />
              {newLabel}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function Phone({ children }: { children: React.ReactNode }) {
  return <div className="-m-6 flex flex-col gap-8 bg-background px-4 py-6 text-foreground">{children}</div>
}

function Options({ mode }: { mode: Mode }) {
  return (
    <Phone>
      {LISTS.map((list) => (
        <TitleRow key={list.title} mode={mode} {...list} />
      ))}
    </Phone>
  )
}

function Today() {
  const noop = () => {}
  return (
    <Phone>
      {LISTS.map((list) => (
        <ListHeader
          key={list.title}
          title={list.title}
          count={list.count}
          newAction={{ label: list.newLabel, onClick: noop }}
          deleted={{ shown: false, onShownChange: noop }}
        />
      ))}
    </Phone>
  )
}

const meta: Meta = {
  title: 'Options/613',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}

export default meta

export const Today0: StoryObj = { name: 'Today, for comparison', render: () => <Today /> }

export const Option1IconNew: StoryObj = { name: '1. New shrinks to its icon', render: () => <Options mode="icon-new" /> }

export const Option2TitleWraps: StoryObj = { name: '2. The title wraps first', render: () => <Options mode="title-wraps" /> }

export const Option3TitleTruncates: StoryObj = { name: '3. The title ends in …', render: () => <Options mode="title-truncates" /> }
