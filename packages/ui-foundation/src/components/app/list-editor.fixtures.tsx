import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Field, FieldError, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { EntityForm } from './entity-form'
import { useListRows } from '@/hooks/use-list-rows'
import { DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ListEditor, ListEditorBadges, ListEditorMarks, type ListEditorMark } from './list-editor'

// ListEditor on the package's form layer (EntityForm, react-hook-form's
// useFieldArray, zod), each form showing the value it would save.
// - Default: every item shows its fields, a sub-records section as the
//   entity playbook builds it (no `summary`, no `onDuplicate`).
// - RowsThatOpen: a long list of rich, repetitive items. Each shows
//   as one line that opens to its fields, one at a time; Duplicate copies
//   an item in right after it. An item the save refuses opens to show why.
// - Controlled: a list held as plain state, not a field array, through
//   useListRows, its rows named by `itemNoun="link"`.
// - Draft: a list saved as one draft. A removed row stays, struck
//   through with Undo, until Save Changes; rows carry the draft's marks
//   (placed after the name by ListEditorMarks), a two-group row menu, one
//   ⋯ at every width (`menu="always"`), column names (`header`) and a
//   question under one row (`below`), and a badge of the app's own
//   (ListEditorBadges) that a removed row's strike doesn't cross.
// - DraftButtons: the same draft with the row buttons beside each row
//   from md up, the row menu in a ⋯ after them, and the marks at the
//   row's end.
// e2e/list-editor.spec.ts drives them all.

const checklistSchema = z.object({
  items: z.array(z.object({ text: z.string().min(1, 'Say what to pack.') })).max(20),
})
type Checklist = z.infer<typeof checklistSchema>

function ChecklistForm() {
  const form = useForm<Checklist>({
    resolver: zodResolver(checklistSchema),
    defaultValues: { items: [{ text: 'Spare cables' }, { text: 'Rain jacket' }] },
  })
  const items = useFieldArray({ control: form.control, name: 'items' })
  const [saved, setSaved] = useState<Checklist | null>(null)
  return (
    <div className="flex flex-col gap-3 p-6">
      <EntityForm
        title="Pack for the trip"
        onSubmit={form.handleSubmit(setSaved)}
        isSubmitting={false}
        submitLabel="Save"
        onCancel={() => form.reset()}
      >
        <FieldSet>
          <FieldLegend variant="label">Checklist</FieldLegend>
          <ListEditor
            aria-label="Checklist"
            items={items.fields}
            itemName={(index) => `item ${index + 1}`}
            addLabel="Add Item"
            emptyText="No items yet."
            max={20}
            onAdd={() => items.append({ text: '' })}
            onRemove={items.remove}
            onMove={items.move}
            renderItem={(index) => {
              const error = form.formState.errors.items?.[index]?.text
              return (
                <Field data-invalid={!!error || undefined} className="min-w-0 flex-1">
                  <Input
                    aria-label={`Item ${index + 1} text`}
                    aria-invalid={!!error || undefined}
                    {...form.register(`items.${index}.text`)}
                  />
                  <FieldError errors={[error]} />
                </Field>
              )
            }}
          />
        </FieldSet>
      </EntityForm>
      <p className="type-caption text-muted-foreground">
        Saved: <output data-testid="checklist-saved">{saved ? JSON.stringify(saved) : 'nothing yet'}</output>
      </p>
    </div>
  )
}

const MAX_EXERCISES = 10

const count = (message: string) => z.number({ message: 'Enter a number.' }).int('Enter a whole number.').min(1, message)
const exercise = z.object({
  name: z.string().min(1, 'Name the exercise.'),
  sets: count('At least 1 set.'),
  reps: count('At least 1 rep.'),
  weight: z.number({ message: 'Enter a number.' }).min(0, 'No less than 0 kg.'),
  rest: z.number({ message: 'Enter a number.' }).int('Enter a whole number.').min(0, 'No less than 0 s.'),
})
const workoutSchema = z.object({ exercises: z.array(exercise).max(MAX_EXERCISES) })
type Workout = z.infer<typeof workoutSchema>
type Exercise = Workout['exercises'][number]

