import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { DropletIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { DataTable } from './data-table'
import { DeleteAction, type DeleteMutation } from './delete-action'

// DeleteAction (D1) on made-up books: a soft delete from a row's icon (the
// toast's Undo puts the row back), a hard delete in words, a Retire, one
// the server refuses until the second try, and an open confirm for axe in
// both themes (e2e/fixtures-visual.spec.ts). A remove that asks a reason, refused once, shows what reached `onDelete`. e2e/feedback.spec.ts
// drives them.
// - OpenNoDeletedView, OpenKeepsInstead: the sentence built from facts (a
//   soft delete on a list with no Deleted view; what stays and what to do
//   instead).
// - Mutations: rows deleted and restored through `remove` and `restore`
//   (each a `mutateAsync(id)`), the calls they got listed under them.
// - RowMenu: a DataTable whose rows' ⋯ menu holds a Delete that confirms
//   (`rowActions`' `delete`), and a table whose only action is it.

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

function Rows({ kind }: { kind: 'soft' | 'hard' }) {
  const [rows, setRows] = useState(['The Long Walk', 'Harbor Light', 'Paper Atlas'])
  return (
    <ul className="flex max-w-md flex-col divide-y rounded-lg border">
      {rows.map((name, index) => (
        <li key={name} className="flex items-center gap-3 px-3 py-2">
          <span className="flex-1 type-body">{name}</span>
          <DeleteAction
            name={name}
            kind={kind}
            size="sm"
            onDelete={async () => {
              await wait(300)
              setRows((current) => current.filter((row) => row !== name))
            }}
            onRestore={
              kind === 'soft'
                ? async () => {
                    await wait(100)
                    setRows((current) => [...current.slice(0, index), name, ...current.slice(index)])
                  }
                : undefined
            }
          />
        </li>
      ))}
      {rows.length === 0 && <li className="px-3 py-4 text-center text-muted-foreground">Nothing left.</li>}
    </ul>
  )
}

const meta: Meta = {
  title: 'app/DeleteAction',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <TooltipProvider>
        <Story />
        <Toaster />
      </TooltipProvider>
    ),
  ],
}

export default meta

export const Soft: StoryObj = { render: () => <Rows kind="soft" /> }

function HardDelete() {
  const [gone, setGone] = useState(false)
  return gone ? (
    <p className="type-body">The Nov 1 balance is gone.</p>
  ) : (
    <DeleteAction trigger="button" name="the Nov 1 balance" kind="hard" onDelete={() => wait(200)} onDeleted={() => setGone(true)} />
  )
}

function RefusedOnce() {
  const [tries, setTries] = useState(0)
  return (
    <DeleteAction
      trigger="button"
      name="Harbor Light"
      kind="soft"
      onDelete={async () => {
        await wait(200)
        setTries((count) => count + 1)
        if (tries === 0) throw new Error('The server didn’t answer. Try again.')
      }}
    />
  )
}

export const Hard: StoryObj = { render: () => <HardDelete /> }

export const Retire: StoryObj = {
  render: () => (
    <DeleteAction trigger="button" verb="Retire" name="Corner Market" kind="soft" onDelete={() => wait(200)} onRestore={() => wait(100)} />
  ),
}

export const Refused: StoryObj = { render: () => <RefusedOnce /> }

export const Open: StoryObj = {
  render: () => <DeleteAction trigger={null} open name="The Long Walk" kind="soft" onDelete={() => wait(200)} />,
}

const REASON = { label: 'Why remove it?', hint: 'Kept with its history.', placeholder: 'Optional' }

function WithReasonRows() {
  const [tries, setTries] = useState(0)
  const [removed, setRemoved] = useState<string | null>(null)
  return removed !== null ? (
    <p className="type-body">
      Removed Corner Market. Reason: <output data-testid="reason">{removed === '' ? '(none)' : removed}</output>
    </p>
  ) : (
    <DeleteAction
      trigger="button"
      verb="Remove"
      verbDone="Removed"
      name="Corner Market"
      kind="hard"
      description="It comes off the list; its history stays."
      reason={REASON}
      onDelete={async (reason) => {
        await wait(200)
        setTries((count) => count + 1)
        if (tries === 0) throw new Error('The server didn’t answer. Try again.')
        setRemoved(reason)
      }}
    />
  )
}

