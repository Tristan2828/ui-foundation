import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { CalendarIcon, ClipboardListIcon, FileTextIcon, MessageSquareIcon, UnlinkIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { EntityView } from './entity-view'
import { FactList, FactListItem } from './fact-list'
import { StatusMark } from './status-mark'
import type { StatusKind } from '@/lib/status-kinds'

// Several items in one fact, e2e/fact-list.spec.ts: a record's
// Links box, whose Related row lists linked records with long titles that
// wrap, each led by its kind's icon (4I); For, one record with no icon (a
// bullet); and a Tasks box an app draws itself with FactList, plain
// bullets, one of them long. Axe, token-only colours and the glyphs at
// 3:1 in both themes and every palette are fixtures-visual.spec.ts's.
const meta: Meta = {
  title: 'app/FactList',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

const TASKS = [
  'Call the landlord about the loading bay',
  'Book the lift for both Saturday mornings, and ask whether the second one can start an hour earlier than the first',
  'Label the boxes',
]

function LinksRecord() {
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      sections={[
        {
          title: 'Links',
          facts: [
            {
              label: 'Related',
              kind: 'list',
              items: [
                {
                  name: 'Ask the landlord whether the loading bay can be booked for the whole of the second morning',
                  to: '/discussions/3',
                  icon: MessageSquareIcon,
                },
                { name: 'Moving day, the second weekend', to: '/events/8', icon: CalendarIcon },
                {
                  name: 'The floor plan for the third floor, with every desk and cabinet marked on it',
                  href: 'https://example.com/plan',
                  icon: FileTextIcon,
                },
              ],
            },
            { label: 'For', kind: 'list', items: [{ name: 'Facilities', to: '/teams/2' }] },
            { label: 'From', kind: 'list', items: [], emptyLabel: 'Nothing yet' },
          ],
        },
        {
          title: 'Tasks',
          content: (
            <FactList aria-label="Tasks">
              {TASKS.map((task) => (
                <FactListItem key={task}>{task}</FactListItem>
              ))}
            </FactList>
          ),
        },
      ]}
    />
  )
}

function InRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <LinksRecord /> }]))
  return (
    <div className="mx-auto max-w-xl p-4">
      <RouterProvider router={router} />
    </div>
  )
}

export const LinksBox: StoryObj = { name: 'Links box', render: () => <InRouter /> }

// An app's own box, drawn with FactList's props alone: items that draw
// their own links (`to`, `href`), a record that's gone (`removed`), a
// line under an item's words (`meta`), something at an item's end (`end`:
// an Unlink button, a badge), and an empty list's own line (`emptyText`).
function OwnBoxes() {
  const [linked, setLinked] = useState(['Kitchen shelves', 'A desk lamp for the second bedroom, the one by the window that gets the evening sun'])
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 p-4">
      <section aria-labelledby="guides" className="flex flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground">
        <h2 id="guides" className="type-section-title">Guides about it</h2>
        <FactList aria-label="Guides about it">
          <FactListItem icon={FileTextIcon} to="/guides/4" meta="Updated May 2">
            Bleeding the radiators
          </FactListItem>
          <FactListItem icon={FileTextIcon} href="https://example.com/boiler-manual">
            The boiler's manual
          </FactListItem>
          <FactListItem icon={FileTextIcon} removed>
            The old wiring plan
          </FactListItem>
          <FactListItem icon={FileTextIcon} to="/guides/9" end={<Badge variant="outline">Draft</Badge>}>
            Clearing the gutters, from the ladder to the downpipes and back
          </FactListItem>
        </FactList>
      </section>
      <section aria-labelledby="linked" className="flex flex-col gap-2">
        <h2 id="linked" className="type-section-title">Linked items</h2>
        <FactList aria-label="Linked items" emptyText="Nothing linked yet.">
          {linked.map((name, index) => (
            <FactListItem
              key={name}
              to={`/items/${index + 1}`}
              end={
                <Button variant="ghost" size="icon-xs" aria-label={`Unlink ${name}`} onClick={() => setLinked((all) => all.filter((n) => n !== name))}>
                  <UnlinkIcon />
                </Button>
              }
            >
              {name}
            </FactListItem>
          ))}
        </FactList>
      </section>
      <section aria-labelledby="prints" className="flex flex-col gap-2">
        <h2 id="prints" className="type-section-title">Prints for it</h2>
        <FactList aria-label="Prints for it" emptyText="No prints yet.">
          {[]}
        </FactList>
      </section>
    </div>
  )
}

function OwnBoxesInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <OwnBoxes /> }]))
  return <RouterProvider router={router} />
}

export const OwnBox: StoryObj = { name: 'Own box', render: () => <OwnBoxesInRouter /> }

// Items whose records have a state: a task list, each item led by its
// kind's icon (muted, never tinted) and its state a StatusMark at its end,
// the word after the title (design-language.md "A list of things in a
// box"). e2e/fact-list.spec.ts checks the order and the untinted mark.
const BLOCKED_BY: { title: string; kind: StatusKind; word?: string; meta?: string }[] = [
  { title: 'Order the floor tiles', kind: 'done', meta: 'Delivered Dec 4' },
  { title: 'Take out the old vanity', kind: 'active' },
  { title: "Get the plumber's quote for moving the drain", kind: 'attention', word: 'Overdue', meta: 'Due Dec 1' },
  { title: 'Pick a paint for the ceiling', kind: 'planned' },
  { title: 'Fix the extractor fan', kind: 'paused', word: 'On hold' },
  { title: 'Replace the bath', kind: 'ended', word: 'Dropped' },
]

function WithStatesBox() {
  return (
    <section aria-labelledby="blocked-by" className="mx-auto flex max-w-xl flex-col gap-2 rounded-lg border bg-card p-3 text-card-foreground">
      <h2 id="blocked-by" className="type-section-title">Blocked by</h2>
      <FactList aria-label="Blocked by">
        {BLOCKED_BY.map((task, index) => (
          <FactListItem
            key={task.title}
            icon={ClipboardListIcon}
            to={`/tasks/${index + 1}`}
            meta={task.meta}
            end={<StatusMark kind={task.kind}>{task.word}</StatusMark>}
          >
            {task.title}
          </FactListItem>
        ))}
      </FactList>
    </section>
  )
}

function WithStatesInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <WithStatesBox /> }]))
  return (
    <div className="p-4">
      <RouterProvider router={router} />
    </div>
  )
}

export const WithStates: StoryObj = { name: 'With states', render: () => <WithStatesInRouter /> }