const blankExercise: Exercise = { name: '', sets: 3, reps: 10, weight: 0, rest: 60 }

// Made-up data: a leg day whose lifts repeat with one number changed.
const legDay: Exercise[] = [
  { name: 'Back squat', sets: 1, reps: 10, weight: 40, rest: 60 },
  { name: 'Back squat', sets: 3, reps: 8, weight: 60, rest: 120 },
  { name: 'Back squat', sets: 2, reps: 6, weight: 70, rest: 150 },
  { name: 'Romanian deadlift', sets: 3, reps: 10, weight: 50, rest: 90 },
  { name: 'Leg press', sets: 4, reps: 12, weight: 100, rest: 90 },
  { name: 'Walking lunge', sets: 3, reps: 12, weight: 16, rest: 60 },
  { name: 'Leg curl', sets: 3, reps: 12, weight: 30, rest: 60 },
  { name: 'Calf raise', sets: 4, reps: 15, weight: 40, rest: 45 },
]

// The line an exercise shows while it's closed: what it is and how much.
function exerciseSummary({ name, sets, reps, weight }: Exercise) {
  const load = Number.isFinite(weight) && weight > 0 ? ` at ${weight} kg` : ''
  return `${name || 'New exercise'} · ${sets} × ${reps}${load}`
}

const numberFields = [
  { key: 'sets', label: 'Sets' },
  { key: 'reps', label: 'Reps' },
  { key: 'weight', label: 'Weight (kg)' },
  { key: 'rest', label: 'Rest (s)' },
] as const

function WorkoutForm() {
  const form = useForm<Workout>({ resolver: zodResolver(workoutSchema), defaultValues: { exercises: legDay } })
  const exercises = useFieldArray({ control: form.control, name: 'exercises' })
  // The summaries follow what's typed, as the fields do.
  const values = useWatch({ control: form.control, name: 'exercises' })
  const [saved, setSaved] = useState<Workout | null>(null)
  const errors = form.formState.errors.exercises
  return (
    <div className="flex flex-col gap-3 p-6">
      <EntityForm
        title="Leg day"
        onSubmit={form.handleSubmit(setSaved)}
        isSubmitting={false}
        submitLabel="Save"
        onCancel={() => form.reset()}
      >
        <FieldSet>
          <FieldLegend variant="label">Exercises</FieldLegend>
          <ListEditor
            aria-label="Exercises"
            items={exercises.fields}
            itemName={(index) => `exercise ${index + 1}`}
            summary={(index) => exerciseSummary(values[index] ?? blankExercise)}
            invalid={(index) => !!errors?.[index]}
            addLabel="Add Exercise"
            emptyText="No exercises yet."
            max={MAX_EXERCISES}
            onAdd={() => exercises.append(blankExercise)}
            onDuplicate={(index) => exercises.insert(index + 1, { ...form.getValues(`exercises.${index}`) })}
            onRemove={exercises.remove}
            onMove={exercises.move}
            renderItem={(index) => {
              const itemErrors = errors?.[index]
              const id = `exercise-${index}`
              return (
                <div className="grid min-w-0 flex-1 grid-cols-2 gap-3 sm:grid-cols-4">
                  <Field data-invalid={!!itemErrors?.name || undefined} className="col-span-2 sm:col-span-4">
                    <FieldLabel htmlFor={`${id}-name`}>Name</FieldLabel>
                    <Input
                      id={`${id}-name`}
                      aria-label={`Exercise ${index + 1} name`}
                      aria-invalid={!!itemErrors?.name || undefined}
                      {...form.register(`exercises.${index}.name`)}
                    />
                    <FieldError errors={[itemErrors?.name]} />
                  </Field>
                  {numberFields.map(({ key, label }) => (
                    <Field key={key} data-invalid={!!itemErrors?.[key] || undefined}>
                      <FieldLabel htmlFor={`${id}-${key}`}>{label}</FieldLabel>
                      <Input
                        id={`${id}-${key}`}
                        type="number"
                        inputMode="decimal"
                        aria-label={`Exercise ${index + 1} ${label.toLowerCase()}`}
                        aria-invalid={!!itemErrors?.[key] || undefined}
                        {...form.register(`exercises.${index}.${key}`, { valueAsNumber: true })}
                      />
                      <FieldError errors={[itemErrors?.[key]]} />
                    </Field>
                  ))}
                </div>
              )
            }}
          />
          <FieldError errors={[errors?.root ?? errors]} />
        </FieldSet>
      </EntityForm>
      <p className="type-caption text-muted-foreground">
        Saved: <output data-testid="workout-saved">{saved ? JSON.stringify(saved) : 'nothing yet'}</output>
      </p>
    </div>
  )
}

