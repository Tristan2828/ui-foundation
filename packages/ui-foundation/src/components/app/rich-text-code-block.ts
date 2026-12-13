// Code blocks in the rich-text editor, coloured by their language as
// <Markdown> colours them (src/lib/code-highlight.ts): a decoration over
// each run of a block's text, as it's typed. The language is the block's
// `language`, the fence's (```python), typed or picked from its corner
// (CodeLanguagePicker, through the node view's slot in
// rich-text-node-views.ts); a block with none, or one not in the list,
// stays plain.
//
// The grammars load the first time a block with a language is in the
// text, and every block is coloured once they're here; until then, and in
// a note with no such block, nothing is loaded. Only the blocks an edit
// touched are coloured again, so typing elsewhere costs nothing.
//
// Shift+F10 (or the menu key) in a code block opens its language picker:
// its trigger is out of the tab order, since Tab in a block is the text's.
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { closeHistory } from '@milkdown/kit/prose/history'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView } from '@milkdown/kit/prose/view'
import { codeRuns, loadCodeHighlighter, loadedCodeHighlighter, SYNTAX_CLASS, type CodeHighlighter } from '@/lib/code-highlight'
import { codeLanguage } from '@/lib/code-languages'

/** Sent to a code block's frame to open its language picker (Shift+F10 in the block). */
export const CODE_LANGUAGE_EVENT = 'rich-text-code-language'

type CodeState = {
  decorations: DecorationSet
  /** A block wants colours the grammars haven't loaded for. */
  wanted: boolean
}

const codeKey = new PluginKey<CodeState>('codeHighlight')
// The meta a transaction carries once the grammars are here: every block coloured.
const LOADED = 'loaded'

const isCode = (node: ProseNode) => Boolean(node.type.spec.code)
const hasLanguage = (node: ProseNode) => codeLanguage(node.attrs.language as string | undefined) !== null

// One block's decorations, at `pos` (the block's own position).
function blockDecorations(highlighter: CodeHighlighter, node: ProseNode, pos: number): Decoration[] {
  const start = pos + 1
  return codeRuns(highlighter, node.attrs.language as string | undefined, node.textContent).map((run) =>
    Decoration.inline(start + run.from, start + run.to, { class: SYNTAX_CLASS[run.token] }),
  )
}

// Every textblock in the range (each container walked into), with its position.
function eachTextblock(doc: ProseNode, from: number, to: number, f: (node: ProseNode, pos: number) => void) {
  doc.nodesBetween(from, to, (node, pos) => {
    if (!node.isTextblock) return true
    f(node, pos)
    return false
  })
}

function build(doc: ProseNode): CodeState {
  const highlighter = loadedCodeHighlighter()
  const decorations: Decoration[] = []
  let wanted = false
  eachTextblock(doc, 0, doc.content.size, (node, pos) => {
    if (!isCode(node) || !hasLanguage(node)) return
    if (highlighter) decorations.push(...blockDecorations(highlighter, node, pos))
    else wanted = true
  })
  return { decorations: DecorationSet.create(doc, decorations), wanted }
}

// Where a transaction changed the document, in the new document's
// positions: each step's changed ranges, and the node a step set an
// attribute on (a block's language: a step with no range of its own).
function touched(tr: Transaction): [number, number][] {
  const ranges: [number, number][] = []
  tr.steps.forEach((step, index) => {
    const after = tr.mapping.slice(index + 1)
    step.getMap().forEach((_oldFrom, _oldTo, from, to) => ranges.push([after.map(from, -1), after.map(to, 1)]))
    const pos = (step as { pos?: unknown }).pos
    if (typeof pos === 'number') ranges.push([after.map(pos, -1), after.map(pos, 1)])
  })
  // A step at a block's edge reaches into the block beside it.
  const size = tr.doc.content.size
  return ranges.map(([from, to]) => [Math.max(0, from - 1), Math.min(size, to + 1)])
}

function apply(tr: Transaction, value: CodeState, state: EditorState): CodeState {
  if (tr.getMeta(codeKey) === LOADED) return build(state.doc)
  if (!tr.docChanged) return value
  const highlighter = loadedCodeHighlighter()
  let decorations = value.decorations.map(tr.mapping, tr.doc)
  let wanted = value.wanted
  const done = new Set<number>()
  for (const [from, to] of touched(tr)) {
    eachTextblock(tr.doc, from, to, (node, pos) => {
      if (done.has(pos)) return
      done.add(pos)
      const old = decorations.find(pos, pos + node.nodeSize)
      if (old.length > 0) decorations = decorations.remove(old)
      if (!isCode(node) || !hasLanguage(node)) return
      if (highlighter) decorations = decorations.add(tr.doc, blockDecorations(highlighter, node, pos))
      else wanted = true
    })
  }
  return { decorations, wanted }
}

/** The code block the caret is in: its position, or null. */
export function codeBlockAt(state: EditorState): number | null {
  const { $from } = state.selection
  return isCode($from.parent) && $from.depth > 0 ? $from.before() : null
}

/** The editor's plugin: code blocks' colours, loading the grammars when one needs them, and Shift+F10's picker. */
export function codeHighlightPlugin(): Plugin<CodeState> {
  return new Plugin<CodeState>({
    key: codeKey,
    state: {
      init: (_config, state) => build(state.doc),
      apply: (tr, value, _old, state) => apply(tr, value, state),
    },
    view: (view) => {
      let asked = false
      const ask = (current: EditorView) => {
        if (asked || !codeKey.getState(current.state)?.wanted) return
        asked = true
        loadCodeHighlighter().then(
          () => {
            if (!current.isDestroyed) current.dispatch(current.state.tr.setMeta(codeKey, LOADED).setMeta('addToHistory', false))
          },
          // Plain until the next block asks again.
          () => {
            asked = false
          },
        )
      }
      ask(view)
      return { update: (current) => ask(current) }
    },
    props: {
      decorations: (state) => codeKey.getState(state)?.decorations,
      handleKeyDown: (view, event) => {
        const menuKey = (event.key === 'F10' && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey) || event.key === 'ContextMenu'
        if (!menuKey || !view.editable) return false
        const pos = codeBlockAt(view.state)
        const frame = pos === null ? null : view.nodeDOM(pos)
        if (!(frame instanceof HTMLElement) || frame.dataset.slot !== 'code-block') return false
        event.preventDefault()
        frame.dispatchEvent(new CustomEvent(CODE_LANGUAGE_EVENT))
        return true
      },
    },
  })
}

/**
 * Sets the code block at `pos` to `language` (`''`: plain text), written
 * to its fence: one step to undo, never joined to the typing before it.
 */
export function setCodeLanguage(view: EditorView, pos: number | undefined, language: string): boolean {
  const node = pos === undefined ? null : view.state.doc.nodeAt(pos)
  if (pos === undefined || !node || !isCode(node) || node.attrs.language === language) return false
  view.dispatch(closeHistory(view.state.tr).setNodeAttribute(pos, 'language', language))
  return true
}
