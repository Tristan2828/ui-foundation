import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { EllipsisIcon, PrinterIcon, Trash2Icon } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { foldStore } from '@/hooks/fold-store'
import { DataTable } from './data-table'
import { Markdown } from './markdown'
import { PrintNotes } from './print-notes'
import { RichTextEditor } from './rich-text-editor'
import { usePrintNotes } from './use-print-notes'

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

| Day | Where |
|---|---|
| Saturday | |
| Sunday | |

## Later {toggle="true"}

Book the campsite for next month.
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

// --- Printed from a menu item: usePrintNotes ---------------------------------
// A notes app's two ways in that aren't a button (e2e/print-notes.spec.ts
// "from a menu"): All Notes' row ⋯ (DataTable `rowActions`), and the open
// note's own menu (a tab's right-click menu in the app; a DropdownMenu
// here, the same Base UI menu). One `usePrintNotes()` for the page, its
// `copy` rendered once. The open note's Print reads its text as typed the
// moment it's chosen (a function given to print()). The note also has
// PrintNotes' own icon, so a copy printed one way and then the other shows
// paper holds one copy at a time.

type StoryNote = { id: string; name: string; text: string } & Record<string, unknown>

const NOTES: StoryNote[] = [
  { id: 'shopping', name: 'Shopping', text: '- Bread\n- Oat milk\n' },
  { id: 'ideas', name: 'Ideas', text: 'A shelf over the desk.\n\n## Later\n\nPaint the hall.\n' },
]

const NOTE_COLUMNS: LegacyColumnDef<StoryNote, unknown>[] = [{ accessorKey: 'name', header: 'Name' }]

const noteContent = (name: string, text: string) => ({ title: name, sections: [{ content: <Markdown headingLevel={2} headingFrom="text">{text}</Markdown> }] })

function FromAMenuPage() {
  const { print, copy } = usePrintNotes()
  // The open note's text as typed, kept by its editor's onChange: in a ref
  // for the menu's print() to read, in state for PrintNotes' icon.
  const typed = useRef(NOTES[0].text)
  const [text, setText] = useState(NOTES[0].text)
  return (
    <main className="flex max-w-3xl flex-col gap-6">
      <DataTable
        columns={NOTE_COLUMNS}
        data={NOTES}
        total={NOTES.length}
        page={1}
        pageSize={10}
        onPageChange={() => {}}
        sorting={[]}
        onSortingChange={() => {}}
        isLoading={false}
        emptyTitle="No notes"
        getRowId={(note) => note.id}
        rowActions={(note) => [
          { label: 'Print', icon: PrinterIcon, onSelect: () => print(noteContent(note.name, note.text)) },
          { label: 'Delete', icon: Trash2Icon, tone: 'destructive', onSelect: () => {} },
        ]}
      />
      <section className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="type-heading-1">{NOTES[0].name}</h1>
          <div className="flex items-center gap-2">
            <PrintNotes label="Print Note" {...noteContent(NOTES[0].name, text)} />
            <DropdownMenu>
              <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Note Menu" />}>
                <EllipsisIcon />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => print(() => noteContent(NOTES[0].name, typed.current))}>Print</DropdownMenuItem>
                <DropdownMenuItem onClick={() => {}}>Rename</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
        <RichTextEditor
          aria-label="Open Note"
          defaultValue={NOTES[0].text}
          onChange={(value) => {
            typed.current = value
            setText(value)
          }}
          inline
          toolbar="floating"
          imageButton={false}
          fullScreenButton={false}
        />
      </section>
      {copy}
    </main>
  )
}

export const FromAMenu: StoryObj = { render: () => <FromAMenuPage /> }
