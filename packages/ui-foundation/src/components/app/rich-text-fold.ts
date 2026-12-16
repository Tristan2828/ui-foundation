// Folding in the rich-text editor (`foldKey`): the same sections as
// <Markdown>'s (src/lib/markdown-fold.ts), hidden with decorations, so
// the document, and the Markdown saved, never change.
//
// - Each top-level heading's node view has a fold button before it
//   (headingView, rich-text-heading-view.ts); a node decoration tells it its
//   fold id and state.
// - The blocks a folded heading covers get `hidden="until-found"`: the
//   browser's find in page still reaches them, and, where the browser has
//   it, shows the block with a `beforematch`, which opens the headings
//   folding it (Safari treats it as plain `hidden`: unfound).
// - The caret put inside a folded section (an undo there, a jump) opens
//   it: what's being edited always shows. The arrow keys pass over a
//   folded section, as the browser passes over hidden text.
// - Ctrl/Cmd+Alt+[ folds the section the caret is in, the caret going to
//   the end of its heading; Ctrl/Cmd+Alt+] opens the heading the caret is
//   on. NotesOutline does the rest from the keyboard.
//
// What's folded lives outside the editor (src/hooks/fold-store.ts, shared
// with NotesOutline and <Markdown>): a change there comes in as a
// transaction with this plugin's meta, and every change made here goes
// out through `onChange`. The plan's headings go out through `onHeadings`
// (NotesOutline lists them): once when the editor is up, then a frame
// after an edit that changes them, never for typing in a paragraph.
import type { Node as ProseNode } from '@milkdown/kit/prose/model'
import { Plugin, PluginKey, TextSelection, type EditorState } from '@milkdown/kit/prose/state'
import { Decoration, DecorationSet, type EditorView } from '@milkdown/kit/prose/view'
import { foldPlan, openAt, toggleFold, type FoldHeading, type FoldHeadingInput, type FoldPlan } from '@/lib/markdown-fold'

/** What a heading's node view hears of its fold, through its node decoration's spec. */
export type FoldSpec = { id: string; label: string; foldable: boolean; folded: boolean }

type FoldState = { folded: ReadonlySet<string>; plan: FoldPlan; decorations: DecorationSet }

export const foldPluginKey = new PluginKey<FoldState>('fold')

/** The fold plan of a document's top-level blocks. */
export function docFoldPlan(doc: ProseNode, folded?: ReadonlySet<string>): FoldPlan {
  const blocks: (FoldHeadingInput | null)[] = []
  doc.forEach((node) =>
    blocks.push(node.type.name === 'heading' ? { level: Number(node.attrs.level), text: node.textContent, toggle: Boolean(node.attrs.toggle) } : null),
  )
  return foldPlan(blocks, folded)
}

function build(doc: ProseNode, folded: ReadonlySet<string>): FoldState {
  const plan = docFoldPlan(doc, folded)
  const headings = new Map(plan.headings.map((heading) => [heading.index, heading]))
  const decorations: Decoration[] = []
  doc.forEach((node, offset, index) => {
    const heading = headings.get(index)
    const attrs: Record<string, string> = {}
    if (plan.hidden.has(index)) attrs.hidden = 'until-found'
    if (heading) {
      const spec: FoldSpec = {
        id: heading.id,
        label: heading.text,
        foldable: heading.foldable,
        folded: heading.foldable && folded.has(heading.id),
      }
      decorations.push(Decoration.node(offset, offset + node.nodeSize, attrs, { fold: spec }))
    } else if (attrs.hidden !== undefined) {
      decorations.push(Decoration.node(offset, offset + node.nodeSize, attrs))
    }
  })
  return { folded, plan, decorations: DecorationSet.create(doc, decorations) }
}

/** A heading node view's fold, from the decorations ProseMirror gives it. */
export function foldSpecOf(decorations: readonly Decoration[]): FoldSpec | null {
  for (const decoration of decorations) {
    const spec = (decoration.spec as { fold?: FoldSpec }).fold
    if (spec) return spec
  }
  return null
}

/** A transaction that sets what's folded, from outside the editor. */
export function setFolds(state: EditorState, folded: ReadonlySet<string>) {
  return state.tr.setMeta(foldPluginKey, folded).setMeta('addToHistory', false)
}

// The innermost foldable heading whose section (or heading) holds the
// top-level block at `index`.
function headingAround(plan: FoldPlan, index: number) {
  let found: FoldPlan['headings'][number] | undefined
  for (const heading of plan.headings) {
    if (heading.foldable && heading.index <= index && index < heading.end) found = heading
  }
  return found
}

// The caret at the end of the top-level block at `index` (a heading).
function caretToEnd(state: EditorState, index: number, scroll = true) {
  let end = 0
  state.doc.forEach((node, offset, at) => {
    if (at === index) end = offset + node.nodeSize - 1
  })
  const tr = state.tr.setSelection(TextSelection.create(state.doc, end))
  return scroll ? tr.scrollIntoView() : tr
}

/**
 * The caret to the end of the heading `id`'s line (NotesOutline's jump),
 * as a transaction kept out of the undo history; `null` when the text has
 * no such heading. Not scrolled: the outline brings the heading into view.
 */
export function caretToHeading(state: EditorState, id: string) {
  const heading = foldPluginKey.getState(state)?.plan.headings.find((one) => one.id === id)
  return heading ? caretToEnd(state, heading.index, false).setMeta('addToHistory', false) : null
}

