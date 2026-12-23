import type { Meta, StoryObj } from '@/fixtures/types'
import { useLayoutEffect, useRef, useState, type ComponentType } from 'react'
import { createMemoryRouter, Link, matchPath, RouterProvider, useNavigate, useParams } from 'react-router'
import { Button, buttonVariants } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Toaster } from '@/components/ui/sonner'
import type { AppError } from '@/api/contracts'
import { applyTextChange } from '@/lib/text-change'
import { editInPlace } from './edit-in-place'
import { EditInPlaceScope, type LostEdit } from './edit-in-place-scope'
import { EditableValue } from './editable-value'
import { RichTextEditor, type RichTextEditorProps } from './rich-text-editor'
import { holdKeysForNextEditor } from './rich-text-hold-keys'
import { SaveStatus } from './save-status'
import { useSaveStatusPlace } from './save-status-place'

// A page of the app's own that is nothing but its text: no EntityView, no
// DataTable, just <EditableValue>s inside an <EditInPlaceScope>. Each save
// takes 500ms, so "Saving…" shows; text with "refuse" in it is refused the
// way a 500 is. Saves counts the requests a server would get; "Change …
// Elsewhere" is another tab's save arriving (a refetch); "Close …" takes
// the value off the page, mid-typing or not. "All Notes" is a route to
// leave to: the scope's leave guard needs a data router. "Note tabs" is
// the two notes with the tab in front as the URL (/notes/shopping,
// /notes/packing): `staysOnPage` says a move between them isn't leaving,
// and `onLostEdit`'s calls are listed under the notes. "Placed status" is
// a note taller than the screen whose routine "Saving…" and "Saved" show on
// its top line (`saveStatusPlace` and <SaveStatus>), not pinned under it.
// "Filled note" is two short notes whose text fills a pane taller than
// they are (`fill`, and the EditableValue's `flex-1`), one ending in a
// code block and one in a plain line: a press anywhere under the text is
// the editor's. "Filled page" is one short note whose text fills the
// window down to its bottom, as a notes app's page: a refused save's line
// and a conflict's Keep Mine and Show Saved show right under the text,
// clear of the row of tools a phone pins to the bottom and its toasts.
// "Filled long page" is the same page with a note longer than the
// window: on a phone, scrolled to its end, its last line clears that row.
// "Kept place" is a long note and a short one as tabs, the long one changed
// elsewhere while the caret isn't in it.
// "Leaving note" gives `saveChange`: an ordinary save is held until
// "Answer Held Save", then refused as a 409 (a save the leaving one
// overtook), and the change sent as the page goes is made at once against
// what's saved (`applyTextChange`). Its log lists each request.

type NoteSeed = { id: string; title: string; body: string }

function useSavedNote(initial: NoteSeed, fill = false, focus: Pick<RichTextEditorProps, 'autoFocus' | 'focusKey'> = {}) {
  const [saved, setSaved] = useState(initial.body)
  const [saves, setSaves] = useState(0)
  const edit = editInPlace<string>({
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
        }, 500),
      ),
    control: (props) => (
      <RichTextEditor
        id={props.id}
        defaultValue={props.value}
        onChange={props.onChange}
        onProblem={props.onProblem}
        readOnly={props.disabled}
        inline={props.inline}
        fill={fill}
        autoFocus={focus.autoFocus}
        focusKey={focus.focusKey}
        toolbar="floating"
        aria-invalid={props.invalid || undefined}
        aria-label={props.label}
        aria-describedby={props.describedBy}
      />
    ),
  })
  const changeElsewhere = () => setSaved((current) => `${current}\n\nAdded in another tab.`)
  return { saved, saves, edit, changeElsewhere, setSaved }
}

// What the story shows about one note, for its spec: what's saved, the
// number of saves, and the buttons that act from outside the editor.
function NoteFacts({
  note,
  saved,
  saves,
  open,
  onChangeElsewhere,
  onClose,
}: {
  note: NoteSeed
  saved: string
  saves: number
  open: boolean
  onChangeElsewhere: () => void
  onClose: () => void
}) {
  return (
    <section aria-label={`${note.title} facts`} className="flex flex-col gap-2 rounded-md border border-border p-3 type-body-sm">
      <p>
        Saves: <span data-testid={`${note.id}-saves`}>{saves}</span>
      </p>
      <p className="whitespace-pre-wrap">
        Saved: <span data-testid={`${note.id}-saved`}>{saved}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={onChangeElsewhere}>
          Change {note.title} Elsewhere
        </Button>
        <Button variant="outline" size="sm" onClick={onClose} disabled={!open}>
          Close {note.title}
        </Button>
      </div>
    </section>
  )
}

