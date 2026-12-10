import type { Meta, StoryObj } from '@/fixtures/types'
import { TagIcon } from 'lucide-react'
import { useRef, useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Toaster } from '@/components/ui/sonner'
import type { AppError } from '@/api/contracts'
import { editInPlace } from './edit-in-place'
import { EntityView, type EntityViewSection } from './entity-view'
import { FormDialog } from './form-dialog'
import { usePickerCreate } from '@/hooks/use-picker-create'
import { MultiPick, type MultiPickOption } from './multi-pick'

// MultiPick, a small set's picker (cell-patterns.md "A small set"), in
// both places it goes. InPlace is a record's Labels edited in place: every
// label shown on opening, each click saved on its own after 500ms, and
// "Archived" refused the way a 422 on the field is. Saves counts the
// requests a server would get. Create "<typed>" there opens the app's
// small New Label form with the name (onCreate, through usePickerCreate),
// and the label it adds is picked and saved. OnAForm is the same control
// changing a form's value; its Create saves the label at once (400ms),
// refusing "Restricted" the way a 422 would. ChipsAlone is a week's days
// with no filter box; States is loading, empty, read-only and a limit of
// 4. e2e/multi-pick.spec.ts drives them all, axe in both themes included.

type Label = { id: number; name: string; colour: string }

// Whole class names, as an app's own slot -> class map has them.
const LABELS: Label[] = [
  { id: 1, name: 'Finance', colour: 'text-category-1' },
  { id: 2, name: 'Design', colour: 'text-category-2' },
  { id: 3, name: 'Support', colour: 'text-category-3' },
  { id: 4, name: 'Facilities', colour: 'text-category-4' },
  { id: 5, name: 'Legal', colour: 'text-category-5' },
  { id: 6, name: 'Hiring', colour: 'text-category-6' },
  { id: 7, name: 'Security', colour: 'text-category-7' },
  { id: 8, name: 'Archived', colour: 'text-category-8' },
  { id: 9, name: 'Travel', colour: 'text-category-9' },
  { id: 10, name: 'Training', colour: 'text-category-10' },
]

const optionOf = (label: Label): MultiPickOption<number> => ({
  id: label.id,
  label: label.name,
  icon: <TagIcon className={`size-3.5 ${label.colour}`} />,
})

// The app's label list: the ten above, and any added since.
function useLabels() {
  const [labels, setLabels] = useState(LABELS)
  const nextId = useRef(101)
  const add = (name: string) => {
    const label: Label = { id: nextId.current++, name, colour: 'text-category-1' }
    setLabels((current) => [...current, label])
    return label
  }
  const nameOf = (id: number) => labels.find((label) => label.id === id)?.name ?? String(id)
  return { labels, options: labels.map(optionOf), add, nameOf }
}

function LabelBadges({ labels, ids }: { labels: readonly Label[]; ids: readonly number[] }) {
  if (ids.length === 0) return <span className="text-muted-foreground">No labels</span>
  return (
    <span className="flex flex-wrap gap-1" data-testid="saved-labels">
      {labels
        .filter((label) => ids.includes(label.id))
        .map((label) => (
          <Badge key={label.id} variant="outline">
            <TagIcon aria-hidden="true" className={label.colour} />
            {label.name}
          </Badge>
        ))}
    </span>
  )
}

