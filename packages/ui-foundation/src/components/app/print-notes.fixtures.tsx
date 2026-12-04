import type { Meta, StoryObj } from '@/fixtures/types'
import { useState } from 'react'
import { foldStore } from '@/hooks/fold-store'
import { Markdown } from './markdown'
import { PrintNotes } from './print-notes'
import { RichTextEditor } from './rich-text-editor'

const meta: Meta<typeof PrintNotes> = {
  title: 'app/PrintNotes',
  component: PrintNotes,
}
export default meta

// --- A note, printed from a page of its own --------------------------------
// A notes app's note: always editable (inline, the floating toolbar only,
// no Image or Full Screen button), with a Print icon on its top line that
// prints the note's text alone under its name (e2e/print-notes.spec.ts).
// The section has no title of its own, so the text follows the name. The
// toggle heading "Later" is folded on screen; printed, it's whole. What's
// printed is what's been typed, even straight after the last key.

const NOTE = `Things for the weekend.

## Pack {toggle="true"}

- Tent and pegs
- Head torch

## Later {toggle="true"}

Book the campsite for next month.

| Day | Where |
|---|---|
| Saturday | |
| Sunday | |
`
const FOLD_KEY = 'story:print-notes:note'
const NAME = 'Weekend trip'

function NotePage() {
  const [text, setText] = useState(NOTE)
  useState(() => foldStore.set(FOLD_KEY, new Set(['2:Later'])))
  return (
    <main className="flex max-w-3xl flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="type-heading-1">{NAME}</h1>
        <PrintNotes
          label="Print"
          title={NAME}
          sections={[
            {
              content: (
                <Markdown headingLevel={2} headingFrom="text" foldKey={FOLD_KEY}>
                  {text}
                </Markdown>
              ),
            },
          ]}
        />
      </div>
      <RichTextEditor
        aria-label="Note"
        defaultValue={NOTE}
        onChange={setText}
        inline
        toolbar="floating"
        placeholder="Write anything"
        headingLevel={2}
        headingFrom="text"
        foldKey={FOLD_KEY}
        imageButton={false}
        fullScreenButton={false}
        tabStaysInText
      />
      {/* What would be saved, for the spec. */}
      <pre data-testid="saved-note" className="sr-only">
        {text}
      </pre>
    </main>
  )
}

export const Note: StoryObj = { render: () => <NotePage /> }

// --- Sections with labels, and the button in words --------------------------
// Several sections, each under its own label, one of them fields, and one
// with room to answer by hand: what EntityView prints, given directly.
export const Sections: StoryObj = {
  render: () => (
    <PrintNotes
      look="words"
      title="Garden plan"
      subtitle="Spring, back beds"
      sections={[
        { title: 'Details', fields: [{ label: 'Bed', value: 'Back left' }, { label: 'Sun', value: null }] },
        { title: 'Plan', content: <Markdown>{'- Lettuce\n- Beans\n'}</Markdown> },
        { title: 'Questions', content: <Markdown>{'1. Netting?\n2. Water butt?\n'}</Markdown>, answerSpace: true },
        { title: 'Files', content: null, emptyLabel: 'No files yet' },
      ]}
    />
  ),
}