const SHOPPING: NoteSeed = { id: 'shopping', title: 'Shopping', body: 'Milk, eggs and bread.' }
const PACKING: NoteSeed = { id: 'packing', title: 'Packing', body: 'Pack the shared shelves first.' }

function OneNotePage() {
  const note = useSavedNote(SHOPPING)
  const [open, setOpen] = useState(true)
  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <nav>
        <Link to="/notes" className="text-link underline">
          All Notes
        </Link>
      </nav>
      <EditInPlaceScope>
        {open ? <EditableValue label="Shopping" edit={note.edit} /> : <p className="text-muted-foreground">Closed.</p>}
      </EditInPlaceScope>
      <NoteFacts
        note={SHOPPING}
        saved={note.saved}
        saves={note.saves}
        open={open}
        onChangeElsewhere={note.changeElsewhere}
        onClose={() => setOpen(false)}
      />
      <Toaster />
    </div>
  )
}

// A note taller than the screen, as a notes app shows one: its name and
// "Updated" on the top line, with the save status beside them
// (<SaveStatus>), and the field told to publish its "Saving…" and "Saved"
// there. A refusal (type "refuse") and a conflict ("Change Long Note
// Elsewhere" under unsaved typing) still show under the field, pinned to
// the screen's bottom while the note runs past it.
const LONG_NOTE: NoteSeed = {
  id: 'long',
  title: 'Long Note',
  body: Array.from({ length: 60 }, (_, index) => `Line ${index + 1} of a note longer than the screen.`).join('\n\n'),
}

function PlacedStatusPage() {
  const note = useSavedNote(LONG_NOTE)
  const place = useSaveStatusPlace()
  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <nav>
        <Link to="/notes" className="text-link underline">
          All Notes
        </Link>
      </nav>
      <NoteFacts note={LONG_NOTE} saved={note.saved} saves={note.saves} open onChangeElsewhere={note.changeElsewhere} onClose={() => {}} />
      <header aria-label="Top line" className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h1 className="type-heading-2">{LONG_NOTE.title}</h1>
        <span className="type-caption text-muted-foreground">Updated just now</span>
        <SaveStatus place={place} />
      </header>
      <EditInPlaceScope>
        <EditableValue label="Long Note" edit={note.edit} saveStatusPlace={place} />
      </EditInPlaceScope>
      <Toaster />
    </div>
  )
}

const ENDS_IN_CODE: NoteSeed = { id: 'code', title: 'Ends in Code', body: 'Run this:\n\n```sh\nnpm run dev\n```\n' }
const ENDS_IN_LINE: NoteSeed = { id: 'line', title: 'Ends in a Line', body: 'Pack the shared shelves first.\n' }

function FilledNotePane({ note }: { note: NoteSeed }) {
  const state = useSavedNote(note, true)
  return (
    <section aria-label={`${note.title} pane`} data-testid={`${note.id}-pane`} className="flex h-72 flex-col rounded-md border border-border p-3">
      <EditableValue label={note.title} edit={state.edit} className="flex-1" />
      <p className="sr-only" data-testid={`${note.id}-saved`}>
        {state.saved}
      </p>
    </section>
  )
}

function FilledNotePage() {
  return (
    <div className="grid max-w-3xl gap-6 p-6 sm:grid-cols-2">
      <EditInPlaceScope>
        <FilledNotePane note={ENDS_IN_CODE} />
        <FilledNotePane note={ENDS_IN_LINE} />
      </EditInPlaceScope>
      <Toaster />
    </div>
  )
}

function FilledWindowPage({ seed = SHOPPING }: { seed?: NoteSeed }) {
  const note = useSavedNote(seed, true)
  return (
    <div className="flex min-h-dvh flex-col gap-3 p-4">
      <nav className="flex flex-wrap items-center gap-3">
        <Link to="/notes" className="text-link underline">
          All Notes
        </Link>
        <Button variant="outline" size="sm" onClick={note.changeElsewhere}>
          Change {seed.title} Elsewhere
        </Button>
      </nav>
      <EditInPlaceScope>
        <EditableValue label={seed.title} edit={note.edit} className="flex-1" />
      </EditInPlaceScope>
      <p className="sr-only" data-testid={`${seed.id}-saved`}>
        {note.saved}
      </p>
      <Toaster />
    </div>
  )
}

