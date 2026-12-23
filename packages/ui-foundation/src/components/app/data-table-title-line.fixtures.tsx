import type { Meta, StoryObj } from '@/fixtures/types'
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { CopyIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { createMemoryRouter, Link, RouterProvider, useParams } from 'react-router'
import { DataTable, type DataTableWidth } from './data-table'
import { MarkedWords } from './marked-words'

// DataTable's `titleLine` with MarkedWords, in a real browser
// (e2e/data-table-title-line.spec.ts), with axe in both themes and every
// palette (e2e/fixtures-visual.spec.ts): a list of field notes searched for
// "ferry". Harbor walk's text holds the word (a line under its name);
// Ferry times' name holds it (marked, no line) and is the highlighted row;
// a long line and a long name are each cut on their own; the last matches
// nothing it can show, so it has no line.
// - Search: `width="content"`. SearchFill: `width="full"`, the name taking
//   the spare width (`meta.fill`). NoSearch: the same rows with no words.
// - Marked: MarkedWords alone, on the page, muted, and in a highlighted row.
// The notes are made up.

type FieldNote = { id: number; name: string; matchedLine: string | null; updated: string }

const NOTES: FieldNote[] = [
  { id: 1, name: 'Harbor walk', matchedLine: 'Take the early ferry, then the Ferry Road path up', updated: 'Nov 9' },
  { id: 2, name: 'Ferry times', matchedLine: null, updated: 'Nov 8' },
  {
    id: 3,
    name: 'Island',
    matchedLine: '…two hours by ferry if the wind holds, longer in the winter timetable, when the last boat back leaves well before dark and the shop shuts at noon',
    updated: 'Nov 2',
  },
  { id: 4, name: 'What to carry on the long ridge walk when the weather may turn before the afternoon', matchedLine: 'Ferry ticket', updated: 'Oct 28' },
  { id: 5, name: 'Bird list', matchedLine: null, updated: 'Oct 20' },
]

const TITLE_LINK_CLASS =
  'rounded-sm font-medium text-foreground underline-offset-4 outline-none hover:underline ' +
  'focus-visible:underline focus-visible:ring-3 focus-visible:ring-ring/50'

const noteColumns = (words: string, fill: boolean): LegacyColumnDef<FieldNote, unknown>[] => [
  {
    accessorKey: 'name',
    header: 'Name',
    meta: { fill },
    cell: ({ row }) => (
      <Link to={`/notes/${row.original.id}`} className={TITLE_LINK_CLASS}>
        <MarkedWords text={row.original.name} words={words} />
      </Link>
    ),
  },
  { accessorKey: 'updated', header: 'Updated' },
]

const noop = () => {}

function NotesList({ words, width }: { words: string; width: DataTableWidth }) {
  const [columns] = useState(() => noteColumns(words, width === 'full'))
  return (
    <div className="p-4">
      <DataTable<FieldNote>
        columns={columns}
        data={NOTES}
        total={NOTES.length}
        page={1}
        pageSize={25}
        onPageChange={noop}
        sorting={[]}
        onSortingChange={noop}
        isLoading={false}
        width={width}
        opens={{ kind: 'page', to: (note) => `/notes/${note.id}` }}
        highlightRow={(note) => note.id === 2}
        titleLine={(note) => (words !== '' && note.matchedLine ? <MarkedWords text={note.matchedLine} words={words} /> : null)}
        phoneRow={{ title: (note) => <MarkedWords text={note.name} words={words} />, facts: (note) => [`Updated ${note.updated}`] }}
        rowActions={() => [
          { label: 'Copy', icon: CopyIcon, onSelect: noop },
          { label: 'Delete', icon: Trash2Icon, tone: 'destructive', onSelect: noop },
        ]}
        emptyTitle="No notes match"
      />
    </div>
  )
}

function OpenedNote() {
  const { id } = useParams()
  return <p className="p-4 type-body">Opened note {id}</p>
}

function InRouter({ words = 'ferry', width = 'content' }: { words?: string; width?: DataTableWidth }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', element: <NotesList words={words} width={width} /> },
      { path: '/notes/:id', element: <OpenedNote /> },
    ]),
  )
  return <RouterProvider router={router} />
}

function MarkedPlaces() {
  const text = 'Take the early ferry, then the Ferry Road path up'
  return (
    <div className="flex flex-col gap-3 p-4 type-body">
      <p>
        <MarkedWords text={text} words="ferry" />
      </p>
      <p className="type-caption text-muted-foreground">
        <MarkedWords text={text} words="ferry" />
      </p>
      <p className="rounded-md bg-muted p-2 type-caption text-muted-foreground">
        <MarkedWords text={text} words="ferry" />
      </p>
      <p className="rounded-md bg-(--table-highlight) p-2 type-caption text-muted-foreground [--muted-foreground:var(--table-highlight-muted-foreground)]">
        <MarkedWords text={text} words="ferry" />
      </p>
    </div>
  )
}

const meta: Meta = {
  title: 'app/DataTable title line',
  parameters: { controls: { disable: true }, layout: 'fullscreen' },
}

export default meta

export const Search: StoryObj = { render: () => <InRouter /> }

export const SearchFill: StoryObj = { render: () => <InRouter width="full" /> }

export const NoSearch: StoryObj = { render: () => <InRouter words="" /> }

export const Marked: StoryObj = { render: () => <MarkedPlaces /> }