const meta: Meta<typeof ListEditor> = {
  title: 'app/ListEditor',
  component: ListEditor,
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const Default: StoryObj<typeof ListEditor> = { render: () => <ChecklistForm /> }

export const RowsThatOpen: StoryObj<typeof ListEditor> = { render: () => <WorkoutForm /> }

// A list held as plain state (a setting, a list edited in place): the
// value and its setter through useListRows, the rows named from a noun.
// The value carries no key of its own; a row's box keeps what's typed in
// it, and the caret, as it moves.
function ControlledLinks() {
  const [links, setLinks] = useState<string[]>(['example.com', 'docs.example.com', 'status.example.com'])
  const rows = useListRows(links, setLinks, { newItem: () => '' })
  return (
    <div className="flex max-w-xl flex-col gap-3 p-6">
      <h1 className="type-page-title text-foreground">Links</h1>
      <ListEditor
        {...rows}
        itemNoun="link"
        aria-label="Links"
        renderItem={(index) => (
          <Input
            aria-label={`Link ${index + 1}`}
            value={links[index]}
            onChange={(event) => setLinks((current) => current.map((link, at) => (at === index ? event.target.value : link)))}
          />
        )}
      />
      <p className="type-caption text-muted-foreground">
        Value: <output data-testid="links">{JSON.stringify(links)}</output>
      </p>
    </div>
  )
}

export const Controlled: StoryObj<typeof ListEditor> = { render: () => <ControlledLinks /> }

// Made-up data: a week of garden jobs, edited as one draft. Each job is
// saved or new; a saved one can be edited, removed until the save, or
// changed elsewhere since the draft began.
type Job = {
  id: string
  name: string
  amount: string
  when: string
  added?: boolean
  edited?: boolean
  removed?: boolean
  /** A badge of the app's own (ListEditorBadges), on Mow the lawn: not struck when it's removed. */
  weekly?: boolean
  stale?: boolean
}

const gardenJobs: Job[] = [
  { id: 'water', name: 'Water the beds', amount: '20 minutes', when: 'Daily, morning' },
  { id: 'weed', name: 'Weed the path', amount: '1 bucket', when: 'Monday', edited: true },
  { id: 'mow', name: 'Mow the lawn', amount: 'Front and back', when: 'Saturday', removed: true, weekly: true },
  { id: 'prune', name: 'Prune the roses', amount: '6 bushes', when: 'Wednesday', stale: true },
  { id: 'compost', name: 'Turn the compost', amount: '1 heap', when: 'Friday' },
  { id: 'seed', name: 'Sow the lettuce', amount: '2 rows', when: 'Sunday', added: true },
]

const jobColumns = 'flex min-w-0 flex-1 flex-col gap-0.5 md:grid md:grid-cols-[minmax(9rem,2fr)_minmax(0,1.2fr)_minmax(0,1.2fr)] md:gap-x-4'

function marksOf(job: Job): ListEditorMark[] {
  const marks: ListEditorMark[] = []
  if (job.added) marks.push('new')
  else if (job.edited) marks.push('changed')
  if (job.stale) marks.push('conflict')
  return marks
}

function GardenDraft({ always }: { always: boolean }) {
  const [jobs, setJobs] = useState(gardenJobs)
  const [asked, setAsked] = useState<string | null>('mow')
  const [lastAction, setLastAction] = useState('none')
  const remove = (index: number) =>
    setJobs((current) =>
      // A new job goes at once; a saved one stays, marked, until the save.
      current[index]!.added ? current.filter((_, at) => at !== index) : current.map((job, at) => (at === index ? { ...job, removed: true } : job)),
    )
  const restore = (index: number) => setJobs((current) => current.map((job, at) => (at === index ? { ...job, removed: false } : job)))
  const move = (from: number, to: number) =>
    setJobs((current) => {
      const next = [...current]
      const [job] = next.splice(from, 1)
      next.splice(to, 0, job!)
      return next
    })
  const save = () => {
    setJobs((current) => current.filter((job) => !job.removed).map(({ id, name, amount, when }) => ({ id, name, amount, when })))
    setAsked(null)
  }
  const name = (index: number) => jobs[index]?.name ?? 'job'
  return (
    <div className="flex max-w-3xl flex-col gap-3 p-6">
      <h1 className="type-page-title text-foreground">{always ? 'Garden week' : 'Garden week, row buttons'}</h1>
      <ListEditor
        aria-label="Jobs"
        items={jobs}
        itemName={name}
        addLabel="Add Job"
        onAdd={() => setJobs((current) => [...current, { id: `new-${current.length}`, name: 'New job', amount: '', when: '', added: true }])}
        onRemove={remove}
        onRestore={restore}
        onMove={move}
        removed={(index) => !!jobs[index]?.removed}
        marks={(index) => marksOf(jobs[index]!)}
        menu={always ? 'always' : 'phone'}
        header={
          always ? (
            <div className={jobColumns}>
              <span>Job</span>
              <span>How Much</span>
              <span>When</span>
            </div>
          ) : undefined
        }
        rowMenu={(index) => (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>Edit</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setLastAction(`Rename ${name(index)}`)}>Rename</DropdownMenuItem>
              <DropdownMenuItem onClick={() => setLastAction(`Change how much of ${name(index)}`)}>Change How Much</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuLabel>Move To</DropdownMenuLabel>
              <DropdownMenuItem onClick={() => setLastAction(`Move ${name(index)} to next week`)}>Next Week</DropdownMenuItem>
            </DropdownMenuGroup>
          </>
        )}
        below={(index) =>
          asked === jobs[index]?.id ? (
            <div className="flex flex-wrap items-center gap-2 type-caption text-muted-foreground">
              <span>Remove it:</span>
              <Button type="button" size="sm" variant="outline" onClick={() => setAsked(null)}>
                This Week Only
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setAsked(null)}>
                Every Week
              </Button>
            </div>
          ) : null
        }
        renderItem={(index) => {
          const job = jobs[index]!
          return always ? (
            <div className={jobColumns}>
              <span className="flex flex-wrap items-center gap-1.5 type-body text-foreground">
                {job.name}
                <ListEditorMarks />
              </span>
              <span className="type-body">{job.amount}</span>
              <span className="flex flex-wrap items-center gap-1.5 type-body">
                {job.when}
                {job.weekly && (
                  <ListEditorBadges>
                    <Badge variant="outline">Weekly</Badge>
                  </ListEditorBadges>
                )}
              </span>
            </div>
          ) : (
            <span className="min-w-0 type-body">
              {job.name} · {job.when}
            </span>
          )
        }}
      />
      <div>
        <Button type="button" onClick={save}>
          Save Changes
        </Button>
      </div>
      <p className="type-caption text-muted-foreground">
        Draft: <output data-testid="draft">{jobs.map((job) => `${job.id}${job.removed ? ' (removed)' : ''}`).join(', ')}</output>
      </p>
      <p className="type-caption text-muted-foreground">
        Last action: <output data-testid="last-action">{lastAction}</output>
      </p>
    </div>
  )
}

export const Draft: StoryObj<typeof ListEditor> = { render: () => <GardenDraft always /> }

export const DraftButtons: StoryObj<typeof ListEditor> = { render: () => <GardenDraft always={false} /> }