// Two notes open in one scope, as a notes app's tabs: both editors stay
// mounted and only the one in front shows (the other is `hidden`), so each
// keeps its caret and undo. One scope around both means one leave guard.
function TwoNotesPage() {
  const shopping = useSavedNote(SHOPPING)
  const packing = useSavedNote(PACKING)
  const notes = [
    { note: SHOPPING, state: shopping },
    { note: PACKING, state: packing },
  ]
  const [front, setFront] = useState(SHOPPING.id)
  const [open, setOpen] = useState<string[]>([SHOPPING.id, PACKING.id])
  const shown = notes.filter(({ note }) => open.includes(note.id))
  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <nav className="flex flex-wrap items-center gap-2">
        {shown.map(({ note }) => (
          <Button
            key={note.id}
            variant={front === note.id ? 'secondary' : 'ghost'}
            size="sm"
            aria-pressed={front === note.id}
            onClick={() => setFront(note.id)}
          >
            {note.title}
          </Button>
        ))}
        <Link to="/notes" className="ml-auto text-link underline">
          All Notes
        </Link>
      </nav>
      <EditInPlaceScope>
        {shown.map(({ note, state }) => (
          <div key={note.id} data-testid={`${note.id}-pane`} hidden={front !== note.id}>
            <EditableValue label={note.title} edit={state.edit} />
          </div>
        ))}
      </EditInPlaceScope>
      <div className="grid gap-3 sm:grid-cols-2">
        {notes.map(({ note, state }) => (
          <NoteFacts
            key={note.id}
            note={note}
            saved={state.saved}
            saves={state.saves}
            open={open.includes(note.id)}
            onChangeElsewhere={state.changeElsewhere}
            onClose={() => {
              const rest = open.filter((id) => id !== note.id)
              setOpen(rest)
              if (front === note.id && rest[0]) setFront(rest[0])
            }}
          />
        ))}
      </div>
      <Toaster />
    </div>
  )
}

// A long note and a short one as tabs, each opening with the caret at its
// end, focused again (`focusKey`) and scrolled back as its tab comes to the
// front. The buttons change the long note's text as another writer would,
// whichever is in front: lines put in above the caret, the caret's own line
// reworded, the text cut to its first lines. Search has the focus while the
// long note is in front. "Write a Note" holds the keys for a new note
// (`holdKeysForNextEditor`), changes the long note, then opens the new one.
const PUT_BACK = Array.from({ length: 5 }, (_, index) => `Put back ${index + 1}.`).join('\n\n')

function KeptPlacePage() {
  const [tab, setTab] = useState({ front: LONG_NOTE.id, fronts: { long: 0, shopping: 0 } })
  const long = useSavedNote(LONG_NOTE, false, { autoFocus: 'end', focusKey: tab.fronts.long })
  const shopping = useSavedNote(SHOPPING, false, { autoFocus: false, focusKey: tab.fronts.shopping })
  const [writing, setWriting] = useState(false)
  const scrolls = useRef({ long: 0, shopping: 0 })
  const show = (id: 'long' | 'shopping') => setTab(({ fronts }) => ({ front: id, fronts: { ...fronts, [id]: fronts[id] + 1 } }))
  useLayoutEffect(() => {
    const id = tab.front as 'long' | 'shopping'
    window.scrollTo({ top: scrolls.current[id] })
    const remember = () => {
      scrolls.current[id] = window.scrollY
    }
    window.addEventListener('scroll', remember, { passive: true })
    return () => window.removeEventListener('scroll', remember)
  }, [tab.front])
  const putLinesBack = () => long.setSaved((text) => text.replace('Line 11 of', `${PUT_BACK}\n\nLine 11 of`))
  return (
    <div className="flex max-w-3xl flex-col gap-6 px-6 pb-6">
      <nav className="sticky top-0 z-10 flex flex-wrap items-center gap-2 bg-background py-2">
        <Button variant="ghost" size="sm" onClick={() => show('long')}>
          Long Note
        </Button>
        <Button variant="ghost" size="sm" onClick={() => show('shopping')}>
          Shopping
        </Button>
        <Button variant="outline" size="sm" onClick={putLinesBack}>
          Put Lines Back Elsewhere
        </Button>
        <Button variant="outline" size="sm" onClick={() => long.setSaved((text) => text.replace('Line 30 of a note', 'Line 30, reworded, of a note'))}>
          Reword Line 30 Elsewhere
        </Button>
        <Button variant="outline" size="sm" onClick={() => long.setSaved('Line 1.\n\nLine 2.')}>
          Cut It Short Elsewhere
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            holdKeysForNextEditor({ fromText: true })
            putLinesBack()
            setTimeout(() => setWriting(true), 600)
          }}
        >
          Write a Note
        </Button>
        <Input aria-label="Search" className="w-40" />
      </nav>
      {writing && <RichTextEditor aria-label="New Note" defaultValue="" onChange={() => {}} autoFocus />}
      <EditInPlaceScope>
        <div data-testid="long-pane" hidden={tab.front !== LONG_NOTE.id}>
          <EditableValue label={LONG_NOTE.title} edit={long.edit} />
        </div>
        <div data-testid="shopping-pane" hidden={tab.front !== SHOPPING.id}>
          <EditableValue label={SHOPPING.title} edit={shopping.edit} />
        </div>
      </EditInPlaceScope>
      <p className="sr-only" data-testid="long-saved">
        {long.saved}
      </p>
      <Toaster />
    </div>
  )
}