const meta: Meta = {
  title: 'app/MultiPick',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

// The app's small New Label form, opened with the typed name: `done`
// with the new label once it's added, or null on Cancel.
function NewLabelDialog({ name: typed, add, done }: { name: string; add: (name: string) => Label; done: (option: MultiPickOption<number> | null) => void }) {
  const [name, setName] = useState(typed)
  return (
    <FormDialog
      title="New Label"
      open
      onOpenChange={(open) => {
        if (!open) done(null)
      }}
      onSubmit={(event) => {
        event.preventDefault()
        if (name.trim()) done(optionOf(add(name.trim())))
      }}
      isSubmitting={false}
      submitLabel="Add Label"
    >
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="new-label-name" required>
            Name
          </FieldLabel>
          <Input id="new-label-name" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
      </FieldGroup>
    </FormDialog>
  )
}

function InPlaceRecord() {
  const { labels: all, options, add, nameOf } = useLabels()
  const newLabel = usePickerCreate<MultiPickOption<number>>((name, done) => <NewLabelDialog name={name} add={add} done={done} />)
  const [labels, setLabels] = useState<number[]>([1, 3])
  const [saves, setSaves] = useState(0)
  // One pick, applied to the latest saved labels when it lands: the
  // record's latest value, as useRecordUpdate builds a change from it.
  const savePick = (id: number, picked: boolean) =>
    new Promise<void>((resolve, reject) =>
      setTimeout(() => {
        setSaves((count) => count + 1)
        if (id === 8) {
          const error: AppError = {
            kind: 'validation',
            message: 'The request was refused.',
            fieldErrors: { labels: ['Archived is set by the archive job, not by hand.'] },
          }
          reject(error)
          return
        }
        setLabels((current) => (picked ? [...current, id].sort((a, b) => a - b) : current.filter((other) => other !== id)))
        resolve()
      }, 500),
    )
  const edit = editInPlace<number[]>({
    kind: 'multi',
    value: labels,
    // Never called: nothing is drafted, each pick saves itself.
    save: (next) => Promise.resolve(setLabels(next)),
    control: (props) => (
      <MultiPick
        id={props.id}
        options={options}
        value={labels}
        onPick={savePick}
        onCreate={newLabel.onCreate}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
  const sections: EntityViewSection[] = [
    {
      title: 'Details',
      fields: [
        { label: 'Labels', value: <LabelBadges labels={all} ids={labels} />, edit },
        { label: 'Saves', value: <span data-testid="saves">{saves}</span> },
        { label: 'Saved', value: <span data-testid="saved">{labels.map(nameOf).join(', ') || 'none'}</span> },
      ],
    },
  ]
  return (
    <>
      <EntityView isLoading={false} back={{ to: '/projects', label: 'Projects' }} title="Office move" sections={sections} />
      {newLabel.dialog}
      <Toaster />
    </>
  )
}

function InPlaceInRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <InPlaceRecord /> },
      { path: '/projects', element: <p>Projects</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

export const InPlace: StoryObj = { render: () => <InPlaceInRouter /> }

function Form() {
  const { options, add, nameOf } = useLabels()
  const [labels, setLabels] = useState<number[]>([2])
  // Saved at once, no form: the server's answer is the option, or its refusal.
  const createNow = (name: string) =>
    new Promise<MultiPickOption<number>>((resolve, reject) =>
      setTimeout(() => {
        if (name.toLowerCase() === 'restricted') {
          const error: AppError = {
            kind: 'validation',
            message: 'The request was refused.',
            fieldErrors: { name: ['That name is kept for the system.'] },
          }
          reject(error)
          return
        }
        resolve(optionOf(add(name)))
      }, 400),
    )
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <MultiPick options={options} value={labels} onValueChange={setLabels} onCreate={createNow} aria-label="Labels" />
      <p className="type-caption text-muted-foreground" data-testid="form-value">
        Value: {labels.map(nameOf).join(', ') || 'none'}
      </p>
    </div>
  )
}

export const OnAForm: StoryObj = { render: () => <Form /> }

// A few fixed options: the chips alone (`filter={false}`), on a form.
// The days of a routine, kept in the week's order whatever order they're
// picked in.
const DAYS: MultiPickOption<string>[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => ({ id: day, label: day }))

function Days() {
  const [days, setDays] = useState<string[]>(['Mon', 'Fri'])
  return (
    <div className="flex max-w-xl flex-col gap-3">
      <MultiPick options={DAYS} value={days} onValueChange={setDays} filter={false} aria-label="Days" />
      <p className="type-caption text-muted-foreground" data-testid="form-value">
        Value: {days.join(', ') || 'none'}
      </p>
    </div>
  )
}

export const ChipsAlone: StoryObj = { render: () => <Days /> }

// Each state, one picker apiece: the options' query loading, no options
// (the app's `emptyText`), read-only, and a `limit` below the options'
// count (the picked ones past it still show, then "Show All 10").
function StatesDemo() {
  const { options } = useLabels()
  const [capped, setCapped] = useState<number[]>([9])
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <section data-testid="loading" className="flex flex-col gap-2">
        <h2 className="type-label">Loading</h2>
        <MultiPick options={[]} value={[]} onValueChange={() => {}} loading aria-label="Loading labels" />
      </section>
      <section data-testid="empty" className="flex flex-col gap-2">
        <h2 className="type-label">Empty</h2>
        <MultiPick options={[]} value={[]} onValueChange={() => {}} emptyText="No labels yet." aria-label="Empty labels" />
      </section>
      <section data-testid="read-only" className="flex flex-col gap-2">
        <h2 className="type-label">Read-only</h2>
        <MultiPick options={options} value={[1, 3]} readOnly aria-label="Read-only labels" />
      </section>
      <section data-testid="capped" className="flex flex-col gap-2">
        <h2 className="type-label">Limit 4</h2>
        <MultiPick options={options} value={capped} onValueChange={setCapped} limit={4} aria-label="Capped labels" />
      </section>
    </div>
  )
}

export const States: StoryObj = { render: () => <StatesDemo /> }
