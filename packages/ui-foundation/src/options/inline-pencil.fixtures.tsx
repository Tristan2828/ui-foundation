import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { inPlace } from '@/components/app/edit-in-place-presets'
import { EditableValue } from '@/components/app/editable-value'
import { EntityView, type EntityViewSection } from '@/components/app/entity-view'
import { OptionFrame } from './option-frame'

// Options page: where an inline value's pencil goes, inside a line of
// text ("Pain specialist · Northside Clinic · Tuesdays"). Each option is
// a record's view with two such lines; the screenshots show it at rest
// and with the first value hovered. Options 2 and 3 are drawn by
// restyling today's EditableValue through its className (the pencil's
// room held shut, the pencil moved), not by a change to the component.
const meta: Meta = {
  title: 'Options/641 inline pencil',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

type Look = 'opens' | 'over' | 'above' | 'kept'

// The room never opens, and the pencil sits on the value's own hover
// tint, over what follows it.
const OVER =
  '[&_[data-slot=editable-value-pencil-room]]:w-0! [&_[data-edit]]:bg-muted [&_[data-edit]]:hover:bg-muted [&_[data-edit]]:left-0!'
// The room never opens, and the pencil sits above the value's end, a
// small raised button that covers nothing on the value's own line.
const ABOVE =
  '[&_[data-slot=editable-value-pencil-room]]:w-0! [&_[data-edit]]:-top-5! [&_[data-edit]]:-left-5! [&_[data-edit]]:border [&_[data-edit]]:border-border [&_[data-edit]]:bg-popover [&_[data-edit]]:shadow-sm'

function Value({ label, initial, look }: { label: string; initial: string; look: Look }) {
  const [value, setValue] = useState(initial)
  const edit = inPlace.text({
    value,
    save: (next) => new Promise<void>((resolve) => setTimeout(() => resolve(setValue(next ?? '')), 200)),
  })
  return (
    <EditableValue
      label={label}
      edit={edit}
      layout="inline"
      keepPencilRoom={look === 'kept'}
      className={look === 'over' ? OVER : look === 'above' ? ABOVE : undefined}
    />
  )
}

function ContactRecord({ look }: { look: Look }) {
  const sections: EntityViewSection[] = [
    {
      title: 'Details',
      fields: [
        {
          label: 'Who',
          value: (
            <span data-testid="option-line">
              <Value label="Role" initial="Pain specialist" look={look} />
              {' · '}
              <Value label="Clinic" initial="Northside Clinic" look={look} />
              {' · Tuesdays'}
            </span>
          ),
        },
        {
          label: 'Next visit',
          value: (
            <span>
              <Value label="Date" initial="Dec 15" look={look} />
              {' · '}
              <Value label="Time" initial="9:30 AM" look={look} />
              {' · bring the morning scores'}
            </span>
          ),
        },
      ],
    },
  ]
  return <EntityView isLoading={false} back={{ to: '/', label: 'Contacts' }} title="Dr. Amara Okafor" sections={sections} />
}

function InRouter({ look }: { look: Look }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <ContactRecord look={look} /> }]))
  return <RouterProvider router={router} />
}

export const Option1: StoryObj = {
  name: 'Option 1: the line opens',
  render: () => (
    <OptionFrame
      number={1}
      name="Keep today's: the line opens on hover"
      what="At rest the pencil takes no room, so each · sits a space after its value. On hover or focus the room eases open and what follows slides right by the pencil's width."
      code={'<EditableValue layout="inline" … />'}
    >
      <InRouter look="opens" />
    </OptionFrame>
  ),
}

export const Option2: StoryObj = {
  name: 'Option 2: over what follows',
  render: () => (
    <OptionFrame
      number={2}
      name="The pencil lies over what follows"
      recommended
      what="Flush at rest, and nothing moves on hover: the pencil appears just past the value on the value's own hover tint, covering the · and the start of the next words until the pointer leaves."
      code={'<EditableValue layout="inline" … />   // keepPencilRoom keeps the old room'}
    >
      <InRouter look="over" />
    </OptionFrame>
  ),
}

export const Option3: StoryObj = {
  name: 'Option 3: above the end',
  render: () => (
    <OptionFrame
      number={3}
      name="The pencil rises above the value's end"
      what="Flush at rest, and nothing moves on hover: a small raised pencil appears above the value's last letters, covering nothing on its own line but reaching into the line above."
      code={'<EditableValue layout="inline" … />   // keepPencilRoom keeps the old room'}
    >
      <InRouter look="above" />
    </OptionFrame>
  ),
}

export const Option4: StoryObj = {
  name: 'Option 4: room always kept',
  render: () => (
    <OptionFrame
      number={4}
      name="Keep the room at rest"
      what="Today's keepPencilRoom for every inline value: a pencil-wide gap before each · at rest, so nothing moves on hover. The gap homebase and quick-jot work around."
      code={'<EditableValue layout="inline" keepPencilRoom … />'}
    >
      <InRouter look="kept" />
    </OptionFrame>
  ),
}