/**
 * Where the text that shows ends: the document's end, or, when its last
 * blocks are folded away, the end of the outermost heading folding them
 * (a caret put past it would open the section).
 */
export function shownEnd(state: EditorState): number {
  const fold = foldPluginKey.getState(state)
  const last = state.doc.childCount - 1
  if (!fold || !fold.plan.hidden.has(last)) return state.doc.content.size
  const outer = fold.plan.headings.find((heading) => heading.foldable && fold.folded.has(heading.id) && heading.index < last && last < heading.end)
  if (!outer) return state.doc.content.size
  let end = state.doc.content.size
  state.doc.forEach((node, offset, index) => {
    if (index === outer.index) end = offset + node.nodeSize - 1
  })
  return end
}

/** The same headings: each with the same id, words, level, kind, place and parents. */
export function sameHeadings(a: readonly FoldHeading[], b: readonly FoldHeading[]): boolean {
  if (a === b) return true
  if (a.length !== b.length) return false
  return a.every((one, at) => {
    const other = b[at]
    return (
      one.id === other.id &&
      one.level === other.level &&
      one.text === other.text &&
      one.toggle === other.toggle &&
      one.foldable === other.foldable &&
      one.index === other.index &&
      one.end === other.end &&
      one.parents.length === other.parents.length &&
      one.parents.every((id, i) => id === other.parents[i])
    )
  })
}

export function foldPlugin(options: {
  initial: ReadonlySet<string>
  onChange: (folded: ReadonlySet<string>) => void
  onHeadings?: (headings: readonly FoldHeading[]) => void
}) {
  return new Plugin<FoldState>({
    key: foldPluginKey,
    state: {
      init: (_config, state) => build(state.doc, options.initial),
      apply: (tr, value, _old, state) => {
        const next = tr.getMeta(foldPluginKey) as ReadonlySet<string> | undefined
        if (!next && !tr.docChanged) return value
        return build(state.doc, next ?? value.folded)
      },
    },
    props: {
      decorations: (state) => foldPluginKey.getState(state)?.decorations,
      handleKeyDown: (view, event) => {
        const mod = event.metaKey || event.ctrlKey
        if (!mod || !event.altKey || event.shiftKey) return false
        if (event.code !== 'BracketLeft' && event.code !== 'BracketRight') return false
        const fold = foldPluginKey.getState(view.state)
        if (!fold) return false
        const index = view.state.selection.$from.index(0)
        event.preventDefault()
        if (event.code === 'BracketLeft') {
          const heading = headingAround(fold.plan, index)
          if (!heading || fold.folded.has(heading.id)) return true
          // The caret to the end of the heading, which stays in sight.
          view.dispatch(caretToEnd(view.state, heading.index))
          options.onChange(toggleFold(fold.folded, heading.id))
          return true
        }
        const heading = fold.plan.headings.find((one) => one.index === index)
        if (heading && fold.folded.has(heading.id)) options.onChange(toggleFold(fold.folded, heading.id))
        return true
      },
    },
    view: (editorView) => {
      // The headings last sent, and the frame that sends the next.
      let sent = foldPluginKey.getState(editorView.state)?.plan.headings ?? []
      let frame = 0
      options.onHeadings?.(sent)
      // Find in page reached folded text: the headings folding its block
      // open, before the browser shows it, so the two never disagree.
      const onMatch = (event: Event) => {
        const fold = foldPluginKey.getState(editorView.state)
        if (!fold) return
        let found = -1
        editorView.state.doc.forEach((_node, offset, index) => {
          if (editorView.nodeDOM(offset) === event.target) found = index
        })
        if (found >= 0 && fold.plan.hidden.has(found)) options.onChange(openAt(fold.plan, fold.folded, found))
      }
      editorView.dom.addEventListener('beforematch', onMatch)
      const sendHeadings = (view: EditorView) => {
        frame = 0
        const headings = foldPluginKey.getState(view.state)?.plan.headings
        if (!headings || sameHeadings(headings, sent)) return
        sent = headings
        options.onHeadings?.(headings)
      }
      return {
        destroy: () => {
          cancelAnimationFrame(frame)
          editorView.dom.removeEventListener('beforematch', onMatch)
        },
        update: (view: EditorView, previous: EditorState) => {
          const fold = foldPluginKey.getState(view.state)
          if (!fold) return
          // A doc change rebuilds the plan: its headings go out a frame on, if they changed.
          if (options.onHeadings && frame === 0 && fold.plan !== foldPluginKey.getState(previous)?.plan) {
            frame = requestAnimationFrame(() => sendHeadings(view))
          }
          const index = view.state.selection.$from.index(0)
          if (!fold.plan.hidden.has(index)) return
          // Folded around the caret (a fold button, the outline): the caret
          // goes to the end of the heading that folded, which shows.
          if (fold.folded !== foldPluginKey.getState(previous)?.folded && view.state.selection.eq(previous.selection)) {
            const outer = fold.plan.headings.find(
              (heading) => fold.folded.has(heading.id) && heading.foldable && heading.index < index && index < heading.end,
            )
            if (outer) queueMicrotask(() => view.dispatch(caretToEnd(view.state, outer.index)))
            return
          }
          // The caret put in a folded section: open it (after this update,
          // as the change comes back in a transaction of its own).
          const opened = openAt(fold.plan, fold.folded, index)
          queueMicrotask(() => options.onChange(opened))
        },
      }
    },
  })
}