export const WithReason: StoryObj = { render: () => <WithReasonRows /> }

export const OpenWithReason: StoryObj = {
  render: () => (
    <DeleteAction trigger={null} open verb="Remove" verbDone="Removed" name="Corner Market" kind="hard" reason={REASON} onDelete={() => wait(200)} />
  ),
}

export const OpenNoDeletedView: StoryObj = {
  render: () => (
    <DeleteAction trigger={null} open name="Shopping" kind="soft" deletedView={false} onDelete={() => wait(200)} onRestore={() => wait(100)} />
  ),
}

export const OpenKeepsInstead: StoryObj = {
  render: () => (
    <DeleteAction
      trigger={null}
      open
      name="Kitchen"
      kind="hard"
      keeps="Its items stay."
      instead="archive it"
      onDelete={() => wait(200)}
    />
  ),
}

type Book = { id: number; name: string }
const BOOKS: Book[] = [
  { id: 1, name: 'The Long Walk' },
  { id: 2, name: 'Harbor Light' },
  { id: 3, name: 'Paper Atlas' },
]

// A record's delete and restore as an app's mutations would be: a
// `mutateAsync(id)` each, logging the ids they get.
function useBookMutations() {
  const [books, setBooks] = useState(BOOKS)
  const [calls, setCalls] = useState<string[]>([])
  const remove: DeleteMutation<number> = {
    mutateAsync: async (id) => {
      await wait(200)
      setCalls((current) => [...current, `delete ${id}`])
      setBooks((current) => current.filter((book) => book.id !== id))
    },
  }
  const restore: DeleteMutation<number> = {
    mutateAsync: async (id) => {
      await wait(100)
      setCalls((current) => [...current, `restore ${id}`])
      setBooks((current) => BOOKS.filter((book) => book.id === id || current.some((kept) => kept.id === book.id)))
    },
  }
  return { books, calls, remove, restore }
}

function MutationRows() {
  const { books, calls, remove, restore } = useBookMutations()
  return (
    <div className="flex max-w-md flex-col gap-3">
      <ul className="flex flex-col divide-y rounded-lg border">
        {books.map((book) => (
          <li key={book.id} className="flex items-center gap-3 px-3 py-2">
            <span className="flex-1 type-body">{book.name}</span>
            <DeleteAction name={book.name} kind="soft" size="sm" id={book.id} remove={remove} restore={restore} />
          </li>
        ))}
      </ul>
      <p className="type-body">
        Calls: <output data-testid="calls">{calls.join(', ') || 'none'}</output>
      </p>
    </div>
  )
}

export const Mutations: StoryObj = { render: () => <MutationRows /> }

const noop = () => {}
const BOOK_COLUMNS: LegacyColumnDef<Book, unknown>[] = [{ id: 'name', header: 'Title', cell: ({ row }) => row.original.name }]

function BookTable({ only }: { only: boolean }) {
  const { books, calls, remove, restore } = useBookMutations()
  return (
    <div className="flex flex-col gap-3">
      <DataTable<Book>
        columns={BOOK_COLUMNS}
        data={books}
        total={books.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        emptyTitle="No books"
        opens={{ kind: 'rows' }}
        rowName={(book) => book.name}
        rowActions={(book) => [
          ...(only ? [] : [{ label: 'Water', icon: DropletIcon, onSelect: noop }]),
          { label: 'Delete', icon: Trash2Icon, tone: 'destructive' as const, delete: { kind: 'soft' as const, id: book.id, remove, restore } },
        ]}
      />
      <p className="type-body">
        Calls: <output data-testid="calls">{calls.join(', ') || 'none'}</output>
      </p>
    </div>
  )
}

function InRouter({ only }: { only: boolean }) {
  const [router] = useState(() => createMemoryRouter([{ path: '/', element: <BookTable only={only} /> }]))
  return <RouterProvider router={router} />
}

export const RowMenu: StoryObj = { render: () => <InRouter only={false} /> }

export const RowMenuOnlyDelete: StoryObj = { render: () => <InRouter only /> }
