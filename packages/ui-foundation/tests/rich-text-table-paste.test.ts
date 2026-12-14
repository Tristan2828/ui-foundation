// Cells or a table pasted into a table (rich-text-table.ts pasteCells): they
// fill the cells from the caret, the table growing to fit, each pasted cell
// the kind its row holds. In node, on a schema with the editor's node names
// and table roles (Milkdown's gfm table, whose header row has a type of its
// own); e2e/rich-text-table-widths.spec.ts pastes in the real editor.
import { Fragment, Schema, Slice, type Node as ProseNode } from '@milkdown/kit/prose/model'
import { EditorState, TextSelection, type Transaction } from '@milkdown/kit/prose/state'
import type { EditorView } from '@milkdown/kit/prose/view'
import { describe, expect, it } from 'vitest'
import { CellSelection } from '@milkdown/kit/prose/tables'
import { pasteCells, pasteTextOverCells } from '../src/components/app/rich-text-table'

const cellAttrs = { alignment: { default: null }, colwidth: { default: null }, colspan: { default: 1 }, rowspan: { default: 1 } }
const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    table: { group: 'block', content: 'table_header_row table_row+', tableRole: 'table', isolating: true },
    table_header_row: { content: '(table_header)*', tableRole: 'row' },
    table_row: { content: '(table_cell)*', tableRole: 'row' },
    table_header: { content: 'paragraph', tableRole: 'header_cell', attrs: cellAttrs, isolating: true },
    table_cell: { content: 'paragraph', tableRole: 'cell', attrs: cellAttrs, isolating: true },
  },
})

const line = (text: string) => schema.node('paragraph', null, text ? [schema.text(text)] : [])
const row = (head: boolean, words: string[], attrs: Record<string, unknown> = {}) =>
  schema.node(head ? 'table_header_row' : 'table_row', null, words.map((text) => schema.node(head ? 'table_header' : 'table_cell', attrs, [line(text)])))
// A table of `rows` rows under its header, `columns` wide, its words `p` and their place.
function table(columns: number, rows: number, p: string, attrs: Record<string, unknown> = {}): ProseNode {
  const words = (r: string) => Array.from({ length: columns }, (_, c) => `${p}${r}${c}`)
  return schema.node('table', null, [row(true, words('h'), attrs), ...Array.from({ length: rows }, (_, r) => row(false, words(String(r)), attrs))])
}

// Where the line reading `words` starts.
function lineAt(doc: ProseNode, words: string): number {
  let pos = -1
  doc.descendants((node, offset) => {
    if (pos < 0 && node.isTextblock && node.textContent === words) pos = offset
    return pos < 0
  })
  return pos
}

// Pastes `slice` with the caret in the cell holding `at`, or over the cells
// from `at` to `to` when `to` is given; the document after.
function paste(doc: ProseNode, at: string, slice: Slice, to?: string): { handled: boolean; doc: ProseNode } {
  // A cell starts just before its line.
  const selection = to === undefined ? TextSelection.create(doc, lineAt(doc, at) + 1) : CellSelection.create(doc, lineAt(doc, at) - 1, lineAt(doc, to) - 1)
  const state = EditorState.create({ doc, selection })
  let after = state
  const view = { state, dispatch: (tr: Transaction) => (after = state.apply(tr)) } as unknown as EditorView
  const handled = pasteCells(view, slice)
  return { handled, doc: after.doc }
}

const grid = (node: ProseNode) => {
  const rows: string[][] = []
  node.forEach((r) => {
    const cells: string[] = []
    r.forEach((cell) => cells.push(`${cell.type.name === 'table_header' ? 'H:' : ''}${cell.textContent}`))
    rows.push(cells)
  })
  return rows
}