// A move between the open notes' URLs stays on the page: their panes are
// all mounted, only the one in front shown.
const staysOnNotes = (next: { pathname: string }) => matchPath('/notes/:id', next.pathname) !== null

function NoteTabsPage() {
  const { id: front } = useParams()
  const navigate = useNavigate()
  const shopping = useSavedNote(SHOPPING)
  const packing = useSavedNote(PACKING)
  const notes = [
    { note: SHOPPING, state: shopping },
    { note: PACKING, state: packing },
  ]
  const [open, setOpen] = useState<string[]>([SHOPPING.id, PACKING.id])
  const [lost, setLost] = useState<LostEdit[]>([])
  const shown = notes.filter(({ note }) => open.includes(note.id))
  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <nav className="flex flex-wrap items-center gap-2">
        {shown.map(({ note }) => (
          <Link
            key={note.id}
            to={`/notes/${note.id}`}
            aria-current={front === note.id ? 'page' : undefined}
            className={buttonVariants({ variant: front === note.id ? 'secondary' : 'ghost', size: 'sm' })}
          >
            {note.title}
          </Link>
        ))}
        <Link to="/notes" className="ml-auto text-link underline">
          All Notes
        </Link>
      </nav>
      <EditInPlaceScope staysOnPage={staysOnNotes} onLostEdit={(edit) => setLost((all) => [...all, edit])}>
        {shown.map(({ note, state }) => (
          <div key={note.id} data-testid={`${note.id}-pane`} hidden={front !== note.id}>
            <EditableValue label={note.title} edit={state.edit} />
          </div>
        ))}
      </EditInPlaceScope>
      <div className="grid gap-3 sm:grid-cols-2">
        {notes.map(({ note, state }) => (
          <NoteFacts
            key={note.id}
            note={note}
            saved={state.saved}
            saves={state.saves}
            open={open.includes(note.id)}
            onChangeElsewhere={state.changeElsewhere}
            onClose={() => {
              const rest = open.filter((id) => id !== note.id)
              setOpen(rest)
              if (front === note.id) navigate(rest[0] ? `/notes/${rest[0]}` : '/notes')
            }}
          />
        ))}
      </div>
      <section aria-label="Lost edits" className="type-body-sm">
        <ul data-testid="lost-edits">
          {lost.map((edit, index) => (
            <li key={index}>
              {edit.label}: {String(edit.value)} ({edit.reason})
            </li>
          ))}
        </ul>
      </section>
      <Toaster />
    </div>
  )
}

const OVERTAKEN: AppError = { kind: 'conflict', message: 'This changed since you opened it. Nothing was saved.' }

// The story's server: what it holds and the answers it's holding back.
// One per page load (the harness loads a story afresh for each test).
const leavingServer = { text: SHOPPING.body, held: [] as (() => void)[] }

// The change made against what the story's server holds, or null (a 409).
function takeChange(changes: Parameters<typeof applyTextChange>[1]): string | null {
  const next = applyTextChange(leavingServer.text, changes)
  if (next !== null) leavingServer.text = next
  return next
}

function answerHeldSaves() {
  for (const answer of leavingServer.held.splice(0)) answer()
}

