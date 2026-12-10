import type { Meta, StoryObj } from '@/fixtures/types'
import type { ReactNode } from 'react'
import { ClipboardListIcon } from 'lucide-react'
import { createMemoryRouter, Link, RouterProvider } from 'react-router'
import { cn } from 'cn'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { FactList } from '@/components/app/fact-list'
import { FACT_LINK_CLASS } from '@/components/app/fact-link-class'
import { StatusMark } from '@/components/app/status-mark'
import { STATUS_KIND_ICONS, STATUS_KIND_LABELS, STATUS_KIND_TONES, type StatusKind } from '@/lib/status-kinds'
import { ColourOptionFrame } from './colour-option-frame'

// Options page for #567: a FactList item whose record has a state shows
// it at its mark. Each option draws the same two lists, a renovation's
// "Blocked by" tasks (one per status kind) and a plain bullet list of
// the same. Each item is FactListItem's own markup with the option's mark
// in its slot, so nothing in FactList changes here. Option 1 is what an app does today: the word
// after the title. Every palette; `data-measure` marks what
// docs/options/567.md's contrast figures were read from.
const meta: Meta = {
  title: 'Options/567',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => {
      const router = createMemoryRouter([{ path: '*', element: <Story /> }])
      return <RouterProvider router={router} />
    },
  ],
}

export default meta

type Task = { title: string; kind: StatusKind; word?: string; meta?: string }

const TASKS: Task[] = [
  { title: 'Order the floor tiles', kind: 'done', meta: 'Delivered Dec 4' },
  { title: 'Take out the old vanity', kind: 'active' },
  { title: "Get the plumber's quote for moving the drain", kind: 'attention', word: 'Overdue', meta: 'Due Dec 1' },
  { title: 'Pick a paint for the ceiling', kind: 'planned' },
  { title: 'Fix the extractor fan', kind: 'paused', word: 'On hold' },
  { title: 'Replace the bath', kind: 'ended', word: 'Dropped' },
]

type Option = 1 | 2 | 3 | 4

// The mark each option draws in the item's mark slot.
function Mark({ option, task, bullet }: { option: Option; task: Task; bullet: boolean }) {
  const KindIcon = STATUS_KIND_ICONS[task.kind]
  const tone = STATUS_KIND_TONES[task.kind]
  const word = task.word ?? STATUS_KIND_LABELS[task.kind]
  let mark: ReactNode
  if (option === 1) {
    mark = bullet ? <span className="size-1.5 rounded-full bg-current" /> : <ClipboardListIcon aria-hidden="true" className="size-3.5" />
  } else if (option === 2) {
    mark = bullet ? (
      <span className="size-2 rounded-full bg-current" data-measure={`Tinted bullet, ${task.kind}`} />
    ) : (
      <ClipboardListIcon aria-hidden="true" className="size-3.5" data-measure={`Tinted icon, ${task.kind}`} />
    )
  } else {
    mark = <KindIcon aria-hidden="true" className="size-3.5" data-measure={`Status icon, ${task.kind}`} />
  }
  return (
    <span
      data-slot="fact-list-mark"
      className={cn('flex h-[1lh] w-4 shrink-0 items-center justify-center', option === 1 ? 'text-muted-foreground' : tone)}
    >
      {mark}
      {option !== 1 && <span className="sr-only">{word}: </span>}
    </span>
  )
}

// FactListItem's own markup (fact-list.tsx), with the option's mark in its
// mark slot: the shipped item can't take one yet.
function Tasks({ option, bullet }: { option: Option; bullet: boolean }) {
  return (
    <FactList aria-label="Blocked by">
      {TASKS.map((task) => {
        const stopped = task.kind === 'done' || task.kind === 'ended'
        return (
          <li key={task.title} data-slot="fact-list-item" className="flex min-w-0 items-start gap-2">
            <Mark option={option} task={task} bullet={bullet} />
            <div className="min-w-0 flex-1 break-words">
              <div>
                <Link
                  to={`/tasks/${task.title}`}
                  className={cn(FACT_LINK_CLASS, option === 4 && stopped && 'text-muted-foreground')}
                  data-measure={option === 4 && stopped ? `Muted title, ${task.kind}` : undefined}
                >
                  {task.title}
                </Link>
              </div>
              {task.meta && <div className="type-caption text-muted-foreground">{task.meta}</div>}
            </div>
            {option === 1 && (
              <div className="flex h-[1lh] shrink-0 items-center" data-measure={`Word, ${task.kind}`}>
                <StatusMark kind={task.kind}>{task.word}</StatusMark>
              </div>
            )}
          </li>
        )
      })}
    </FactList>
  )
}

function Lists({ option }: { option: Option }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Blocked by</h2>
          <p className="type-caption text-muted-foreground">Tasks, each with its kind's icon</p>
        </CardHeader>
        <CardContent>
          <Tasks option={option} bullet={false} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="type-section-title text-foreground">Bathroom checklist</h2>
          <p className="type-caption text-muted-foreground">The same, with bullets</p>
        </CardHeader>
        <CardContent>
          <Tasks option={option} bullet />
        </CardContent>
      </Card>
    </div>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: the word after the title',
  render: () => (
    <ColourOptionFrame
      number={1}
      name="The word after the title"
      changes="Nothing new: the mark stays muted and a StatusMark sits at the item's end (FactListItem's end), as an app does it today."
    >
      <Lists option={1} />
    </ColourOptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: the mark tinted',
  render: () => (
    <ColourOptionFrame
      number={2}
      name="The mark tinted"
      changes="The item's own mark (its kind's icon, or the bullet) in the status kind's tone; the word is for a screen reader only."
    >
      <Lists option={2} />
    </ColourOptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: a StatusMark icon for the mark',
  render: () => (
    <ColourOptionFrame
      number={3}
      name="A StatusMark icon for the mark"
      changes="The status kind's icon, in its tone, in the mark's place (StatusMark's iconOnly shape); the word is for a screen reader only."
    >
      <Lists option={3} />
    </ColourOptionFrame>
  ),
}

export const Option4: StoryObj = {
  name: 'Option 4: the icon, and stopped items muted',
  render: () => (
    <ColourOptionFrame
      number={4}
      name="The icon, and stopped items muted"
      changes="Option 3, and a done or ended item's words in the muted colour, so what's still open reads first."
    >
      <Lists option={4} />
    </ColourOptionFrame>
  ),
}
