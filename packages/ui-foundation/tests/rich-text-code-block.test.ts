// The editor's code colours (rich-text-code-block.ts): decorations over
// each run of a block with a language, only the blocks an edit touched
// coloured again, the grammars asked for only when a block needs them,
// and a language set as one undo step. In node, on a schema with the
// editor's node names, through a stand-in view. In the real editor:
// e2e/rich-text-code.spec.ts.
import { Schema, type Node as ProseNode } from '@milkdown/kit/prose/model'
import { history, undo } from '@milkdown/kit/prose/history'
import { EditorState, TextSelection, type Transaction } from '@milkdown/kit/prose/state'
import type { DecorationSet, EditorView } from '@milkdown/kit/prose/view'
import { beforeAll, describe, expect, it, vi } from 'vitest'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    code_block: { group: 'block', content: 'text*', marks: '', code: true, attrs: { language: { default: '' } } },
    blockquote: { group: 'block', content: 'block+' },
    text: {},
  },
})

const para = (text: string) => schema.node('paragraph', null, text ? [schema.text(text)] : [])
const code = (language: string, text: string) => schema.node('code_block', { language }, text ? [schema.text(text)] : [])

type Module = typeof import('../src/components/app/rich-text-code-block')
type Highlight = typeof import('../src/lib/code-highlight')

// A view's stand-in: its state, dispatch, and the plugin's view hook run.
function standIn(plugin: ReturnType<Module['codeHighlightPlugin']>, doc: ProseNode) {
  const target = {
    state: EditorState.create({ doc, plugins: [history(), plugin] }),
    isDestroyed: false,
    dispatch(tr: Transaction) {
      target.state = target.state.apply(tr)
      hook.update?.(target as unknown as EditorView, target.state)
    },
  }
  const hook = plugin.spec.view!(target as unknown as EditorView)
  return target
}

const decorationsOf = (plugin: ReturnType<Module['codeHighlightPlugin']>, state: EditorState) =>
  (plugin.props.decorations!.call(plugin, state) as DecorationSet).find()
// Each decoration as its words and class.
const coloured = (plugin: ReturnType<Module['codeHighlightPlugin']>, state: EditorState) =>
  decorationsOf(plugin, state)
    .map((one) => [state.doc.textBetween(one.from, one.to), (one as unknown as { type: { attrs: { class: string } } }).type.attrs.class])
    .sort()

describe('before the grammars are here', () => {
  it('asks for them only once a block with a language is in the text', async () => {
    vi.resetModules()
    const highlight: Highlight = await import('../src/lib/code-highlight')
    const { codeHighlightPlugin }: Module = await import('../src/components/app/rich-text-code-block')
    const plugin = codeHighlightPlugin()
    const view = standIn(plugin, schema.node('doc', null, [para('Notes'), code('', 'def f(): pass'), code('brainfreeze', 'def g(): pass')]))
    expect(highlight.loadedCodeHighlighter()).toBeNull()
    expect(decorationsOf(plugin, view.state)).toEqual([])
    // Typing a language makes one that needs them.
    view.dispatch(view.state.tr.setNodeAttribute(7, 'language', 'python'))
    await vi.waitFor(() => expect(coloured(plugin, view.state).length).toBeGreaterThan(0), { timeout: 4_000 })
    expect(highlight.loadedCodeHighlighter()).not.toBeNull()
    // The grammars' arrival isn't an edit to undo.
    undo(view.state, view.dispatch)
    expect(view.state.doc.child(1).attrs.language).toBe('')
  })
})

