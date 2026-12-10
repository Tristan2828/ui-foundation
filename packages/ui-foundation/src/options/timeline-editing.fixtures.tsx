import type { Meta, StoryObj } from '@/fixtures/types'
import { PencilIcon, PlusIcon } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardAction, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ChoiceButtons } from '@/components/app/choice-buttons'
import { DateField } from '@/components/app/date-field'
import { FormDialog } from '@/components/app/form-dialog'
import { ListEditor } from '@/components/app/list-editor'
import { Timeline, type TimelineItem } from '@/components/app/timeline'
import { OptionFrame } from './option-frame'

// Options page: where adding to and editing a record's dated log belongs,
// and how it looks. Each option shows a visit history with an entry being
// edited and a new entry being added, drawn with today's parts: the open
// form is passed in as the entry's body, as homebase's histories do now.
// Option 3 is ListEditor's rows (open a row by clicking its line); option
// 4 opens the form in a dialog.
const meta: Meta = {
  title: 'Options/616 timeline editing',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

type Kind = 'Visit' | 'Call' | 'Note'
type Entry = { id: string; date: string; day: string; kind: Kind; text: string }

const ENTRIES: Entry[] = [
  { id: 'a', date: 'Nov 2', day: '2026-11-02', kind: 'Visit', text: 'Two more weeks of morning notes before changing anything. Bring them to the next visit.' },
  { id: 'b', date: 'Oct 11', day: '2026-10-11', kind: 'Note', text: 'Referral sent; no appointment yet.' },
  { id: 'c', date: 'Oct 3', day: '2026-10-03', kind: 'Call', text: 'Office confirmed the plan.' },
  { id: 'd', date: 'Sep 20', day: '2026-09-20', kind: 'Note', text: 'Started tracking mornings on a scale of one to ten.' },
]

const KINDS = [
  { value: 'Visit', label: 'Visit' },
  { value: 'Call', label: 'Call' },
  { value: 'Note', label: 'Note' },
] as const

const TODAY = { date: 'Dec 10', day: '2026-12-10' }

// The entry's form: its day, what sort it is, the words, Save and Cancel.
function EntryFields({ entry, noun }: { entry?: Entry; noun: string }) {
  const id = useId()
  const [day, setDay] = useState(entry?.day ?? TODAY.day)
  const [kind, setKind] = useState<Kind | null>(entry?.kind ?? 'Visit')
  const [text, setText] = useState(entry?.text ?? '')
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor={`${id}-day`}>Date</Label>
          <DateField id={`${id}-day`} value={day} onChange={setDay} className="w-40" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label id={`${id}-kind`}>Kind</Label>
          <ChoiceButtons aria-labelledby={`${id}-kind`} options={KINDS} value={kind} onValueChange={setKind} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`${id}-text`}>{noun}</Label>
        <Textarea id={`${id}-text`} value={text} onChange={(event) => setText(event.target.value)} rows={2} placeholder="What happened" />
      </div>
    </div>
  )
}

function EntryForm({ entry }: { entry?: Entry }) {
  return (
    <div className="flex flex-col gap-3 rounded-md border border-border bg-card p-3">
      <EntryFields entry={entry} noun="Note" />
      <div className="flex gap-2">
        <Button size="sm">Save</Button>
        <Button size="sm" variant="outline">
          Cancel
        </Button>
      </div>
    </div>
  )
}

const editButton = (entry: Entry) => (
  <Button variant="ghost" size="icon-sm" aria-label={`Edit the ${entry.date} entry`}>
    <PencilIcon aria-hidden="true" />
  </Button>
)

// The history as Timeline items: one entry open to its form, or a new
// entry's form at the top with today's date.
function items({ editing, adding }: { editing?: string; adding?: boolean }): TimelineItem[] {
  const shown: TimelineItem[] = ENTRIES.map((entry) =>
    entry.id === editing
      ? { id: entry.id, date: entry.date, dateTime: entry.day, body: <EntryForm entry={entry} /> }
      : { id: entry.id, date: entry.date, dateTime: entry.day, kind: entry.kind, body: entry.text, edit: editButton(entry) },
  )
  return adding ? [{ id: 'new', date: TODAY.date, dateTime: TODAY.day, body: <EntryForm /> }, ...shown] : shown
}

function Pair({ children }: { children: [ReactNode, ReactNode] }) {
  return <div className="grid grid-cols-2 items-start gap-6">{children}</div>
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="type-caption text-muted-foreground">{children}</p>
}

// Option 1: Timeline itself holds the open entry and the Add button.
function OnTimeline({ editing, adding, label }: { editing?: string; adding?: boolean; label: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Visit history</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {!adding && (
          <Button variant="outline" size="sm" className="self-start">
            <PlusIcon aria-hidden="true" />
            Add a Visit
          </Button>
        )}
        <Timeline label={label} items={items({ editing, adding })} />
      </CardContent>
    </Card>
  )
}

