// Table cells copied out of the rich-text editor (rich-text-table.ts
// tableCellsText): their words as plain text, a row per line and its cells
// apart by tabs, never a Markdown table of their own. In node, on a schema
// with the editor's node names (Milkdown's gfm table), the slices made the
// way a selection makes them.
import { Schema, type Node as ProseNode } from '@milkdown/kit/prose/model'
import { TextSelection } from '@milkdown/kit/prose/state'
import { describe, expect, it } from 'vitest'
import { tableCellsText } from '../src/components/app/rich-text-table'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    table: { group: 'block', content: 'table_header_row table_row+' },
    table_header_row: { content: 'table_header+' },
    table_row: { content: 'table_cell+' },
    table_header: { content: 'paragraph' },
    table_cell: { content: 'paragraph' },
  },
})

const line = (text: string) => schema.node('paragraph', null, text ? [schema.text(text)] : [])
const row = (type: 'table_header_row' | 'table_row', ...words: string[]) =>
  schema.node(type, null, words.map((text) => schema.node(type === 'table_row' ? 'table_cell' : 'table_header', null, [line(text)])))

// Before. | Part | Count | / | Top | 1 | / | Leg | 4 | After.
const doc = schema.node('doc', null, [
  line('Before.'),
  schema.node('table', null, [row('table_header_row', 'Part', 'Count'), row('table_row', 'Top', '1'), row('table_row', 'Leg', '4')]),
  line('After.'),
])

// Where a cell's words start: the nth paragraph holding `text`.
function startOf(text: string): number {
  let found = -1
  doc.descendants((node: ProseNode, pos: number) => {
    if (found === -1 && node.isTextblock && node.textContent === text) found = pos + 1
    return found === -1
  })
  return found
}

function copied(from: number, to: number): string | null {
  return tableCellsText(TextSelection.create(doc, from, to).content().content)
}

describe('tableCellsText', () => {
  it('a row: its cells apart by a tab', () => {
    expect(copied(startOf('Top'), startOf('1') + 1)).toBe('Top\t1')
  })

  it('rows: one per line', () => {
    expect(copied(startOf('Top'), startOf('4') + 1)).toBe('Top\t1\nLeg\t4')
  })

  it("a copy that runs on to the next row's start leaves its empty cells off", () => {
    expect(copied(startOf('Top'), startOf('Leg'))).toBe('Top\t1')
  })

  it('a whole table: the header row first', () => {
    const table = doc.child(1)
    expect(tableCellsText(schema.node('doc', null, [table]).content)).toBe('Part\tCount\nTop\t1\nLeg\t4')
  })

  it('one cell alone: its words', () => {
    expect(tableCellsText(doc.child(1).child(1).content.cut(0, doc.child(1).child(1).child(0).nodeSize))).toBe('Top')
  })

  // A selection's copy holds the blocks around it, open: words chosen in
  // one cell come as a table, one cell wide. Written as Markdown that was
  // `| words |` over `| --- |`.
  it('words chosen in one cell: those words', () => {
    expect(copied(startOf('Top') + 1, startOf('Top') + 3)).toBe('op')
  })

  it('is null for anything but table cells: the table with the text around it', () => {
    expect(copied(startOf('Before.'), startOf('After.') + 2)).toBeNull()
    expect(copied(startOf('Before.'), startOf('Before.') + 3)).toBeNull()
  })
})