describe('a table pasted into a table cell', () => {
  it('fills the cells from a body cell, growing the table, every cell under the header row a body cell', () => {
    const { handled, doc } = paste(schema.node('doc', null, [table(2, 2, 'p')]), 'p00', new Slice(Fragment.from(table(3, 2, 'x')), 0, 0))
    expect(handled).toBe(true)
    expect(doc.check()).toBeUndefined()
    expect(grid(doc.firstChild!)).toEqual([
      ['H:ph0', 'H:ph1', 'H:'],
      ['xh0', 'xh1', 'xh2'],
      ['x00', 'x01', 'x02'],
      ['x10', 'x11', 'x12'],
    ])
  })

  it('from the header row: the pasted header row is its headers', () => {
    const { doc } = paste(schema.node('doc', null, [table(2, 1, 'p')]), 'ph1', new Slice(Fragment.from(table(2, 1, 'x')), 0, 0))
    expect(grid(doc.firstChild!)).toEqual([
      ['H:ph0', 'H:xh0', 'H:xh1'],
      ['p00', 'x00', 'x01'],
    ])
  })

  it('a pasted cell in a column the table had takes its alignment and width', () => {
    const into = table(2, 1, 'p', { alignment: 'right', colwidth: [200] })
    const { doc } = paste(schema.node('doc', null, [into]), 'p01', new Slice(Fragment.from(table(2, 1, 'x', { alignment: 'center', colwidth: [90] })), 0, 0))
    const body = doc.firstChild!.child(1)
    expect(body.child(1).attrs).toMatchObject({ alignment: 'right', colwidth: [200] })
    // The row the paste added too.
    expect(doc.firstChild!.child(2).child(1).attrs).toMatchObject({ alignment: 'right', colwidth: [200] })
    // The column the paste added keeps the pasted cell's.
    expect(body.child(2).attrs).toMatchObject({ alignment: 'center', colwidth: [90] })
  })

  it('words that are not cells are not this paste', () => {
    const { handled } = paste(schema.node('doc', null, [table(2, 1, 'p')]), 'p00', new Slice(Fragment.from(line('words')), 0, 0))
    expect(handled).toBe(false)
  })
})

// Words that aren't cells pasted over chosen cells fill each of them, as
// prosemirror-tables' paste does; over the header row, its cells stay headers.
describe('words pasted over chosen cells', () => {
  const words = (...lines: string[]) => new Slice(Fragment.fromArray(lines.map(line)), 1, 1)
  const into = () => schema.node('doc', null, [table(2, 2, 'p')])

  it('fill every chosen cell, from the header row down, the header row still headers', () => {
    const { handled, doc } = paste(into(), 'ph0', words('x'), 'p01')
    expect(handled).toBe(true)
    expect(doc.check()).toBeUndefined()
    expect(grid(doc.firstChild!)).toEqual([
      ['H:x', 'H:x'],
      ['x', 'x'],
      ['p10', 'p11'],
    ])
  })

  it('chosen from a body cell up into the header row', () => {
    const { doc } = paste(into(), 'p11', words('x'), 'ph1')
    expect(doc.check()).toBeUndefined()
    expect(grid(doc.firstChild!)).toEqual([
      ['H:ph0', 'H:x'],
      ['p00', 'x'],
      ['p10', 'x'],
    ])
  })

  it('in the header row alone', () => {
    const { doc } = paste(into(), 'ph0', words('x'), 'ph1')
    expect(grid(doc.firstChild!)).toEqual([
      ['H:x', 'H:x'],
      ['p00', 'p01'],
      ['p10', 'p11'],
    ])
  })

  it('a line with tabs in it goes in each cell as it is', () => {
    const { doc } = paste(into(), 'ph0', words('x\ty'), 'p00')
    expect(doc.check()).toBeUndefined()
    expect(grid(doc.firstChild!)).toEqual([
      ['H:x\ty', 'H:ph1'],
      ['x\ty', 'p01'],
      ['p10', 'p11'],
    ])
  })

  it('lines go in each cell as one line', () => {
    const { doc } = paste(into(), 'ph0', words('x', 'y'), 'p01')
    expect(doc.check()).toBeUndefined()
    expect(grid(doc.firstChild!)).toEqual([
      ['H:x y', 'H:x y'],
      ['x y', 'x y'],
      ['p10', 'p11'],
    ])
  })

  it('plain text over chosen cells: its lines one line in each of them', () => {
    const doc = into()
    const state = EditorState.create({ doc, selection: CellSelection.create(doc, lineAt(doc, 'ph0') - 1, lineAt(doc, 'p01') - 1) })
    let after = state
    const view = { state, dispatch: (tr: Transaction) => (after = state.apply(tr)) } as unknown as EditorView
    expect(pasteTextOverCells(view, 'x\r\n  y\n')).toBe(true)
    expect(grid(after.doc.firstChild!)).toEqual([
      ['H:x y', 'H:x y'],
      ['x y', 'x y'],
      ['p10', 'p11'],
    ])
  })

  it('plain text with the caret in a cell is not this paste', () => {
    const doc = into()
    const view = { state: EditorState.create({ doc, selection: TextSelection.create(doc, lineAt(doc, 'p00') + 1) }) } as unknown as EditorView
    expect(pasteTextOverCells(view, 'x')).toBe(false)
  })

  it('in body rows, body cells', () => {
    const { doc } = paste(into(), 'p00', words('x'), 'p11')
    expect(grid(doc.firstChild!)).toEqual([
      ['H:ph0', 'H:ph1'],
      ['x', 'x'],
      ['x', 'x'],
    ])
  })
})