describe('with the grammars here', () => {
  let mod: Module
  beforeAll(async () => {
    vi.resetModules()
    mod = await import('../src/components/app/rich-text-code-block')
    await (await import('../src/lib/code-highlight')).loadCodeHighlighter()
  })

  const doc = () =>
    schema.node('doc', null, [
      para('Intro'),
      code('py', 'def f():\n    return 1'),
      schema.node('blockquote', null, [code('js', 'let a = "x"')]),
      code('', 'def plain(): pass'),
    ])

  it('colours each block with a language, in a quote too, and leaves the plain one', () => {
    const plugin = mod.codeHighlightPlugin()
    const view = standIn(plugin, doc())
    expect(coloured(plugin, view.state)).toEqual(
      [
        ['def', 'text-syntax-keyword'],
        ['f', 'text-syntax-function'],
        ['return', 'text-syntax-keyword'],
        ['1', 'text-syntax-number'],
        ['let', 'text-syntax-keyword'],
        ['"x"', 'text-syntax-string'],
      ].sort(),
    )
  })

  it('colours a block again as it is typed in, and leaves the others as they were', () => {
    const plugin = mod.codeHighlightPlugin()
    const view = standIn(plugin, doc())
    const quoted = decorationsOf(plugin, view.state).filter((one) => view.state.doc.textBetween(one.from, one.to) === '"x"')
    // A comment typed at the end of the Python block.
    const end = view.state.doc.child(0).nodeSize + view.state.doc.child(1).nodeSize - 1
    view.dispatch(view.state.tr.insertText('  # done', end))
    expect(coloured(plugin, view.state)).toContainEqual(['# done', 'text-syntax-comment italic'])
    // The quote's block wasn't coloured again: the same decoration, moved.
    const after = decorationsOf(plugin, view.state).filter((one) => view.state.doc.textBetween(one.from, one.to) === '"x"')
    expect(after).toHaveLength(1)
    expect(after[0].spec).toBe(quoted[0].spec)
  })

  it('drops the colours of a block turned into a paragraph, and of one deleted', () => {
    const plugin = mod.codeHighlightPlugin()
    const view = standIn(plugin, doc())
    const at = view.state.doc.child(0).nodeSize
    view.dispatch(view.state.tr.setBlockType(at + 1, at + 1, schema.nodes.paragraph))
    expect(coloured(plugin, view.state).map(([word]) => word)).toEqual(['"x"', 'let'])
    const quote = view.state.doc.child(0).nodeSize + view.state.doc.child(1).nodeSize
    view.dispatch(view.state.tr.delete(quote, quote + view.state.doc.child(2).nodeSize))
    expect(coloured(plugin, view.state)).toEqual([])
  })

  it('sets a language as one step to undo, recoloured each way', () => {
    const plugin = mod.codeHighlightPlugin()
    const view = standIn(plugin, doc())
    const plain = view.state.doc.content.size - view.state.doc.lastChild!.nodeSize
    // Typing just before, in the same block: a step of its own.
    const end = plain + view.state.doc.lastChild!.nodeSize - 1
    const typed = view.state.tr.insertText('  # x', end)
    view.dispatch(typed.setSelection(TextSelection.create(typed.doc, end + 5)))
    expect(mod.setCodeLanguage(view as unknown as EditorView, plain, 'python')).toBe(true)
    expect(view.state.doc.lastChild!.attrs.language).toBe('python')
    expect(coloured(plugin, view.state)).toContainEqual(['plain', 'text-syntax-function'])
    undo(view.state, view.dispatch)
    expect(view.state.doc.lastChild!.attrs.language).toBe('')
    expect(view.state.doc.lastChild!.textContent).toBe('def plain(): pass  # x')
    expect(coloured(plugin, view.state)).not.toContainEqual(['plain', 'text-syntax-function'])
  })

  it('sets nothing on a block that already has the language, or on what is not a code block', () => {
    const plugin = mod.codeHighlightPlugin()
    const view = standIn(plugin, doc())
    const python = view.state.doc.child(0).nodeSize
    expect(mod.setCodeLanguage(view as unknown as EditorView, python, 'py')).toBe(false)
    expect(mod.setCodeLanguage(view as unknown as EditorView, 0, 'python')).toBe(false)
    expect(mod.setCodeLanguage(view as unknown as EditorView, undefined, 'python')).toBe(false)
  })
})
