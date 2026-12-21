import type { Meta, StoryObj } from '@/fixtures/types'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Button } from '@/components/ui/button'
import { Toaster } from '@/components/ui/sonner'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { ActionError } from './action-error'
import { EmojiField } from './emoji-field'
import { EntityView } from './entity-view'
import { OptionSelect } from './option-select'
import { SaveOnPick, type SaveOnPickControl } from './save-on-pick'
import { SettingsCard, SettingsRow } from './settings-page'

// Controls that save at a pick, and what a refused one says under itself.
// Every save is refused until "Let Saves Through" is on, and what was sent is
// listed under the controls. e2e/save-on-pick.spec.ts drives them.
// - InTable: a switch, a select, an emoji and a toggle group in a table's rows.
// - InSettings: the same four in settings rows.
// - Check: a pick refused before anything is sent.
// - Leaves: the control goes as it is picked, so the refusal is a toast.
// - SwitchFact: EntityView's own switch, refused.
// - Lines: the line at rest: with Try Again, trying, without it, and long.
// The names are made up.

const REASON = 'The server refused it. Another change to this list is still being saved.'
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

type Server = { send: (value: unknown) => Promise<void> }
const ServerContext = createContext<Server>({ send: () => Promise.resolve() })

function FakeServer({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const [sent, setSent] = useState<string[]>([])
  const send = async (value: unknown) => {
    setSent((was) => [...was, JSON.stringify(value)])
    await wait(250)
    if (!open) throw new Error(REASON)
  }
  return (
    <ServerContext value={{ send }}>
      <div className="flex flex-col items-start gap-4">
        <Button size="sm" variant="outline" aria-pressed={open} onClick={() => setOpen((was) => !was)}>
          Let Saves Through
        </Button>
        {children}
        <p className="text-sm text-muted-foreground">
          Sent: <span data-testid="sent">{sent.join(' ') || 'nothing'}</span>
        </p>
      </div>
    </ServerContext>
  )
}

function Saved<T>({ first, failed, children }: { first: T; failed: string; children: (value: T, control: SaveOnPickControl<T>) => ReactNode }) {
  const { send } = useContext(ServerContext)
  const [value, setValue] = useState(first)
  const save = async (next: T) => {
    await send(next)
    setValue(next)
  }
  return (
    <SaveOnPick save={save} failed={failed}>
      {(control) => children(value, control)}
    </SaveOnPick>
  )
}

// What names a control: a label of its own in a table, the row's in settings.
type Named = { 'aria-label'?: string; 'aria-labelledby'?: string; 'aria-describedby'?: string }
const described = (aria: Named, describedBy: string | undefined) => [aria['aria-describedby'], describedBy].filter(Boolean).join(' ') || undefined

const SHELVES = [
  { value: 'front', label: 'Front' },
  { value: 'back', label: 'Back' },
  { value: 'attic', label: 'Attic' },
]
const DAYS = ['Sat', 'Sun']

function ShownSwitch(aria: Named) {
  return (
    <Saved first={false} failed="Couldn't change Shown">
      {(on, { pick, invalid, describedBy }) => (
        <Switch {...aria} checked={on} onCheckedChange={pick} aria-invalid={invalid || undefined} aria-describedby={described(aria, describedBy)} />
      )}
    </Saved>
  )
}

function ShelfSelect({ className, ...aria }: Named & { className?: string }) {
  return (
    <Saved<string | null> first="front" failed="Couldn't change the shelf">
      {(shelf, { pick, invalid, describedBy }) => (
        <OptionSelect
          {...aria}
          required
          options={SHELVES}
          value={shelf}
          onValueChange={pick}
          invalid={invalid}
          aria-describedby={described(aria, describedBy)}
          className={className}
        />
      )}
    </Saved>
  )
}

function MarkPick(aria: Named) {
  return (
    <Saved first="📚" failed="Couldn't change the emoji">
      {(emoji, { pick, invalid, describedBy }) => (
        <EmojiField {...aria} value={emoji} onChange={pick} invalid={invalid} aria-describedby={described(aria, describedBy)} />
      )}
    </Saved>
  )
}

function DayPick(aria: Named) {
  return (
    <Saved<string[]> first={['Sat']} failed="Couldn't change the days">
      {(days, { pick, invalid, describedBy }) => (
        <ToggleGroup {...aria} variant="outline" size="sm" multiple value={days} onValueChange={(next) => pick(next as string[])} aria-describedby={described(aria, describedBy)}>
          {DAYS.map((day) => (
            <ToggleGroupItem key={day} value={day} aria-invalid={invalid || undefined}>
              {day}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </Saved>
  )
}

function InTableDemo() {
  return (
    <FakeServer>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Name</TableHead>
            <TableHead>Shown</TableHead>
            <TableHead>Shelf</TableHead>
            <TableHead>Emoji</TableHead>
            <TableHead>Days</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {['Sea Stories', 'Field Guides'].map((name) => (
            <TableRow key={name}>
              <TableCell>{name}</TableCell>
              <TableCell>
                <ShownSwitch aria-label={`Shown: ${name}`} />
              </TableCell>
              <TableCell>
                <ShelfSelect aria-label={`Shelf: ${name}`} />
              </TableCell>
              <TableCell>
                <MarkPick aria-label={`Emoji: ${name}`} />
              </TableCell>
              <TableCell>
                <DayPick aria-label={`Days: ${name}`} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </FakeServer>
  )
}

function InSettingsDemo() {
  return (
    <FakeServer>
      <SettingsCard className="w-full">
        <SettingsRow label="Shown" help="Whether the list is on the first page." control={(aria) => <ShownSwitch {...aria} />} />
        <SettingsRow label="Shelf" help="Where new books go." control={(aria) => <ShelfSelect {...aria} className="w-40" />} />
        <SettingsRow label="Emoji" control={(aria) => <MarkPick {...aria} />} />
        <SettingsRow label="Days" layout="below" control={(aria) => <DayPick {...aria} />} />
      </SettingsCard>
    </FakeServer>
  )
}

function CheckedDays() {
  const { send } = useContext(ServerContext)
  const [days, setDays] = useState(['Sat'])
  return (
    <SaveOnPick
      save={async (next: string[]) => {
        await send(next)
        setDays(next)
      }}
      check={(next) => (next.length === 0 ? 'Keep at least one day' : null)}
    >
      {({ pick, describedBy }) => (
        <ToggleGroup variant="outline" multiple value={days} onValueChange={(next) => pick(next as string[])} aria-label="Days" aria-describedby={describedBy}>
          {DAYS.map((day) => (
            <ToggleGroupItem key={day} value={day}>
              {day}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
    </SaveOnPick>
  )
}

function LeavesDemo() {
  const [here, setHere] = useState(true)
  if (!here) return <p className="text-sm">The row has gone.</p>
  return (
    <SaveOnPick
      save={async () => {
        setHere(false)
        await wait(100)
        throw new Error(REASON)
      }}
      failed="Couldn't change Shown"
    >
      {({ pick }) => <Switch checked={false} onCheckedChange={pick} aria-label="Shown" />}
    </SaveOnPick>
  )
}

function SwitchFactRecord() {
  const { send } = useContext(ServerContext)
  const [shared, setShared] = useState(false)
  const [printed, setPrinted] = useState(false)
  return (
    <EntityView
      isLoading={false}
      back={{ to: '/', label: 'Lists' }}
      title="Sea Stories"
      factsRail
      sections={[
        { title: 'About', tab: 'About', content: <p>Books about the sea.</p> },
        {
          title: 'Facts',
          placement: 'rail',
          facts: [
            {
              label: 'Shared',
              kind: 'switch',
              checked: shared,
              on: 'With the team',
              off: 'Only me',
              onCheckedChange: async (next) => {
                await send(next)
                setShared(next)
              },
            },
            { label: 'Printed', kind: 'switch', checked: printed, onCheckedChange: setPrinted },
            { label: 'Books', kind: 'text', text: 12 },
          ],
        },
      ]}
    />
  )
}

function SwitchFactDemo() {
  const [router] = useState(() =>
    createMemoryRouter([
      {
        path: '*',
        element: (
          <FakeServer>
            <div className="w-full">
              <SwitchFactRecord />
            </div>
          </FakeServer>
        ),
      },
    ]),
  )
  return <RouterProvider router={router} />
}

function LinesDemo() {
  const line = (error: string, more: { pending?: boolean; retry?: () => void } = {}) => (
    <ActionError look="line" action={{ error, pending: false, ...more }} />
  )
  const retry = () => {}
  return (
    <div className="flex flex-col gap-6">
      {line('The server didn’t answer.', { retry })}
      {line('The server didn’t answer.', { retry, pending: true })}
      {line('Keep at least one day')}
      <div className="w-48">{line(REASON, { retry })}</div>
      <ActionError look="line" title="Couldn’t move Sea Stories" action={{ error: 'The server didn’t answer.', pending: false, retry }} />
    </div>
  )
}

const meta: Meta = {
  title: 'app/SaveOnPick',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <>
        <Story />
        <Toaster />
      </>
    ),
  ],
}

export default meta

export const InTable: StoryObj = { render: () => <InTableDemo /> }
export const InSettings: StoryObj = { render: () => <InSettingsDemo /> }
export const Check: StoryObj = {
  render: () => (
    <FakeServer>
      <CheckedDays />
    </FakeServer>
  ),
}
export const Leaves: StoryObj = { render: () => <LeavesDemo /> }
export const SwitchFact: StoryObj = { render: () => <SwitchFactDemo /> }
export const Lines: StoryObj = { render: () => <LinesDemo /> }
