// A selected image's description (rich-text-image-select.ts): which
// selection is an image, and the description set on it as one step that
// one undo takes back, the image still selected. In node, on a schema with
// the editor's node names, through a stand-in view. What it saves as
// Markdown is e2e/rich-text-editor.spec.ts "image descriptions".
import { Schema } from '@milkdown/kit/prose/model'
import { history, undo } from '@milkdown/kit/prose/history'
import { EditorState, NodeSelection, TextSelection, type Transaction } from '@milkdown/kit/prose/state'
import { describe, expect, it } from 'vitest'
import { selectedImage, setImageDescription, setImageWidth } from '../src/components/app/rich-text-image-select'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'inline*' },
    text: { group: 'inline' },
    image: { group: 'inline', inline: true, atom: true, attrs: { src: { default: '' }, alt: { default: '' }, title: { default: '' }, width: { default: null } } },
  },
})

// "A " then the image (at 3), then " B".
function view(alt: string) {
  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, [schema.text('A '), schema.node('image', { src: '/a.png', alt, title: 'T' }), schema.text(' B')]),
  ])
  const target = {
    state: EditorState.create({ doc, plugins: [history()], selection: NodeSelection.create(doc, 3) }),
    dispatch(tr: Transaction) {
      target.state = target.state.apply(tr)
    },
  }
  return target
}

const image = (target: ReturnType<typeof view>) => target.state.doc.nodeAt(3)!

describe('selectedImage', () => {
  it('is the image a node selection is, with its description', () => {
    expect(selectedImage(view('A chart').state)).toEqual({ pos: 3, alt: 'A chart', width: null })
    expect(selectedImage(view('').state)).toEqual({ pos: 3, alt: '', width: null })
  })

  it('is nothing for a caret or selected words', () => {
    const target = view('A chart')
    target.dispatch(target.state.tr.setSelection(TextSelection.create(target.state.doc, 2)))
    expect(selectedImage(target.state)).toBeNull()
    target.dispatch(target.state.tr.setSelection(TextSelection.create(target.state.doc, 1, 6)))
    expect(selectedImage(target.state)).toBeNull()
  })
})

describe('setImageDescription', () => {
  it('sets the description, the image (its address and title) otherwise kept and still selected', () => {
    const target = view('')
    expect(setImageDescription(target, 3, 'A desk by a window')).toBe(true)
    expect(image(target).attrs).toEqual({ src: '/a.png', alt: 'A desk by a window', title: 'T', width: null })
    expect(selectedImage(target.state)).toEqual({ pos: 3, alt: 'A desk by a window', width: null })
  })

  it('is one undo step', () => {
    const target = view('Old')
    setImageDescription(target, 3, 'New')
    undo(target.state, target.dispatch)
    expect(image(target).attrs.alt).toBe('Old')
  })

  it('trims the description to one line; empty takes it off', () => {
    const target = view('Old')
    setImageDescription(target, 3, '  Two\n lines  ')
    expect(image(target).attrs.alt).toBe('Two lines')
    setImageDescription(target, 3, '   ')
    expect(image(target).attrs.alt).toBe('')
  })

  it('changes nothing for the same description, or where no image is', () => {
    const target = view('Same')
    const before = target.state
    expect(setImageDescription(target, 3, 'Same')).toBe(true)
    expect(target.state).toBe(before)
    expect(setImageDescription(target, 1, 'x')).toBe(false)
    expect(target.state).toBe(before)
  })
})

describe('setImageWidth', () => {
  it('sets the width in one step that one undo takes back, apart from the typing before it, the image still selected', () => {
    const target = view('A chart')
    target.dispatch(target.state.tr.insertText('x', 1))
    setImageWidth(target, 4, 480)
    expect(target.state.doc.nodeAt(4)!.attrs.width).toBe(480)
    expect(selectedImage(target.state)).toEqual({ pos: 4, alt: 'A chart', width: 480 })
    undo(target.state, target.dispatch)
    expect(target.state.doc.nodeAt(4)!.attrs.width).toBeNull()
    expect(target.state.doc.textContent).toContain('x')
  })

  it('null puts it back to its own size; the same width, or no image there, changes nothing', () => {
    const target = view('A chart')
    setImageWidth(target, 3, 240)
    setImageWidth(target, 3, null)
    expect(image(target).attrs.width).toBeNull()
    const before = target.state
    expect(setImageWidth(target, 3, null)).toBe(true)
    expect(target.state).toBe(before)
    expect(setImageWidth(target, 1, 240)).toBe(false)
  })
})
