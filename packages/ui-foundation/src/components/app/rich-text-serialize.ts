// A long note's Markdown without serializing all of it after every edit.
//
// The editor's serializer turns the whole document into Markdown, and on a
// note of 157,000 characters that is about 110 ms each pause after typing.
// An edit changes one or two of the document's top-level blocks, and
// ProseMirror keeps every other block the same object. So the document is
// cut into runs of blocks, each run's Markdown is kept (by its blocks), and
// only a run with a changed block is serialized again.
//
// A cut goes only where the Markdown on either side can't depend on the
// other: between two paragraphs or headings, each with words and not
// ending in a hard break. mdast-util-to-markdown joins those with a blank
// line ("\n\n", its join rules for a document's own children), and starts
// the block after one with nothing carried over (its one piece of state
// between blocks, the last list's bullet, is cleared by any block that
// isn't a list). A run's Markdown is what the serializer writes for a
// document of just that run, so a run before a cut ends in the one "\n" the
// serializer adds; joined, the runs are the whole document's Markdown.
//
// That isn't taken on trust: each editor checks it once against the whole
// document's Markdown (`check`), and serializes whole until it has, and
// for good if they ever differ. The check needs the runs' Markdown, which
// the editor works out a little at a time when the page is idle (`warm`);
// a pause that finds all but a few runs known checks there and then, the
// few serialized on the spot. So a note that changed a lot since it
// opened (a new note pasted into) is checked by the pause after the warm.
import { Fragment, type Node as ProseNode } from '@milkdown/kit/prose/model'

const CUTTABLE = new Set(['paragraph', 'heading'])

// Runs a pause may serialize on the spot to check: typing between the warm
// and the pause changes a few.
const FEW = 16

// A block a cut may go after or before.
function cuttable(node: ProseNode): boolean {
  return CUTTABLE.has(node.type.name) && node.textContent.trim() !== '' && node.lastChild?.type.name !== 'hardbreak'
}

/** The document's top-level blocks, in runs cut between two cuttable blocks. */
export function runsOf(doc: ProseNode): ProseNode[][] {
  const runs: ProseNode[][] = []
  let run: ProseNode[] = []
  doc.forEach((node, _offset, index) => {
    if (run.length > 0 && cuttable(doc.child(index - 1)) && cuttable(node)) {
      runs.push(run)
      run = []
    }
    run.push(node)
  })
  if (run.length > 0) runs.push(run)
  return runs
}

export type RunSerializer = {
  /** The document's Markdown: from its runs once checked, else serialized whole. */
  markdown(doc: ProseNode): string
  /** Serializes runs not yet known for about `budget` ms; true once every run of `doc` is known. */
  warm(doc: ProseNode, budget: number): boolean
  /** Compares the runs, joined, with `whole` (the document's Markdown serialized whole). */
  check(doc: ProseNode, whole: string): void
  /** Whether the runs are used: 'unchecked', 'trusted', or 'whole' (they differed once). */
  state(): 'unchecked' | 'trusted' | 'whole'
}

export function createRunSerializer(serialize: (doc: ProseNode) => string): RunSerializer {
  // Each run's Markdown, by its first block (and the blocks after it).
  const known = new WeakMap<ProseNode, { nodes: readonly ProseNode[]; text: string }>()
  let state: 'unchecked' | 'trusted' | 'whole' = 'unchecked'

  const cached = (nodes: readonly ProseNode[]) => {
    const hit = known.get(nodes[0])
    return hit && hit.nodes.length === nodes.length && hit.nodes.every((node, index) => node === nodes[index]) ? hit.text : undefined
  }
  const runText = (doc: ProseNode, nodes: readonly ProseNode[]) => {
    const hit = cached(nodes)
    if (hit !== undefined) return hit
    const text = serialize(doc.type.create(doc.attrs, Fragment.fromArray([...nodes])))
    known.set(nodes[0], { nodes, text })
    return text
  }
  // The runs joined, or null when a run doesn't end as a cut needs (then
  // the document is serialized whole).
  const joined = (doc: ProseNode, runs: ProseNode[][]): string | null => {
    let out = ''
    for (let index = 0; index < runs.length; index++) {
      const text = runText(doc, runs[index])
      if (index === runs.length - 1) return out + text
      // The serializer's own final newline, after a line that isn't one
      // (or a hard break's backslash or spaces).
      if (!/[^\n\\ ]\n$/.test(text)) return null
      out += text.slice(0, -1) + '\n\n'
    }
    return out
  }

  const check = (doc: ProseNode, whole: string) => {
    if (state !== 'unchecked') return
    const runs = runsOf(doc)
    if (runs.length < 2) return
    state = joined(doc, runs) === whole ? 'trusted' : 'whole'
  }

  return {
    markdown(doc) {
      const runs = runsOf(doc)
      if (state === 'trusted' && runs.length >= 2) {
        const out = joined(doc, runs)
        if (out !== null) return out
      }
      const whole = serialize(doc)
      // Checked here once all but a few runs are known (warm): the few
      // serialized now, then the joining.
      if (state === 'unchecked' && runs.length >= 2 && runs.filter((run) => cached(run) === undefined).length <= FEW) check(doc, whole)
      return whole
    },
    warm(doc, budget) {
      const until = performance.now() + budget
      for (const run of runsOf(doc)) {
        if (cached(run) !== undefined) continue
        if (performance.now() > until) return false
        runText(doc, run)
      }
      return true
    },
    check,
    state: () => state,
  }
}
