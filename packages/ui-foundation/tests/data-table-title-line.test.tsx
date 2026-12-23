// DataTable's `titleLine`: a muted line under a row's title, in the first
// column's cell and in a phone's row, and no part of the row's name. The
// width is useIsPhone's answer, set here; e2e/data-table-title-line.spec.ts
// measures it in a browser.
import type { LegacyColumnDef } from '@tanstack/react-table/legacy'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable, type DataTableProps } from '../src/components/app/data-table'

const width = vi.hoisted(() => ({ phone: false }))
vi.mock('../src/hooks/use-is-phone', () => ({ useIsPhone: () => width.phone }))

type Note = { id: number; title: string; line: string | null; updated: string }

const columns: LegacyColumnDef<Note, unknown>[] = [
  { accessorKey: 'title', header: 'Title' },
  { accessorKey: 'updated', header: 'Updated' },
]
const notes: Note[] = [
  { id: 1, title: 'Harbor walk', line: 'Take the early ferry', updated: 'Nov 9' },
  { id: 2, title: 'Ferry times', line: null, updated: 'Nov 8' },
]
const noop = () => {}

function render(props: Partial<DataTableProps<Note>> = {}) {
  return renderToStaticMarkup(
    <DataTable<Note>
      columns={columns}
      data={notes}
      total={notes.length}
      page={1}
      pageSize={25}
      onPageChange={noop}
      sorting={[]}
      onSortingChange={noop}
      isLoading={false}
      emptyTitle="No notes yet"
      rowActions={() => [
        { label: 'Copy', onSelect: noop },
        { label: 'Delete', onSelect: noop },
      ]}
      {...props}
    />,
  )
}

const LINE = 'data-slot="data-table-title-line"'
const count = (html: string, part: string) => html.split(part).length - 1
const cells = (html: string) => [...html.matchAll(/<td[^>]*>(.*?)<\/td>/g)].map(([, inner]) => inner)

describe('titleLine', () => {
  beforeEach(() => {
    width.phone = false
  })

  it('is under the name in the first cell, outside the name\'s own cut', () => {
    const html = render({ titleLine: (note) => note.line })
    expect(count(html, LINE)).toBe(1)
    const [first, second] = cells(html)
    // The name's clip closes before the line starts, so its tooltip and its cut are the name's alone.
    expect(first).toMatch(/data-slot="data-table-title"[^>]*>Harbor walk<\/span><span data-slot="data-table-title-line"[^>]*>Take the early ferry<\/span>$/)
    expect(second).toBe('Nov 9')
  })

  it("isn't part of the name a row's actions are labelled with", () => {
    for (const phone of [false, true]) {
      width.phone = phone
      const html = render({ titleLine: (note) => note.line, ...(phone ? { phoneRow: { title: (note) => note.title } } : {}) })
      expect(html).toContain('aria-label="Actions for Harbor walk"')
    }
  })

  it('draws a row with no line exactly as without the prop', () => {
    const without = render()
    for (const none of [null, undefined, '', false]) expect(render({ titleLine: () => none })).toBe(without)
  })

  it("is between the title and the facts in a phone's row", () => {
    width.phone = true
    const html = render({ titleLine: (note) => note.line, phoneRow: { title: (note) => note.title, facts: (note) => [note.updated] } })
    expect(count(html, LINE)).toBe(1)
    expect(html.replace(/<[^>]+>/g, '|')).toMatch(/Harbor walk\|+Take the early ferry\|+Nov 9/)
    expect(html.replace(/<[^>]+>/g, '|')).toMatch(/Ferry times\|+Nov 8/)
  })

  it('sits above the columns folded under the title on a phone', () => {
    width.phone = true
    const folding = columns.map((column, index) => (index === 1 ? { ...column, meta: { phoneUnder: 'title' } } : column))
    const [first] = cells(render({ columns: folding, titleLine: (note) => note.line }))
    expect(first?.replace(/<[^>]+>/g, '|')).toMatch(/Harbor walk\|+Take the early ferry\|+Nov 9/)
  })
})
