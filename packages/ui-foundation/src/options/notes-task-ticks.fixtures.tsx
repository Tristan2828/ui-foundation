import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { editInPlace } from '@/components/app/edit-in-place'
import { EntityView, type EntityViewSection } from '@/components/app/entity-view'
import { Markdown } from '@/components/app/markdown'
import { RichTextEditor } from '@/components/app/rich-text-editor'
import { OptionFrame } from './option-frame'

// Options page: where a note's task boxes can be ticked while it's read.
// Each option is a record's view with two notes sections, each edited in
// place (its pencil opens the rich-text editor), read as the person sees
// them at rest. A box drawn as a picture can't be clicked; a real one
// ticks and saves through the section's own editor save.
const meta: Meta = {
  title: 'Options/581 task ticks',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

const PACKING = `Before the move weekend:

- [x] Book the lift for Saturday morning
- [x] Label the shared shelves
- [ ] Return the spare desk keys
- [ ] Photograph the cable setup at each desk`

const NOTES = `The third floor has two fewer power points by the window.

- [ ] Ask facilities about a floor box
- [x] Measure the meeting room door`

type Field = 'packing' | 'notes'
type Ticks = Record<Field, boolean>

function MoveRecord({ ticks }: { ticks: Ticks }) {
  const [saved, setSaved] = useState<Record<Field, string>>({ packing: PACKING, notes: NOTES })
  const save = (field: Field) => (text: string) =>
    new Promise<void>((resolve) =>
      setTimeout(() => {
        setSaved((current) => ({ ...current, [field]: text }))
        resolve()
      }, 300),
    )
  const longText = (field: Field) =>
    editInPlace<string>({
      kind: 'long-text',
      value: saved[field],
      save: save(field),
      control: (props) => (
        <RichTextEditor
          id={props.id}
          defaultValue={props.value}
          onChange={props.onChange}
          onProblem={props.onProblem}
          readOnly={props.disabled}
          autoFocus
          aria-invalid={props.invalid || undefined}
          aria-label={props.label}
          aria-describedby={props.describedBy}
        />
      ),
    })
  const section = (title: string, field: Field): EntityViewSection => ({
    title,
    content: <Markdown onTasksChange={ticks[field] ? save(field) : undefined}>{saved[field]}</Markdown>,
    edit: longText(field),
  })
  return (
    <EntityView
      layout="column"
      isLoading={false}
      back={{ to: '/', label: 'Projects' }}
      title="Office move"
      sections={[section('Packing list', 'packing'), section('Notes', 'notes')]}
    />
  )
}

function InRouter({ ticks }: { ticks: Ticks }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <MoveRecord ticks={ticks} /> }]))
  return <RouterProvider router={router} />
}

export const Option1: StoryObj = {
  name: 'Option 1: only where wired',
  render: () => (
    <OptionFrame
      number={1}
      name="Keep today's opt-in prop"
      what="Boxes tick only where the app passes onTasksChange to the Markdown. Here neither section does (as in 15 of homebase's 17 notes editors): every box is a picture, though each section can be edited."
      code={"{ title: 'Packing list', content: <Markdown>{notes}</Markdown>, edit: notesEdit }"}
    >
      <InRouter ticks={{ packing: false, notes: false }} />
    </OptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: on wherever editable',
  render: () => (
    <OptionFrame
      number={2}
      name="On wherever the section is editable"
      recommended
      what="A section with a long-text editor hands the editor's save to its Markdown, so every box ticks with no extra wiring. A section that shouldn't tick says tasks: false. Changes existing apps: a box that was a picture now saves on a click."
      code={"{ title: 'Packing list', content: <Markdown>{notes}</Markdown>, edit: notesEdit }\n// opt out: { ..., edit: notesEdit, tasks: false }"}
    >
      <InRouter ticks={{ packing: true, notes: true }} />
    </OptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: opt in per section',
  render: () => (
    <OptionFrame
      number={3}
      name="Opt in per section"
      what="Additive: a section flag (or an edit.markdown option) hands the editor's save to the Markdown, so the app writes no second save. Nothing changes until an app opts in; here Packing list has, Notes hasn't, so one record ticks in one place and not the other."
      code={"{ title: 'Packing list', content: <Markdown>{notes}</Markdown>, edit: notesEdit, tasks: true }"}
    >
      <InRouter ticks={{ packing: true, notes: false }} />
    </OptionFrame>
  ),
}
