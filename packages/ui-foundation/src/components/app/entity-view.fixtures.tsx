import type { Meta, StoryObj } from '@/fixtures/types'
import { useEffect, useRef, useState, type ReactElement } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import {
  CalendarClockIcon,
  CalendarIcon,
  ChevronsUpIcon,
  CircleDotIcon,
  FlagIcon,
  HashIcon,
  HouseIcon,
  PackageIcon,
  PlusIcon,
  Trash2Icon,
  ZapIcon,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Toaster } from '@/components/ui/sonner'
import type { AppError } from '@/api/contracts'
import { ActionHint } from './action-hint'
import { editInPlace } from './edit-in-place'
import { inPlace } from './edit-in-place-presets'
import { EditableValue } from './editable-value'
import { IconAction } from './icon-action'
import {
  EntityView,
  type EntityViewLayout,
  type EntityViewMobileOrder,
  type EntityViewRailFields,
  type EntityViewSection,
} from './entity-view'
import { EditInPlaceScope } from './edit-in-place-scope'
import { KeyStats } from './key-stats'
import { Markdown } from './markdown'
import { Notice } from './notice'
import { RecordDialogRoute } from './record-dialog'
import { recordDialogState } from './record-dialog-context'
import { RichTextEditor } from './rich-text-editor'
import { StatusMark } from './status-mark'
import { SourceCredit } from './source-credit'

// One record in both layouts: `column` (the default) and `rail`, the
// short sections in a column on the right of long Markdown. Axe and the
// token check measure both in both themes, and e2e/entity-view.spec.ts
// pins the rail's geometry, order and stickiness. Editing in place needs a
// data router (its leave prompt is React Router's useBlocker), so each
// story renders in a memory one; Owner saves after a short wait. Lists
// edits two sub-item lists in place (a checklist in the main column, links
// in the rail), each change saved after a short wait. Autosave is long
// text saved as it's typed: notes that are the editor, and a summary that
// opens on a click. Rail, main first is the rail layout with
// `mobileOrder="main-first"`: the same at a desktop width, Notes straight
// after the header on a phone. Tabs, Leading and Rail fields beside are
// opt-ins, measured in e2e/entity-view-tabs.spec.ts. Details tab
// and Details in the column are the record standard's (1A, 2A, 5B): the
// `tabs` layout, the default, with no rail, also measured in
// e2e/entity-view-tabs.spec.ts.

// Long enough to scroll past a rail, with a table wider than the column
// layout's 896px (it scrolls sideways there) but not than the rail
// layout's main column on a wide screen.
const NOTES = `# Background

The office moves to the third floor in March. Every desk, chair and
cabinet is tagged by the week it moves, and each team packs its own
boxes the Friday before.

${Array.from(
  { length: 8 },
  (_, week) =>
    `## Week ${week + 1}\n\nPack the shared shelves first, then personal desks. Label each box with the room it goes to and the team's colour, and leave the fragile ones open until the movers check them.`,
).join('\n\n')}

# Schedule

| Week | Team | Room | Ticket | Desks | Chairs | Cabinets | Monitors | Plants | Boxes | Lift slot | Contact |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Finance | 3.01 | MOVE-2026-0001-FINANCE | 12 | 12 | 4 | 24 | 3 | 40 | 08:00–10:00 | finance-move-lead@example.com |
| 2 | Design | 3.04 | MOVE-2026-0002-DESIGN | 8 | 10 | 2 | 16 | 6 | 35 | 10:00–12:00 | design-move-lead@example.com |
| 3 | Support | 3.07 | MOVE-2026-0003-SUPPORT | 20 | 20 | 1 | 40 | 2 | 50 | 13:00–15:00 | support-move-lead@example.com |