// Option 2: a composite of its own owns the card, Add in its header.
function DatedLog({ editing, adding, label }: { editing?: string; adding?: boolean; label: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Visit history</CardTitle>
        <CardAction>
          <Button variant="outline" size="sm" disabled={adding}>
            <PlusIcon aria-hidden="true" />
            Add
          </Button>
        </CardAction>
      </CardHeader>
      <CardContent>
        <Timeline label={label} items={items({ editing, adding })} />
      </CardContent>
    </Card>
  )
}

// Option 3: ListEditor's rows, each a line that opens to the entry's fields.
function AsListRows({ label }: { label: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Visit history</CardTitle>
      </CardHeader>
      <CardContent>
        <ListEditor
          aria-label={label}
          items={ENTRIES}
          itemNoun="visit"
          summary={(index) => (
            <span className="flex min-w-0 gap-3">
              <span className="w-14 shrink-0 tabular-nums text-muted-foreground">{ENTRIES[index].date}</span>
              <span className="truncate">{ENTRIES[index].text}</span>
            </span>
          )}
          renderItem={(index) => <EntryFields entry={ENTRIES[index]} noun="Note" />}
          onAdd={() => {}}
          onRemove={() => {}}
          onMove={() => {}}
        />
      </CardContent>
    </Card>
  )
}

export const Option1: StoryObj = {
  name: 'Option 1: on Timeline',
  render: () => (
    <OptionFrame
      number={1}
      name="Timeline edits in place"
      recommended
      what="Timeline gains an editor per item and an add prop, and holds which entry is open. Edit turns the entry into its form where it stands, the date column kept; Add opens the new entry's form at the top, where it lands, with today's date. Focus goes into the form and back to Edit or Add after."
      code={"<Timeline label=\"Visits\" items={items}\n  editor={(item, done) => <VisitForm visit={item} onDone={done} />}\n  add={{ label: 'Add a Visit', editor: (done) => <VisitForm onDone={done} /> }} />"}
    >
      <Pair>
        <div className="flex flex-col gap-2">
          <Caption>Editing the Oct 11 entry</Caption>
          <OnTimeline editing="b" label="Visits being edited" />
        </div>
        <div className="flex flex-col gap-2">
          <Caption>Adding an entry</Caption>
          <OnTimeline adding label="Visits being added to" />
        </div>
      </Pair>
    </OptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: a composite of its own',
  render: () => (
    <OptionFrame
      number={2}
      name="A dated log of its own, on Timeline"
      what="Timeline stays a display. A new composite owns the card, its states, the Add in its header and the open entry, drawing Timeline inside. The same look in place; one more export to learn, and Timeline's own users (ChangeHistory) are untouched."
      code={"<DatedLog title=\"Visit history\" items={items}\n  editor={(item, done) => <VisitForm visit={item} onDone={done} />}\n  add={{ label: 'Add', editor: (done) => <VisitForm onDone={done} /> }} />"}
    >
      <Pair>
        <div className="flex flex-col gap-2">
          <Caption>Editing the Oct 11 entry</Caption>
          <DatedLog editing="b" label="Visits being edited" />
        </div>
        <div className="flex flex-col gap-2">
          <Caption>Adding an entry</Caption>
          <DatedLog adding label="Visits being added to" />
        </div>
      </Pair>
    </OptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: ListEditor rows',
  render: () => (
    <OptionFrame
      number={3}
      name="ListEditor's rows, with a date"
      what="The log is a list edited in place: each entry a one-line row that opens to its fields, with move, remove and Add below, as ListEditor does in forms. No new composite, but the dots and the date column go, the order buttons make no sense for dated entries, and Add sits at the bottom of a newest-first list."
      code={'<EditableList edit={visitsEdit} itemNoun="visit" summary={visitLine} />'}
    >
      <AsListRows label="Visits" />
    </OptionFrame>
  ),
}

function InADialog() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <OnTimeline label="Visits" />
      <FormDialog
        title="Edit the Oct 11 entry"
        open={open}
        onOpenChange={setOpen}
        onSubmit={(event) => {
          event.preventDefault()
          setOpen(false)
        }}
        submitLabel="Save"
      >
        <EntryFields entry={ENTRIES[1]} noun="Note" />
      </FormDialog>
    </>
  )
}

export const Option4: StoryObj = {
  name: 'Option 4: in a dialog',
  render: () => (
    <OptionFrame
      number={4}
      name="Timeline stays a display; the form opens in a dialog"
      what="Nothing new on Timeline: each entry's Edit and the Add button open the app's FormDialog, which already owns focus, the submit, a refusal and a conflict. The entry leaves its place in the history while it's edited."
      code={'<Timeline items={items} />  +  <FormDialog title="Edit the Oct 11 entry" …>'}
    >
      <InADialog />
    </OptionFrame>
  ),
}