function LeavingNotePage() {
  const [saved, setSaved] = useState(SHOPPING.body)
  const [log, setLog] = useState<string[]>([])
  const note = (line: string) => setLog((lines) => [...lines, line])
  const edit = editInPlace<string>({
    kind: 'long-text',
    inline: true,
    value: saved,
    save: (text) =>
      new Promise<void>((_resolve, reject) => {
        note(`whole: ${text}`)
        leavingServer.held.push(() => reject(OVERTAKEN))
      }),
    saveChange: (changes) => {
      const next = takeChange(changes)
      const bytes = new TextEncoder().encode(JSON.stringify(changes)).length
      note(`change: ${changes.length} against the server's texts, ${bytes} bytes, ${next === null ? 'refused' : 'made'}`)
      if (next === null) return Promise.reject(OVERTAKEN)
      setSaved(next)
      return Promise.resolve()
    },
    control: (props) => (
      <RichTextEditor
        id={props.id}
        defaultValue={props.value}
        onChange={props.onChange}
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
  return (
    <div className="flex max-w-3xl flex-col gap-6 p-6">
      <nav>
        <Link to="/notes" className="text-link underline">
          All Notes
        </Link>
      </nav>
      <EditInPlaceScope>
        <EditableValue label="Shopping" edit={edit} />
      </EditInPlaceScope>
      <section aria-label="Shopping facts" className="flex flex-col gap-2 rounded-md border border-border p-3 type-body-sm">
        <p className="whitespace-pre-wrap">
          Saved: <span data-testid="shopping-saved">{saved}</span>
        </p>
        <ol data-testid="requests" aria-label="Requests" className="list-decimal pl-5">
          {log.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ol>
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={answerHeldSaves}
          >
            Answer Held Save
          </Button>
        </div>
      </section>
      <Toaster />
    </div>
  )
}

function InRouter({ page }: { page: ComponentType }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', Component: page },
      { path: '/notes', element: <p className="p-6">All notes</p> },
    ]),
  )
  return <RouterProvider router={router} />
}

const meta: Meta = {
  title: 'app/EditInPlaceScope',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const Note: StoryObj = { render: () => <InRouter page={OneNotePage} /> }

export const TwoNotes: StoryObj = { render: () => <InRouter page={TwoNotesPage} /> }

export const PlacedStatus: StoryObj = { render: () => <InRouter page={PlacedStatusPage} /> }

export const FilledNote: StoryObj = { render: () => <InRouter page={FilledNotePage} /> }

export const FilledPage: StoryObj = { render: () => <InRouter page={FilledWindowPage} /> }

function FilledLongWindowPage() {
  return <FilledWindowPage seed={LONG_NOTE} />
}

export const FilledLongPage: StoryObj = { render: () => <InRouter page={FilledLongWindowPage} /> }

// The long note's page with a submit button as the last thing on it, and a
// plain block under that: what the room under the row (while the text has
// focus) must not move out from under a tap on either.
function FilledLongEndPage() {
  const note = useSavedNote(LONG_NOTE, true)
  const [taps, setTaps] = useState({ submit: 0, footer: 0 })
  return (
    <div className="flex min-h-dvh flex-col gap-3 p-4">
      <EditInPlaceScope>
        <EditableValue label={LONG_NOTE.title} edit={note.edit} className="flex-1" />
      </EditInPlaceScope>
      <Button onClick={() => setTaps((previous) => ({ ...previous, submit: previous.submit + 1 }))}>Submit</Button>
      <div
        data-testid="footer-block"
        className="rounded-md border border-border p-3 type-caption text-muted-foreground"
        onClick={() => setTaps((previous) => ({ ...previous, footer: previous.footer + 1 }))}
      >
        Footer block
      </div>
      <p data-testid="taps" className="type-caption text-muted-foreground">
        Submit taps: {taps.submit}, footer taps: {taps.footer}
      </p>
      <Toaster />
    </div>
  )
}

export const FilledLongPageEnd: StoryObj = { render: () => <InRouter page={FilledLongEndPage} /> }

function NoteTabsRouter() {
  const [router] = useState(() =>
    createMemoryRouter(
      [
        { path: '/notes/:id', Component: NoteTabsPage },
        { path: '/notes', element: <p className="p-6">All notes</p> },
      ],
      { initialEntries: ['/notes/shopping'] },
    ),
  )
  return <RouterProvider router={router} />
}

export const KeptPlace: StoryObj = { render: () => <InRouter page={KeptPlacePage} /> }

export const NoteTabs: StoryObj = { render: () => <NoteTabsRouter /> }

export const LeavingNote: StoryObj = { render: () => <InRouter page={LeavingNotePage} /> }