Measure twice, cut once.
`

function useOwner() {
  const [owner, setOwner] = useState('Ada Lovelace')
  const owners = editInPlace<string>({
    kind: 'text',
    value: owner,
    save: (next) => new Promise((resolve) => setTimeout(() => resolve(setOwner(next)), 300)),
    control: (props) => (
      <Input
        id={props.id}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        readOnly={props.disabled}
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
  return { owner, owners }
}

function Record({
  layout,
  mobileOrder,
  railFields,
}: {
  layout: EntityViewLayout
  mobileOrder?: EntityViewMobileOrder
  railFields?: EntityViewRailFields
}) {
  const { owner, owners } = useOwner()
  const sections: EntityViewSection[] = [
    {
      title: 'Summary',
      placement: 'rail',
      fields: [
        { label: 'Owner', value: owner, edit: owners },
        { label: 'Floor', value: 'Third' },
        { label: 'Starts', value: 'Mar 2, 2026' },
        { label: 'Contact', value: 'facilities-desk@example.com' },
        { label: 'Budget', value: null, emptyLabel: 'No budget yet' },
      ],
    },
    {
      title: 'Links',
      placement: 'rail',
      content: (
        <ul className="flex flex-col gap-1">
          <li>
            <a className="text-link underline underline-offset-4" href="#floor-plan">
              Floor plan
            </a>
          </li>
          <li>
            <a className="text-link underline underline-offset-4" href="#movers">
              Movers' quote
            </a>
          </li>
        </ul>
      ),
    },
    { title: 'Notes', content: <Markdown>{NOTES}</Markdown> },
    { title: 'Follow-ups', content: null, emptyLabel: 'No follow-ups' },
  ]
  return (
    <EntityView
      layout={layout}
      mobileOrder={mobileOrder}
      railFields={railFields}
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      badges={<Badge variant="outline">In progress</Badge>}
      actions={<Button variant="outline">Edit</Button>}
      sections={sections}
    />
  )
}

function InRouter({
  layout,
  mobileOrder,
  railFields,
}: {
  layout: EntityViewLayout
  mobileOrder?: EntityViewMobileOrder
  railFields?: EntityViewRailFields
}) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <Record layout={layout} mobileOrder={mobileOrder} railFields={railFields} /> },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/EntityView',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const Column: StoryObj = { render: () => <InRouter layout="column" /> }

export const Rail: StoryObj = { render: () => <InRouter layout="rail" /> }

export const RailMainFirst: StoryObj = {
  name: 'Rail, main first',
  render: () => <InRouter layout="rail" mobileOrder="main-first" />,
}

function LoadingRail() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '/',
        element: <EntityView layout="rail" isLoading back={{ to: '/', label: 'Projects' }} sections={[]} />,
      },
    ]),
  )
  return <RouterProvider router={router} />
}

export const RailLoading: StoryObj = { render: () => <LoadingRail /> }

// A record with a strip of three figures that arrives after a second and
// a half: the loading skeleton keeps the strip's box (`stripFigures`), so
// the sections below don't jump down by its height
// (e2e/record-extras.spec.ts measures it).
const STRIP_STATS = [
  { label: 'Boxes', value: 12, icon: PackageIcon },
  { label: 'Starts', value: 'Mar 2', icon: CalendarIcon },
  { label: 'Teams', value: 3, icon: HashIcon },
]

function StripArrives() {
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 1500)
    return () => clearTimeout(timer)
  }, [])
  return (
    <EntityView
      layout="rail"
      isLoading={loading}
      title="Office move"
      back={{ to: '/', label: 'Projects' }}
      stripFigures={3}
      strip={<KeyStats stats={STRIP_STATS} />}
      sections={[{ title: 'Purpose', content: <p className="type-body">Move the team to the third floor.</p> }]}
    />
  )
}

export const StripWhileLoading: StoryObj = {
  name: 'Strip while loading',
  render: () => {
    const Story = () => {
      const [router] = useState(() => createMemoryRouter([{ path: '*', element: <StripArrives /> }]))
      return <RouterProvider router={router} />
    }
    return <Story />
  },
}

// A strip whose own query is still out (`loading`: the labels with a bar
// each, never the dash), and one with a figure edited in place that's
// empty (`edit`: the empty dash inside the editable value).
function StripStatesDemo() {
  const [boxes, setBoxes] = useState<number | null>(null)
  return (
    <EditInPlaceScope>
      <div className="flex flex-col gap-4 p-6">
        <KeyStats loading stats={STRIP_STATS} />
        <KeyStats
          stats={[
            { label: 'Boxes', edit: inPlace.number({ value: boxes, min: 0, save: async (next) => setBoxes(next) }) },
            { label: 'Teams', value: 3 },
          ]}
        />
      </div>
    </EditInPlaceScope>
  )
}

export const StripStates: StoryObj = {
  name: 'Strip states',
  render: () => {
    const Story = () => {
      const [router] = useState(() => createMemoryRouter([{ path: '*', element: <StripStatesDemo /> }]))
      return <RouterProvider router={router} />
    }
    return <Story />
  },
}

// Rail fields stacked: `railFields="stacked"`, each rail label above its
// value (Rail has them beside).
export const RailFieldsStacked: StoryObj = {
  name: 'Rail fields stacked',
  render: () => <InRouter layout="rail" railFields="stacked" />,
}

// --- Tabs -------------------------------------------------------------------
// A how-to record whose main column is grouped under tabs: Overview
// has no tab and stays above the list; Steps, Used in and Reasoning are
// tabs, the second with two sections. The rail always shows. The selected
// tab is `?tab=`: the story's memory router starts at the harness page's
// own `tab` (so e2e can open a deep link) and prints its address under the
// view. Owner, in Steps' Details, edits in place inside a tab.

function TabsRecord({ layout }: { layout: EntityViewLayout }) {
  const { owner, owners } = useOwner()
  const location = useLocation()
  const sections: EntityViewSection[] = [
    {
      title: 'Summary',
      placement: 'rail',
      fields: [
        { label: 'Floor', value: 'Third' },
        { label: 'Starts', value: 'Mar 2, 2026' },
        { label: 'Reviewed', value: null, emptyLabel: 'Never' },
      ],
    },
    { title: 'Overview', content: <p>How a team packs its desks the Friday before it moves.</p> },
    {
      title: 'Steps',
      tab: 'Steps',
      content: (
        <Markdown>
          {`1. Empty the shared shelves first.\n2. Pack each desk into labelled boxes.\n3. Leave the fragile boxes open until the movers check them.`}
        </Markdown>
      ),
    },
    {
      title: 'Details',
      tab: 'Steps',
      fields: [
        { label: 'Owner', value: owner, edit: owners },
        { label: 'Takes', value: 'About two hours' },
      ],
    },
    {
      title: 'Where it applies',
      tab: 'Used in',
      content: (
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Week 1: Finance</li>
          <li>Week 2: Design</li>
          <li>Week 3: Support</li>
        </ul>
      ),
    },
    {
      title: 'Exceptions',
      tab: 'Used in',
      content: null,
      emptyLabel: 'No exceptions',
    },
    {
      title: 'Why this order',
      tab: 'Reasoning',
      content: <Markdown>{NOTES}</Markdown>,
    },
  ]
  return (
    <>
      <EntityView
        layout={layout}
        mobileOrder="main-first"
        isLoading={false}
        back={{ to: '/', label: 'Guides' }}
        title="Packing a desk"
        badges={<Badge variant="outline">Current</Badge>}
        actions={<Button variant="outline">Delete</Button>}
        strip={
          <KeyStats
            stats={[
              { label: 'Steps', value: '3' },
              { label: 'Teams', value: '3' },
              { label: 'Takes', value: '2h' },
            ]}
          />
        }
        sections={sections}
      />
      <p data-testid="address" className="mt-6 type-caption text-muted-foreground">
        Page at {location.pathname + location.search}
      </p>
    </>
  )
}

function TabsInRouter({ layout }: { layout: EntityViewLayout }) {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '/', element: <TabsRecord layout={layout} /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const Tabs: StoryObj = { render: () => <TabsInRouter layout="rail" /> }

export const TabsColumn: StoryObj = { name: 'Tabs, column', render: () => <TabsInRouter layout="column" /> }

// --- The record standard: no right rail -----------------------------
// The `tabs` layout, the default (1A): Summary, the short facts placed
// `rail`, is the last tab, Details; Notes has a small box of facts beside
// it (placed `rail` with its `tab`), under it on a phone; the strip is as
// wide as its numbers (2A); the status is a StatusMark (5B). The memory
// router starts at the harness page's own `tab`, as Tabs does. The tab
// bar is 3B's: Changes shows its count, and the bar sticks with
// the record's name above it as Notes scrolls under it.

function DetailsTabRecord() {
  const location = useLocation()
  const sections: EntityViewSection[] = [
    {
      title: 'Summary',
      placement: 'rail',
      fields: [
        { label: 'Kind', value: 'Office move' },
        { label: 'Floor', value: 'Third' },
        { label: 'Starts', value: 'Mar 2, 2026' },
        { label: 'Owner', value: null, emptyLabel: 'Unassigned' },
        { label: 'Teams', value: <Badge variant="outline">Finance</Badge> },
      ],
    },
    { title: 'Notes', tab: 'Notes', content: <Markdown>{NOTES}</Markdown> },
    {
      title: 'Packing',
      tab: 'Notes',
      placement: 'rail',
      fields: [
        { label: 'Boxes', value: '12' },
        { label: 'Labels', value: 'By team' },
      ],
    },
    {
      title: 'Changes',
      tab: 'Changes',
      content: (
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>Mar 1: the movers moved to the morning.</li>
          <li>Feb 20: Support joins week 3.</li>
        </ul>
      ),
    },
  ]
  return (
    <>
      <EntityView
        isLoading={false}
        back={{ to: '/', label: 'Projects' }}
        title="Office move"
        badges={<StatusMark kind="active">In Progress</StatusMark>}
        actions={<IconAction icon={Trash2Icon} label="Delete" tone="destructive" />}
        tabCounts={{ Changes: 2 }}
        strip={
          <KeyStats
            stats={[
              { label: 'Boxes', value: '12', icon: PackageIcon },
              { label: 'Starts', value: 'Mar 2', icon: CalendarIcon },
              { label: 'Teams', value: '3', icon: HashIcon },
            ]}
          />
        }
        sections={sections}
      />
      <p data-testid="address" className="mt-6 type-caption text-muted-foreground">
        Page at {location.pathname + location.search}
      </p>
    </>
  )
}

function DetailsTabInRouter() {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '/', element: <DetailsTabRecord /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const DetailsTab: StoryObj = { name: 'Details tab', render: () => <DetailsTabInRouter /> }

// More tabs than a phone's row holds (a print: Notes, Models, Photos,
// Changes, Details): the row scrolls on its own, with no scrollbar on a
// phone, and fades out at each edge with more past it. Measured in
// e2e/entity-view-tab-fade.spec.ts.

function ManyTabsRecord() {
  const sections: EntityViewSection[] = [
    { title: 'Summary', placement: 'rail', fields: [{ label: 'Material', value: 'PETG' }] },
    { title: 'Notes', tab: 'Notes', content: <Markdown>{NOTES}</Markdown> },
    { title: 'Models', tab: 'Models', content: <p>Four designs considered.</p> },
    { title: 'Photos', tab: 'Photos', content: <p>Two photos of the shelf.</p> },
    { title: 'Changes', tab: 'Changes', content: <p>Mar 1: printed the bracket.</p> },
  ]
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Prints' }}
      title="Shelf bracket"
      tabCounts={{ Models: 4, Photos: 2, Changes: 3 }}
      sections={sections}
    />
  )
}

function ManyTabsInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <ManyTabsRecord /> }]))
  return <RouterProvider router={router} />
}

export const ManyTabs: StoryObj = { name: 'Many tabs', render: () => <ManyTabsInRouter /> }

// --- The facts rail --------------------------------------------
// `factsRail`: where the view has 60rem, the sections of short facts
// (`facts`, placed `rail`) sit in a 300px column beside the open tab's
// content (the strip above both) and leave Details. FactsRail
// keeps one long-text facts section (`fields`, the closing condition) in
// Details; FactsRailOnly has nothing else, so it has no Details tab;
// FactsRailNoTabs has cards and no tabs, the rail level with the first. A list of linked records with long
// titles (the Linked tab) stays a tab. Narrower than 60rem (a phone),
// every facts section is back in Details.

const LINKED = [
  'Ask the landlord whether the loading bay can be booked for the whole of the second morning',
  'Find out which of the old desks the recycling firm will still take after the end of the month',
]

function FactsRailRecord({ only, untabbed = false }: { only: boolean; untabbed?: boolean }) {
  const location = useLocation()
  const tab = (name: string) => (untabbed ? {} : { tab: name })
  const sections: EntityViewSection[] = [
    { title: 'Purpose', ...tab('Purpose'), content: <Markdown>{'Move the team to the third floor over two weekends.'}</Markdown> },
    {
      title: 'Linked',
      ...tab('Linked'),
      content: (
        <ul className="flex list-disc flex-col gap-1 pl-5">
          {LINKED.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ),
    },
    {
      title: 'Facts',
      placement: 'rail',
      facts: [
        { label: 'Status', kind: 'status', status: 'active', word: 'Open' },
        { label: 'By', kind: 'text', text: 'Mar 2, 2026' },
        { label: 'Boxes', kind: 'text', text: 12 },
        { label: 'Owner', kind: 'record', name: 'Sam Example', to: '/people/3', short: true },
        { label: 'Teams', kind: 'badges', items: ['Finance', 'Support'] },
        { label: 'Open Tasks', kind: 'count', count: 4, to: '/tasks?project=1' },
        { label: 'Floor Plan', kind: 'link', href: 'https://example.com/plan', name: 'Plan (PDF)' },
        { label: 'Lift', kind: 'text', text: null, emptyLabel: 'Not booked' },
      ],
    },
    ...(only
      ? []
      : [
          {
            title: 'Closing',
            placement: 'rail' as const,
            fields: [{ label: 'Closes When', value: 'Every team has unpacked and the old floor is handed back clean' }],
          },
        ]),
  ]
  return (
    <>
      <EntityView
        isLoading={false}
        back={{ to: '/', label: 'Projects' }}
        title="Office move"
        badges={<StatusMark kind="active">In Progress</StatusMark>}
        actions={<IconAction icon={Trash2Icon} label="Delete" tone="destructive" />}
        tabCounts={{ Linked: LINKED.length }}
        factsRail
        strip={
          <KeyStats
            stats={[
              { label: 'Boxes', value: '12', icon: PackageIcon },
              { label: 'Starts', value: 'Mar 2', icon: CalendarIcon },
            ]}
          />
        }
        sections={sections}
      />
      <p data-testid="address" className="mt-6 type-caption text-muted-foreground">
        Page at {location.pathname + location.search}
      </p>
    </>
  )
}

function FactsRailInRouter({ only, untabbed }: { only: boolean; untabbed?: boolean }) {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '*', element: <FactsRailRecord only={only} untabbed={untabbed} /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const FactsRail: StoryObj = { name: 'Facts rail', render: () => <FactsRailInRouter only={false} /> }

export const FactsRailOnly: StoryObj = { name: 'Facts rail, nothing else', render: () => <FactsRailInRouter only /> }

export const FactsRailNoTabs: StoryObj = {
  name: 'Facts rail, no tabs',
  render: () => <FactsRailInRouter only untabbed />,
}

// --- The facts rail arriving after the first render ----------------
// The view's room starts at 40rem and grows to the page's width 150ms
// later, as a page whose column settles after load does: the rail comes
// in after the record is already on screen. Notes open on a click with
// `autoFocus`; one opened before the rail arrives stays open and focused.
// Mounts counts how many times the open tab's sections mounted (the
// rail's arrival remounts nothing). e2e/facts-rail-arrives.spec.ts.

let factsRailMounts = 0

function MountCount() {
  useEffect(() => {
    factsRailMounts += 1
    document.body.dataset.panelMounts = String(factsRailMounts)
  }, [])
  return <p>Mounted with the tab.</p>
}

function FactsRailArrivesRecord() {
  const [notes, setNotes] = useState('Book the lift for the second morning.')
  const sections: EntityViewSection[] = [
    {
      title: 'Notes',
      tab: 'Notes',
      content: <Markdown>{notes}</Markdown>,
      edit: editInPlace<string>({
        kind: 'long-text',
        value: notes,
        save: async (text) => setNotes(text),
        control: (props) => (
          <RichTextEditor
            id={props.id}
            defaultValue={props.value}
            onChange={props.onChange}
            onProblem={props.onProblem}
            readOnly={props.disabled}
            autoFocus
            toolbar={false}
            aria-label={props.label}
            aria-describedby={props.describedBy}
          />
        ),
      }),
    },
    { title: 'Mounts', tab: 'Notes', content: <MountCount /> },
    { title: 'Linked', tab: 'Linked', content: <Markdown>{'Nothing linked yet.'}</Markdown> },
    {
      title: 'Facts',
      placement: 'rail',
      facts: [
        { label: 'Status', kind: 'status', status: 'active', word: 'Open' },
        { label: 'Boxes', kind: 'text', text: 12 },
      ],
    },
  ]
  return <EntityView isLoading={false} back={{ to: '/', label: 'Projects' }} title="Office move" factsRail sections={sections} />
}

function FactsRailArrivesInRouter() {
  const [roomy, setRoomy] = useState(false)
  useEffect(() => {
    const timer = setTimeout(() => setRoomy(true), 150)
    return () => clearTimeout(timer)
  }, [])
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <FactsRailArrivesRecord /> }]))
  return (
    <div data-testid="room" className={roomy ? undefined : 'max-w-[40rem]'}>
      <RouterProvider router={router} />
    </div>
  )
}

export const FactsRailArrives: StoryObj = { name: 'Facts rail, arriving after load', render: () => <FactsRailArrivesInRouter /> }

// --- The record's status in the rail -------------------------------
// The status first at the top of the rail, whatever its place: Status is
// listed last in its section, and its section after Schedule. It changes
// only through an action, so it's read-only, with "Close…" under it (the
// app's own dialog, opened from the fact's button) and a hint saying why.
// Teams are badges with icons. The strip's values are edited in place,
// inline: nothing moves when one is hovered or focused, so the click
// lands on the value under the mouse (e2e/facts-rail.spec.ts).

function CloseDialog({ trigger, onClose }: { trigger: ReactElement; onClose: () => void }) {
  return (
    <Dialog>
      <DialogTrigger render={trigger} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Close this project?</DialogTitle>
          <DialogDescription>Closing records today's date and a reason.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <DialogClose render={<Button />} onClick={onClose}>
            Close Project
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const STRIP_START = { boxes: 84, crates: 12, floor: 'Third', lift: 'Mar 9', budget: 4200, teams: 3 }

function FactsRailStatusRecord() {
  const [closed, setClosed] = useState(false)
  const [strip, setStrip] = useState(STRIP_START)
  const save = (patch: Partial<typeof STRIP_START>) =>
    new Promise((resolve) => setTimeout(() => resolve(setStrip((was) => ({ ...was, ...patch }))), 200))
  // The numbers take `edit`, as a rail fact does; the words are the app's
  // own EditableValue in `value`, the older way, which still works.
  const number = (key: 'boxes' | 'crates' | 'budget' | 'teams', label: string) => ({
    label,
    edit: inPlace.number({ value: strip[key], min: 0, save: (next) => save({ [key]: next ?? 0 }) }),
  })
  const text = (key: 'floor' | 'lift', label: string) => ({
    label,
    value: <EditableValue label={label} layout="inline" edit={inPlace.text({ value: strip[key], save: (next) => save({ [key]: next ?? '' }) })} />,
  })
  const sections: EntityViewSection[] = [
    { title: 'Purpose', tab: 'Purpose', content: <Markdown>{'Move the team to the third floor over two weekends.'}</Markdown> },
    {
      title: 'Schedule',
      placement: 'rail',
      facts: [
        { label: 'Starts', kind: 'text', text: 'Mar 2, 2026' },
        { label: 'Ends', kind: 'text', text: 'Mar 16, 2026' },
      ],
    },
    {
      title: 'Facts',
      placement: 'rail',
      facts: [
        { label: 'Owner', kind: 'record', name: 'Sam Example', to: '/people/3', short: true },
        {
          label: 'Teams',
          kind: 'badges',
          items: [
            { label: 'Finance', icon: HashIcon },
            { label: 'Support', icon: <CircleDotIcon className="size-3" /> },
            'Facilities',
          ],
        },
        {
          label: 'Status',
          recordStatus: true,
          kind: 'status',
          status: closed ? 'done' : 'active',
          word: closed ? 'Closed' : 'Open',
          hint: 'Changes when the project is closed, which records a date and a reason.',
          action: closed
            ? undefined
            : { label: 'Close…', render: (button) => <CloseDialog trigger={button} onClose={() => setClosed(true)} /> },
        },
      ],
    },
  ]
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      factsRail
      strip={
        <KeyStats
          stats={[
            number('boxes', 'Boxes'),
            number('crates', 'Crates'),
            text('floor', 'Floor'),
            text('lift', 'Lift'),
            number('budget', 'Budget'),
            number('teams', 'Teams'),
          ]}
        />
      }
      sections={sections}
    />
  )
}

function FactsRailStatusInRouter() {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '*', element: <FactsRailStatusRecord /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const FactsRailStatus: StoryObj = { name: 'Facts rail, status', render: () => <FactsRailStatusInRouter /> }

// A rating in the facts rail: a score out of five as stars,
// edited in place (a pick saves), one as hearts, a quality level as the
// step bar, and an empty one. Each drawn as the list's cells draw it, and
// named "4 of 5". e2e/facts-rail-rating.spec.ts measures them.
const SCORE_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({ value, label: `${value} of 5` }))

function FactsRailRatingRecord() {
  const [rating, setRating] = useState<number | null>(4)
  const sections: EntityViewSection[] = [
    { title: 'Summary', tab: 'Summary', content: <Markdown>{'A long novel about a lighthouse keeper and the town below.'}</Markdown> },
    {
      title: 'Facts',
      placement: 'rail',
      facts: [
        { label: 'Author', kind: 'text', text: 'A. Marsh' },
        {
          label: 'My Rating',
          kind: 'rating',
          value: rating,
          edit: inPlace.select({
            value: rating,
            options: SCORE_OPTIONS,
            emptyLabel: 'Not rated',
            save: (next) => new Promise((resolve) => setTimeout(() => resolve(setRating(next)), 200)),
          }),
        },
        { label: 'Loved', kind: 'rating', look: 'hearts', value: 3 },
        { label: 'Print', kind: 'rating', look: 'bar', value: 4, word: 'High' },
        { label: 'Critics', kind: 'rating', value: null, emptyLabel: 'Not rated' },
        { label: 'Pages', kind: 'text', text: 412 },
      ],
    },
  ]
  return <EntityView isLoading={false} back={{ to: '/', label: 'Books' }} title="Harbour Lights" factsRail sections={sections} />
}

function FactsRailRatingInRouter() {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '*', element: <FactsRailRatingRecord /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const FactsRailRating: StoryObj = { name: 'Facts rail, rating', render: () => <FactsRailRatingInRouter /> }

// --- The facts rail with long values ----------------------------------
// A task-like record whose rail values run long: a place, a word or two
// more than the rail fits, a badge with its icon, two badges, one badge
// longer than the rail, an unbroken code, a record, a link out and a
// list. Nothing in the rail is ever cut: each value wraps onto another
// line, a badge inside its badge, unbroken text anywhere. The Emoji fact
// is Noto's picture, edited in place. The rail is 300px at Regular,
// 375px at Large and 420px at Extra Large; the title takes its row up to
// the header's buttons. e2e/facts-rail-long.spec.ts measures it at all
// three densities (`&density=large`), and in a dialog.
const EFFORT_OPTIONS = [
  { value: 'quick', label: 'Quick win' },
  { value: 'small', label: 'Small' },
  { value: 'large', label: 'Large' },
]

function FactsRailLongRecord() {
  const [emoji, setEmoji] = useState<string | null>('🔧')
  const [effort, setEffort] = useState<string | null>('quick')
  const [savedTitle, , titleText] = useText('Fix the leaking tap')
  const title = savedTitle ?? 'Fix the leaking tap'
  const sections: EntityViewSection[] = [
    { title: 'Notes', tab: 'Notes', print: true, content: <Markdown>{'The washer is the half-inch kind. Turn the water off first.'}</Markdown> },
    {
      title: 'Task',
      placement: 'rail',
      print: true,
      facts: [
        { label: 'Status', kind: 'status', status: 'active', word: 'Doing', recordStatus: true },
        { label: 'Type', kind: 'text', text: 'Project' },
        {
          label: 'Effort',
          kind: 'badges',
          items: effort ? [{ label: EFFORT_OPTIONS.find((option) => option.value === effort)!.label, icon: ZapIcon }] : [],
          edit: inPlace.select({
            value: effort,
            options: EFFORT_OPTIONS,
            save: (next) => new Promise((resolve) => setTimeout(() => resolve(setEffort(next)), 200)),
          }),
        },
        { label: 'Impact', kind: 'badges', items: [{ label: 'Critical', icon: ChevronsUpIcon, tone: 'destructive' }] },
        { label: 'Where', kind: 'text', text: 'Under the kitchen sink, left side' },
        { label: 'Interest', kind: 'text', text: 'Somewhat interested' },
        { label: 'Categories', kind: 'badges', items: [{ label: 'Home', icon: HouseIcon }, 'Plumbing and water'] },
        { label: 'Waiting On', kind: 'badges', items: ['The second payment on the car has cleared'] },
        { label: 'Part Code', kind: 'text', text: 'WASHER-HALF-INCH-COMPRESSION-0012' },
        {
          label: 'Emoji',
          kind: 'emoji',
          emoji,
          emptyLabel: 'None',
          edit: inPlace.text({
            value: emoji,
            save: (next) => new Promise((resolve) => setTimeout(() => resolve(setEmoji(next)), 200)),
          }),
        },
        { label: 'Supplier', kind: 'record', name: 'Example Hardware and Plumbing Supply', to: '/suppliers/4', short: true },
        { label: 'Guide', kind: 'link', href: 'https://example.com/washer', name: 'Replacing a compression washer, step by step' },
        {
          label: 'Parts',
          kind: 'list',
          items: [
            { name: 'Half-inch rubber washer, pack of ten', to: '/parts/1' },
            { name: 'Thread seal tape', href: 'https://example.com/tape' },
          ],
        },
      ],
    },
  ]
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Tasks' }}
      title={title}
      titleEdit={{ ...titleText, label: 'Title' }}
      subtitle="No more drip under the sink"
      factsRail
      actions={
        <>
          <IconAction icon={FlagIcon} label="Flag as a focus task" />
          <Button variant="outline">Delete</Button>
        </>
      }
      sections={sections}
    />
  )
}

function FactsRailLongInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([{ path: '*', element: <FactsRailLongRecord /> }], {
      initialEntries: [new URLSearchParams(window.location.search).get('tab') ? `/?tab=${new URLSearchParams(window.location.search).get('tab')}` : '/'],
    }),
  )
  return <RouterProvider router={router} />
}

export const FactsRailLong: StoryObj = { name: 'Facts rail, long values', render: () => <FactsRailLongInRouter /> }

// The same record in a record dialog (RecordDialogRoute) over its list:
// the rail beside the body where the dialog's 70rem has room for it at
// the Text Size in force, folded into Details where it hasn't; either way
// nothing in it is cut.
function FactsRailLongDialogInRouter() {
  const [router] = useState(() => {
    const list = { pathname: '/tasks', search: '', hash: '' }
    return createMemoryRouter(
      [
        {
          path: '/tasks',
          element: <RecordDialogRoute list={<p className="type-body text-foreground">Tasks</p>} label="Task" />,
          children: [{ path: ':id', element: <FactsRailLongRecord /> }],
        },
      ],
      { initialEntries: [list, { pathname: '/tasks/1', state: recordDialogState({ ...list, state: null }) }], initialIndex: 1 },
    )
  })
  return <RouterProvider router={router} />
}

export const FactsRailLongInADialog: StoryObj = {
  name: 'Facts rail, long values in a dialog',
  render: () => <FactsRailLongDialogInRouter />,
}

// The record extras: yes/no facts as switches in the rail (one
// with on/off words and a slow save, one plain, one read-only with a hint
// saying why), header badges edited in place that keep their pencil's
// room, strip values with an info tip and an action, and a header button
// with a hint line under it. e2e/record-extras.spec.ts measures them.
const STAGE_OPTIONS = [
  { value: 'draft', label: 'Draft' },
  { value: 'review', label: 'In review' },
  { value: 'final', label: 'Final' },
]
const KIND_OPTIONS = [
  { value: 'guide', label: 'Guide' },
  { value: 'note', label: 'Note' },
]

function RecordExtrasRecord() {
  const [shared, setShared] = useState(true)
  const [reminders, setReminders] = useState(false)
  const [stage, setStage] = useState('review')
  const [kind, setKind] = useState('guide')
  const [checks, setChecks] = useState(0)
  const [searches, setSearches] = useState(12)
  const slow = (apply: () => void) => new Promise((resolve) => setTimeout(() => resolve(apply()), 300))
  const sections: EntityViewSection[] = [
    { title: 'Body', tab: 'Body', content: <Markdown>{'How the team hands work over at the end of a shift.'}</Markdown> },
    {
      title: 'Facts',
      placement: 'rail',
      facts: [
        { label: 'Owner', kind: 'text', text: 'Sam Example' },
        { label: 'Shared', kind: 'switch', checked: shared, on: 'With the team', off: 'Only me', onCheckedChange: (next) => slow(() => setShared(next)) },
        { label: 'Reminders', kind: 'switch', checked: reminders, onCheckedChange: setReminders },
        {
          label: 'Archived',
          kind: 'switch',
          checked: false,
          onCheckedChange: () => {},
          disabled: true,
          hint: 'A guide in review is never archived.',
        },
        { label: 'Pages', kind: 'text', text: 4 },
      ],
    },
  ]
  const badge = (label: string, value: string, options: typeof STAGE_OPTIONS, save: (next: string) => void) => (
    <EditableValue
      label={label}
      layout="inline"
      edit={inPlace.select({ value, options, save: (next) => slow(() => save(next ?? value)) })}
    >
      <Badge variant="outline">{options.find((option) => option.value === value)?.label}</Badge>
    </EditableValue>
  )
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Guides' }}
      title="Shift handover"
      factsRail
      badges={
        <>
          {badge('Stage', stage, STAGE_OPTIONS, setStage)}
          {badge('Kind', kind, KIND_OPTIONS, setKind)}
          <Badge variant="outline">Team</Badge>
        </>
      }
      strip={
        <KeyStats
          stats={[
            { label: 'Readers', icon: HashIcon, value: '18', info: 'People who opened it this month.' },
            {
              label: 'Checks',
              icon: CircleDotIcon,
              value: String(checks),
              action: { label: 'Check Now', onClick: () => setChecks((was) => was + 1) },
            },
            { label: 'Updated', icon: CalendarIcon, value: 'Nov 2' },
          ]}
        />
      }
      actions={
        <>
          <Button variant="outline">Print</Button>
          <ActionHint hint={`${searches} searches left`}>
            <Button onClick={() => setSearches((was) => Math.max(0, was - 1))}>Search</Button>
          </ActionHint>
        </>
      }
      sections={sections}
    />
  )
}

function RecordExtrasInRouter() {
  const [router] = useState(() => {
    const tab = new URLSearchParams(window.location.search).get('tab')
    return createMemoryRouter([{ path: '*', element: <RecordExtrasRecord /> }], {
      initialEntries: [tab ? `/?tab=${encodeURIComponent(tab)}` : '/'],
    })
  })
  return <RouterProvider router={router} />
}

export const RecordExtras: StoryObj = { name: 'Record extras', render: () => <RecordExtrasInRouter /> }

// The `tabs` layout with no other tab: the facts stay in the column, in
// their place, their labels beside their values.
export const DetailsInTheColumn: StoryObj = {
  name: 'Details in the column',
  render: () => <InRouter layout="tabs" />,
}

// --- A notice and a footer ------------------------------------------------

// A held record: the notice across the page under the header, cleared by
// the action (as a tick elsewhere on the page would), and the data's
// sources credited under both columns.
function HeldRecord() {
  const [held, setHeld] = useState(true)
  return (
    <EntityView
      layout="rail"
      isLoading={false}
      back={{ to: '/', label: 'Books' }}
      title="The Fall of Hyperion"
      badges={<Badge variant="outline">To read</Badge>}
      notice={
        held && (
          <Notice
            tone="warning"
            title="On hold"
            action={
              <Button size="sm" variant="outline" onClick={() => setHeld(false)}>
                Release the Hold
              </Button>
            }
          >
            Read “Hyperion” first: this one follows it.
          </Notice>
        )
      }
      sections={[
        {
          title: 'Details',
          placement: 'rail',
          fields: [
            { label: 'Author', value: 'Dan Simmons' },
            { label: 'Published', value: '1990' },
          ],
        },
        { title: 'Notes', content: <Markdown>{NOTES}</Markdown> },
      ]}
      footer={
        <SourceCredit
          sources={[
            {
              name: 'Open Library',
              href: 'https://openlibrary.org',
              icon: ExampleLibraryMark,
              note: 'Covers and editions are Open Library’s, under its terms.',
            },
            { name: 'Wikidata', href: 'https://www.wikidata.org' },
          ]}
        />
      }
    />
  )
}

// A made-up mark for the credit, as an app keeps its own: an icon
// component that passes className and aria-hidden on to its <svg>.
function ExampleLibraryMark({ className, ...rest }: { className?: string; 'aria-hidden'?: boolean | 'true' | 'false' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} {...rest}>
      <path d="M4 4h4v16H4zM10 4h4v16h-4zM16.2 4.6l3.8-1 3.9 15.5-3.9 1z" />
    </svg>
  )
}

function HeldInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <HeldRecord /> }]))
  return <RouterProvider router={router} />
}

export const NoticeAndFooter: StoryObj = { render: () => <HeldInRouter /> }

// --- Lists edited in place ------------------------------------------------

type Task = { text: string; done: boolean }
type Link = { label: string; url: string }

// A list held in state, saved after a short wait like a server would. The
// change is applied to the latest list when the "request" is sent, as
// useRecordUpdate does. An item whose text is "refuse" is refused the way
// a 422 is, with the field error on that item.
function useSavedList<TItem>(initial: TItem[], refused: (item: TItem) => boolean) {
  const [items, setItems] = useState(initial)
  const latest = useRef(initial)
  const save = (change: (current: TItem[]) => TItem[]) =>
    new Promise<void>((resolve, reject) =>
      setTimeout(() => {
        const next = change(latest.current)
        const at = next.findIndex(refused)
        if (at !== -1) {
          const error: AppError = {
            kind: 'validation',
            message: 'Check the highlighted fields.',
            fieldErrors: { [`items.${at}`]: ['That one is refused, as a server would.'] },
          }
          reject(error)
          return
        }
        latest.current = next
        setItems(next)
        resolve()
      }, 300),
    )
  return { items, setItems: (next: TItem[]) => setItems((latest.current = next)), save }
}

const TASK_SCHEMA = {
  safeParse: (value: unknown) => {
    const tasks = value as Task[]
    const blank = tasks.findIndex((task) => task.text.trim() === '')
    if (blank !== -1) return { success: false as const, error: { issues: [{ message: 'Write something or remove the item', path: [blank, 'text'] }] } }
    if (tasks.length > 10) return { success: false as const, error: { issues: [{ message: 'A checklist can have at most 10 items', path: [] }] } }
    return { success: true as const, data: tasks.map((task) => ({ ...task, text: task.text.trim() })) }
  },
}

function ListsRecord() {
  const tasks = useSavedList<Task>(
    [
      { text: 'Book the lift', done: true },
      { text: 'Label the boxes', done: false },
      { text: 'Return the keys', done: false },
    ],
    (task) => task.text === 'refuse',
  )
  const links = useSavedList<Link>([{ label: 'Floor plan', url: 'https://example.com/plan' }], (link) => link.label === 'refuse')

  const checklist = editInPlace<Task>({
    kind: 'list',
    value: tasks.items,
    schema: TASK_SCHEMA,
    save: tasks.save,
    newItem: () => ({ text: '', done: false }),
    itemName: (index) => `item ${index + 1}`,
    addLabel: 'Add Item',
    // A quick action: the box ticks and saves on its own; the text edits.
    renderShown: (task, index) => (
      <span className="flex items-start gap-2">
        <Checkbox
          className="mt-0.5"
          checked={task.done}
          aria-label={`Done: ${task.text}`}
          onCheckedChange={(done) => tasks.setItems(tasks.items.map((other, i) => (i === index ? { ...other, done } : other)))}
        />
        <span className={task.done ? 'text-muted-foreground' : undefined}>{task.text}</span>
      </span>
    ),
    // The form's row: the box and the text, over the draft.
    renderItem: ({ value, onChange, disabled, invalid, describedBy, index }) => (
      <span className="flex w-full items-start gap-2">
        <Checkbox
          className="mt-2.5"
          checked={value.done}
          disabled={disabled}
          aria-label={`Item ${index + 1} done`}
          onCheckedChange={(done) => onChange({ ...value, done })}
        />
        <Input
          value={value.text}
          readOnly={disabled}
          aria-invalid={invalid || undefined}
          aria-label={`Item ${index + 1} text`}
          aria-describedby={describedBy}
          onChange={(event) => onChange({ ...value, text: event.target.value })}
        />
      </span>
    ),
  })

  const linkList = editInPlace<Link>({
    kind: 'list',
    value: links.items,
    save: links.save,
    newItem: () => ({ label: '', url: '' }),
    itemName: (index) => `link ${index + 1}`,
    addLabel: 'Add Link',
    renderShown: (link) => (
      <a className="text-link underline underline-offset-4" href={link.url}>
        {link.label}
      </a>
    ),
    renderItem: ({ value, onChange, disabled, invalid, describedBy, index }) => (
      <span className="flex w-full flex-col gap-1.5">
        <Input
          value={value.label}
          readOnly={disabled}
          aria-invalid={invalid || undefined}
          aria-label={`Link ${index + 1} label`}
          aria-describedby={describedBy}
          onChange={(event) => onChange({ ...value, label: event.target.value })}
        />
        <Input
          value={value.url}
          readOnly={disabled}
          aria-label={`Link ${index + 1} address`}
          onChange={(event) => onChange({ ...value, url: event.target.value })}
        />
      </span>
    ),
  })

  const done = tasks.items.filter((task) => task.done).length
  const sections: EntityViewSection[] = [
    { title: 'Links', placement: 'rail', content: null, emptyLabel: 'No links', edit: linkList },
    {
      title: 'Checklist',
      content: tasks.items.length > 0 && (
        <p className="type-caption tabular-nums text-muted-foreground">
          {done}/{tasks.items.length} done
        </p>
      ),
      emptyLabel: 'No items',
      edit: checklist,
    },
    { title: 'Notes', content: <Markdown>Measure twice, cut once.</Markdown> },
  ]
  return (
    <EntityView
      layout="rail"
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      sections={sections}
    />
  )
}

function ListsInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <ListsRecord /> }]))
  return <RouterProvider router={router} />
}

export const Lists: StoryObj = { render: () => <ListsInRouter /> }

// --- Long text that autosaves ---------------------------------------------

// Notes that are the editor itself (`alwaysEditable`), a summary that
// opens on a click and autosaves as it's typed (`autosave`), and a plan
// that opens on a click and saves only on leaving it (no autosave: Esc on
// a changed draft asks). Each save takes 500ms, so "Saving…" shows; text
// with "refuse" in it is refused the way a 500 is. Saves counts the
// requests a server would get; "Change Notes Elsewhere" is another tab's
// save arriving (a refetch).
function AutosaveRecord() {
  const [saved, setSaved] = useState({
    notes: 'Pack the shared shelves first.',
    summary: 'Moving to the third floor.',
    plan: 'Step one.\n\nStep two.\n\nStep three.',
  })
  const [saves, setSaves] = useState(0)
  const saveText = (field: 'notes' | 'summary' | 'plan') => (text: string) =>
    new Promise<void>((resolve, reject) =>
      setTimeout(() => {
        setSaves((count) => count + 1)
        if (text.includes('refuse')) {
          const error: AppError = { kind: 'server', message: 'The server refused it, as a server would.' }
          reject(error)
          return
        }
        setSaved((current) => ({ ...current, [field]: text }))
        resolve()
      }, 500),
    )
  const longText = (field: 'notes' | 'summary' | 'plan', alwaysEditable: boolean, autosave = true) =>
    editInPlace<string>({
      kind: 'long-text',
      value: saved[field],
      autosave,
      alwaysEditable,
      save: saveText(field),
      control: (props) => (
        <RichTextEditor
          id={props.id}
          defaultValue={props.value}
          onChange={props.onChange}
          onProblem={props.onProblem}
          readOnly={props.disabled}
          autoFocus={!alwaysEditable}
          toolbar={alwaysEditable}
          aria-invalid={props.invalid || undefined}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    })
  const sections: EntityViewSection[] = [
    {
      title: 'Saved',
      placement: 'rail',
      fields: [
        { label: 'Saves', value: String(saves) },
        { label: 'Saved Notes', value: <span data-testid="saved-notes">{saved.notes}</span> },
        {
          label: 'Elsewhere',
          value: (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setSaved((current) => ({ ...current, notes: `${current.notes}\n\nAdded in another tab.` }))}
            >
              Change Notes Elsewhere
            </Button>
          ),
        },
      ],
    },
    { title: 'Summary', content: <Markdown>{saved.summary}</Markdown>, edit: longText('summary', false) },
    { title: 'Notes', content: <Markdown>{saved.notes}</Markdown>, edit: longText('notes', true) },
    { title: 'Plan', content: <Markdown>{saved.plan}</Markdown>, edit: longText('plan', false, false) },
  ]
  return (
    <>
      <EntityView layout="rail" isLoading={false} back={{ to: '/projects', label: 'Projects' }} title="Office move" sections={sections} />
      <Toaster />
    </>
  )
}

function AutosaveInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <AutosaveRecord /> },
      { path: '/projects', element: <p>Projects</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

export const Autosave: StoryObj = { render: () => <AutosaveInRouter /> }

// Task boxes in notes edited in place tick where they're read, saving
// through the section's own save, with no `onTasksChange`: Packing list
// ticks; Checklist template says `tasks: false`, so its boxes stay
// pictures. "Refuse Next Save" makes the next save fail as a 500 would:
// the box goes back and a toast says so. e2e/markdown-tasks.spec.ts.
function TasksRecord() {
  const [saved, setSaved] = useState({
    packing: '- [x] Book the lift for Saturday morning\n- [ ] Return the spare desk keys\n- [ ] Photograph the cable setup',
    template: '- [ ] Lights off\n- [ ] Windows shut',
  })
  const [refuse, setRefuse] = useState(false)
  const longText = (field: 'packing' | 'template') =>
    editInPlace<string>({
      kind: 'long-text',
      value: saved[field],
      save: (text) =>
        new Promise<void>((resolve, reject) =>
          setTimeout(() => {
            if (refuse) {
              setRefuse(false)
              const error: AppError = { kind: 'server', message: 'The server refused it, as a server would.' }
              reject(error)
              return
            }
            setSaved((current) => ({ ...current, [field]: text }))
            resolve()
          }, 200),
        ),
      control: (props) => (
        <RichTextEditor
          id={props.id}
          defaultValue={props.value}
          onChange={props.onChange}
          onProblem={props.onProblem}
          readOnly={props.disabled}
          autoFocus
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    })
  const sections: EntityViewSection[] = [
    { title: 'Packing list', content: <Markdown>{saved.packing}</Markdown>, edit: longText('packing') },
    { title: 'Checklist template', content: <Markdown>{saved.template}</Markdown>, edit: longText('template'), tasks: false },
    {
      title: 'Saved',
      placement: 'rail',
      fields: [
        { label: 'Packing list', value: <span data-testid="saved-packing" className="whitespace-pre-line">{saved.packing}</span> },
        {
          label: 'Next save',
          value: (
            <Button variant="outline" size="sm" aria-pressed={refuse} onClick={() => setRefuse(true)}>
              Refuse Next Save
            </Button>
          ),
        },
      ],
    },
  ]
  return (
    <>
      <EntityView layout="rail" isLoading={false} back={{ to: '/', label: 'Projects' }} title="Office move" sections={sections} />
      <Toaster />
    </>
  )
}

function TasksInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <TasksRecord /> }]))
  return <RouterProvider router={router} />
}

export const TasksTickWhereEdited: StoryObj = { render: () => <TasksInRouter /> }

// A long note edited where it's read (`inline`), 80 paragraphs, in a
// 900px window: the save's line and a refusal must stay in view.
// Text with "refuse" in it is refused the way a 500 is; text with
// "unsavable" makes the control report a problem instead of a change (as
// RichTextEditor does when it can't save without rewriting what wasn't
// edited).
const LONG_NOTE = Array.from({ length: 80 }, (_, index) => `Paragraph ${index + 1} of the move notes.`).join('\n\n')

function LongInlineRecord() {
  const [saved, setSaved] = useState(LONG_NOTE)
  const [saves, setSaves] = useState(0)
  const notes = editInPlace<string>({
    kind: 'long-text',
    inline: true,
    value: saved,
    save: (text) =>
      new Promise<void>((resolve, reject) =>
        setTimeout(() => {
          setSaves((count) => count + 1)
          if (text.includes('refuse')) {
            const error: AppError = { kind: 'server', message: 'The server refused it, as a server would.' }
            reject(error)
            return
          }
          setSaved(text)
          resolve()
        }, 300),
      ),
    control: (props) => (
      <RichTextEditor
        id={props.id}
        defaultValue={props.value}
        onChange={(text) => {
          if (text.includes('unsavable')) {
            props.onProblem("This text can't be saved without changing parts you didn't edit.")
            return
          }
          props.onProblem(null)
          props.onChange(text)
        }}
        onProblem={props.onProblem}
        readOnly={props.disabled}
        inline={props.inline}
        toolbar="floating"
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
  const sections: EntityViewSection[] = [
    { title: 'Saved', placement: 'rail', fields: [{ label: 'Saves', value: <span data-testid="saves">{saves}</span> }] },
    { title: 'Notes', content: <Markdown>{saved}</Markdown>, edit: notes },
  ]
  return (
    <>
      <EntityView isLoading={false} back={{ to: '/projects', label: 'Projects' }} title="Office move" sections={sections} />
      <Toaster />
    </>
  )
}

function LongInlineInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <LongInlineRecord /> },
      { path: '/projects', element: <p>Projects</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

export const LongInline: StoryObj = { render: () => <LongInlineInRouter /> }

// HeaderSlots: `subtitle` under the title, a goal edited in place there
// (an <EditableValue> of its own), and `strip`, the record's key numbers
// as <KeyStats>, above the rail and the main column (before both on a
// phone).
function HeaderSlotsRecord() {
  const [goal, setGoal] = useState('Every team settled on the third floor by the end of March.')
  const goals = editInPlace<string>({
    kind: 'text',
    value: goal,
    save: (next) => new Promise((resolve) => setTimeout(() => resolve(setGoal(next)), 300)),
    control: (props) => (
      <Input
        id={props.id}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        readOnly={props.disabled}
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
  const sections: EntityViewSection[] = [
    {
      title: 'Summary',
      placement: 'rail',
      fields: [
        { label: 'Floor', value: 'Third' },
        { label: 'Starts', value: 'Mar 2, 2026' },
      ],
    },
    { title: 'Notes', content: <Markdown>Measure twice, cut once.</Markdown> },
  ]
  return (
    <EntityView
      layout="rail"
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      subtitle={
        <EditableValue label="Goal" edit={goals} layout="inline">
          {goal}
        </EditableValue>
      }
      badges={<Badge variant="outline">In progress</Badge>}
      strip={
        <KeyStats
          stats={[
            { label: 'Boxes packed', value: '84', hint: 'of 125' },
            { label: 'Teams moved', value: '1', hint: 'of 3' },
            { label: 'Next lift slot', value: 'Mar 9' },
            { label: 'Budget left', value: null },
          ]}
        />
      }
      actions={<Button variant="outline">Edit</Button>}
      sections={sections}
    />
  )
}

function HeaderSlotsInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <HeaderSlotsRecord /> }]))
  return <RouterProvider router={router} />
}

export const HeaderSlots: StoryObj = { render: () => <HeaderSlotsInRouter /> }

// --- Leading -----------------------------------------------------------------
// `leading`, left of the title: a person's initials as an avatar
// (Leading), and an icon as a record's mark beside a long title (Leading,
// a mark), with a subtitle, badges and actions, so the header's wrapping
// is seen with it at a phone's width too.

function AvatarRecord() {
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'People' }}
      title="Ada Lovelace"
      leading={
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full bg-muted type-section-title text-foreground"
        >
          AL
        </span>
      }
      subtitle="Facilities lead, third floor"
      badges={<Badge variant="outline">Mover</Badge>}
      actions={<Button variant="outline">Delete</Button>}
      sections={[{ title: 'Notes', content: <p>Keeps the floor plan.</p> }]}
    />
  )
}

function MarkRecord() {
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move with a long name that wraps onto a second line on a phone"
      leading={
        <span className="flex size-10 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground">
          <PackageIcon aria-hidden="true" className="size-5" />
        </span>
      }
      badges={<Badge variant="outline">In progress</Badge>}
      actions={
        <>
          <Button variant="outline">Print</Button>
          <Button variant="outline">Delete</Button>
        </>
      }
      sections={[{ title: 'Notes', content: <p>Measure twice, cut once.</p> }]}
    />
  )
}

function LeadingInRouter({ mark }: { mark?: boolean }) {
  const [router] = useState(() =>
    createMemoryRouter([{ path: '/', element: mark ? <MarkRecord /> : <AvatarRecord /> }]),
  )
  return <RouterProvider router={router} />
}

export const Leading: StoryObj = { render: () => <LeadingInRouter /> }

export const LeadingMark: StoryObj = { name: 'Leading, a mark', render: () => <LeadingInRouter mark /> }

// --- Many actions -----------------------------------------------------------
// A record with eight header actions at 36px: the title keeps its room and
// the actions wrap under one another, right-aligned, so the title
// keeps its room.

function ManyActionsRecord() {
  const labels = ['Print notes', 'Step back', 'Advance', 'Save as version', 'Compare with…', 'Print', 'Edit', 'Delete']
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      subtitle="Phase 1 · Pack · V2"
      actions={labels.map((label) => (
        <Button key={label} variant="outline">
          {label}
        </Button>
      ))}
      sections={[{ title: 'Details', content: <p>In progress</p> }]}
    />
  )
}

function ManyActionsInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <ManyActionsRecord /> }]))
  return <RouterProvider router={router} />
}

export const ManyActions: StoryObj = { render: () => <ManyActionsInRouter /> }

// --- Printing the notes ---------------------------------------------------
// A visit's page with its prep and questions marked `print`: the header
// gets Print notes, and paper shows those two sections alone under the
// title (e2e/entity-view-print.spec.ts): the table ruled with room to
// write, each numbered question with space under it, no rail, no buttons.
// The Questions list is folded under a foldKey on screen; printed, it's
// whole.

const PREP = `# Going in

- **Bring:** the referral letter and the list of current medicines
- **Ask at the desk:** whether parking is validated

## Before and after

Rate each from 0 to 10.

| Movement | Before | That evening | Next day |
|---|---|---|---|
| Climbing the stairs | | | |
| Lifting the shopping | | | |
| Getting out of the car | | | |
`

const QUESTIONS = `# Questions {toggle="true"}

In priority order.

1. **Limits afterwards:** exercise, lifting, travel?

   **Answer:**

2. **Follow-up:** is a second visit booked?

   **Answer:**

3. **Next step:** what if it doesn't help?

   **Answer:**
`

function PrintRecord() {
  const sections: EntityViewSection[] = [
    {
      title: 'Visit',
      placement: 'rail',
      fields: [
        { label: 'Status', value: <Badge variant="outline">Scheduled</Badge> },
        { label: 'With', value: 'The clinic' },
      ],
    },
    { title: 'Prep', content: <Markdown>{PREP}</Markdown>, print: true },
    {
      title: 'Questions',
      content: <Markdown foldKey="fixtures:print:questions">{QUESTIONS}</Markdown>,
      print: { answerSpace: true },
    },
    { title: 'Files', content: null, emptyLabel: 'No files yet' },
  ]
  return (
    <EntityView
      layout="rail"
      isLoading={false}
      back={{ to: '/', label: 'Visits' }}
      title="Check-up"
      subtitle="Mar 9, 2026 · Visit"
      actions={<Button variant="outline">Edit</Button>}
      sections={sections}
    />
  )
}

function PrintInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <PrintRecord /> }]))
  return <RouterProvider router={router} />
}

export const PrintNotes: StoryObj = { name: 'Print notes', render: () => <PrintInRouter /> }

// --- Record standard ---------------------------------------------------
// The record page standard together: the status and a badge on the title's
// line (a long title pushes them under it: Record standard, long title),
// the record's own command in words and Print notes and Delete as icons
// (`IconAction`, a tooltip and a name each), the strip's labels with their
// concept's icon, rail labels beside values (the default), and
// `emptyFields="fold"`: each card lists its filled fields, then "N empty"
// opens the rest, edited in place. An empty value reads as a dash.
// "Add the phone" in Notes sets Phone from elsewhere, so it joins its
// card. e2e/entity-view-standard.spec.ts measures it.

function useText(initial: string | null) {
  const [value, setValue] = useState<string | null>(initial)
  const edit = inPlace.text({
    value,
    save: (next) => new Promise((resolve) => setTimeout(() => resolve(setValue(next)), 200)),
  })
  return [value, setValue, edit] as const
}

function DeleteAction({ name }: { name: string }) {
  return (
    <Dialog>
      <DialogTrigger render={<IconAction icon={Trash2Icon} label="Delete" tone="destructive" />} />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>You can undo this right after.</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <DialogClose render={<Button variant="destructive" />}>Delete</DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function StandardRecord({ title: initialTitle, editTitle = false }: { title: string; editTitle?: boolean }) {
  const [savedTitle, , titleText] = useText(initialTitle)
  const title = savedTitle ?? initialTitle
  const [, , rep] = useText('Sam Example')
  const [, setPhone, phone] = useText(null)
  const [, , fax] = useText(null)
  const [, , website] = useText(null)
  const [, , terms] = useText('Net 30')
  const sections: EntityViewSection[] = [
    {
      title: 'Notes',
      print: true,
      content: (
        <div className="flex flex-col gap-3">
          <Markdown>Delivers on Tuesdays. Call ahead for anything longer than eight feet.</Markdown>
          <div>
            <Button size="sm" variant="outline" onClick={() => setPhone('555-0100')}>
              <PlusIcon />
              Add the Phone
            </Button>
          </div>
        </div>
      ),
    },
    {
      title: 'Supplier',
      placement: 'rail',
      fields: [
        { label: 'Kind', value: 'Wholesale' },
        { label: 'Account Rep', edit: rep },
        { label: 'Terms', edit: terms },
        { label: 'Tax ID', value: null },
      ],
    },
    {
      title: 'Contact',
      placement: 'rail',
      fields: [
        { label: 'Phone', edit: phone },
        { label: 'Fax', edit: fax },
        { label: 'Website', edit: website },
        { label: 'Address', value: 'Dock 4, 12 Example Way' },
      ],
    },
  ]
  return (
    <EntityView
      layout="rail"
      emptyFields="fold"
      isLoading={false}
      back={{ to: '/', label: 'Suppliers' }}
      title={title}
      titleEdit={editTitle ? { ...titleText, label: 'Name' } : undefined}
      subtitle="Timber and sheet goods for the workshop"
      badges={
        <>
          <Badge variant="outline-success">Active</Badge>
          <Badge variant="outline">Wholesale</Badge>
        </>
      }
      strip={
        <KeyStats
          stats={[
            { label: 'Last order', icon: CalendarIcon, value: 'Oct 28' },
            { label: 'Next delivery', icon: CalendarClockIcon, value: 'Nov 14' },
            { label: 'Orders', icon: HashIcon, value: '23' },
            { label: 'Open', icon: CircleDotIcon, value: null },
          ]}
        />
      }
      actions={
        <>
          <Button variant="outline">
            <PlusIcon />
            New Order
          </Button>
          <DeleteAction name={title} />
        </>
      }
      sections={sections}
    />
  )
}

function StandardInRouter({ title, editTitle }: { title: string; editTitle?: boolean }) {
  const [router] = useState(() =>
    createMemoryRouter([{ path: '/', element: <StandardRecord title={title} editTitle={editTitle} /> }]),
  )
  return <RouterProvider router={router} />
}

export const RecordStandard: StoryObj = {
  name: 'Record standard',
  render: () => <StandardInRouter title="Northwind Lumber" />,
}

export const RecordStandardLongTitle: StoryObj = {
  name: 'Record standard, long title',
  render: () => (
    <StandardInRouter title="Northwind Lumber and Sheet Goods, the warehouse on the far side of the river" />
  ),
}

// The title edited in place (`titleEdit`): a short name stays on one
// line beside its badges, never broken mid-word ("Dr. / Example"), and a long one wraps within its column. e2e/entity-view-standard
// .spec.ts measures both at 1280px and 375px.
export const RecordStandardEditableTitle: StoryObj = {
  name: 'Record standard, title edited in place',
  render: () => <StandardInRouter title="Dr. Example" editTitle />,
}

export const RecordStandardEditableLongTitle: StoryObj = {
  name: 'Record standard, long title edited in place',
  render: () => (
    <StandardInRouter
      title="Northwind Lumber and Sheet Goods, the warehouse on the far side of the river"
      editTitle
    />
  ),
}

// A record's trail outside AppShell: back.trail, then the record's
// own title, drawn above the title in the back link's place. In the shell
// it goes up in the bar instead (app/AppShell StandardTrail).
function TrailInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '/',
        element: (
          <EntityView
            isLoading={false}
            title="Northwind Lumber"
            subtitle="Timber and sheet goods for the workshop"
            back={{
              to: '/suppliers',
              label: 'Suppliers',
              trail: [
                { label: 'Workshop', href: '/workshop' },
                { label: 'Suppliers', href: '/suppliers' },
              ],
            }}
            sections={[{ title: 'Contact', fields: [{ label: 'Phone', value: '555-0100' }] }]}
          />
        ),
      },
    ]),
  )
  return <RouterProvider router={router} />
}

export const RecordTrail: StoryObj = { name: 'Record trail', render: () => <TrailInRouter /> }

// --- Page width wide ------------------------------------------------
// data-width="wide" on an ancestor (an app sets it on <html>, from its own
// Page Width setting) lifts the record's reading cap: the column fills the
// page and the facts rail stays 300px. Inside a dialog the cap stays, so a
// record over its list keeps the dialog's size. e2e/entity-view-width.spec.ts.
export const PageWide: StoryObj = {
  name: 'Page width wide',
  render: () => (
    <div data-width="wide">
      <FactsRailInRouter only={false} />
    </div>
  ),
}

export const PageWideColumn: StoryObj = {
  name: 'Page width wide, column',
  render: () => (
    <div data-width="wide">
      <TabsInRouter layout="column" />
    </div>
  ),
}

export const PageWideInDialog: StoryObj = {
  name: 'Page width wide, in a dialog',
  render: () => (
    <div data-width="wide">
      <div role="dialog" aria-label="Record over its list">
        <FactsRailInRouter only={false} />
      </div>
    </div>
  ),
}

// A status fact drawn as its icon (`iconOnly`), for a status whose word
// adds nothing: the word is its tooltip and what a screen reader reads.
// Beside it, the same kind with its word. e2e/facts-rail-status.spec.ts.
function StatusIconRecord() {
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Comics' }}
      title="The Long Winter, issue 3"
      factsRail
      sections={[
        { title: 'Notes', tab: 'Notes', content: <Markdown>{'Bought at the fair, first printing.'}</Markdown> },
        {
          title: 'Facts',
          placement: 'rail',
          facts: [
            { label: 'Owned', kind: 'status', status: 'done', word: 'Owned', iconOnly: true, recordStatus: true },
            { label: 'Read', kind: 'status', status: 'paused', word: 'Halfway' },
            { label: 'Series', kind: 'text', text: 'The Long Winter' },
          ],
        },
      ]}
    />
  )
}

function StatusIconInRouter() {
  const [router] = useState(() => createMemoryRouter([{ path: '*', element: <StatusIconRecord /> }]))
  return <RouterProvider router={router} />
}

export const FactsRailStatusIcon: StoryObj = { name: 'Facts rail, status as its icon', render: () => <StatusIconInRouter /> }
