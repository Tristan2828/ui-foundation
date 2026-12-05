// The editor's run serializer (rich-text-serialize.ts) with a stand-in
// whole-document serializer: cut only between paragraphs and headings,
// each run's Markdown kept by its blocks, used only once checked against
// the whole serialization, and never when that differs. A pause checks it
// there and then once all but a few runs are known: a note that changed a
// lot since it opened (a new note pasted into) gets checked.
import { Fragment, Schema, type Node as ProseNode } from '@milkdown/kit/prose/model'
import { describe, expect, it } from 'vitest'
import { createRunSerializer, runsOf } from '../src/components/app/rich-text-serialize'

const schema = new Schema({
  nodes: {
    doc: { content: 'block+' },
    paragraph: { group: 'block', content: 'text*' },
    heading: { group: 'block', content: 'text*' },
    bullet_list: { group: 'block', content: 'text*' },
    text: {},
  },
})

const block = (type: 'paragraph' | 'heading' | 'bullet_list', text: string) => schema.node(type, null, text ? [schema.text(text)] : [])
// A note of short sections: a heading, a line, a list.
const note = (sections: number) =>
  schema.node(
    'doc',
    null,
    Array.from({ length: sections }, (_, i) => [block('heading', `Section ${i}`), block('paragraph', `Line ${i}`), block('bullet_list', 'one')]).flat(),
  )

// The note with words typed into its last line: every other block the same
// object, as ProseMirror keeps them.
function typedInto(doc: ProseNode, typed: string): ProseNode {
  const nodes: ProseNode[] = []
  doc.forEach((node) => nodes.push(node))
  const at = nodes.length - 2
  nodes[at] = block('paragraph', nodes[at].textContent + typed)
  return doc.copy(Fragment.fromArray(nodes))
}

// What a serializer writes, blocks joined by a blank line; counts its calls.
function stand(): { serialize: (doc: ProseNode) => string; calls: () => number } {
  let calls = 0
  const serialize = (doc: ProseNode) => {
    calls++
    const out: string[] = []
    doc.forEach((node) => out.push(node.type.name === 'heading' ? `## ${node.textContent}` : node.type.name === 'bullet_list' ? `- ${node.textContent}` : node.textContent))
    return out.join('\n\n') + '\n'
  }
  return { serialize, calls: () => calls }
}

describe('runsOf', () => {
  it('cuts only between two paragraphs or headings with words', () => {
    const runs = runsOf(note(3))
    // Heading | line, list, heading | line, list, heading | line, list.
    expect(runs.map((run) => run.map((node) => node.type.name[0]).join(''))).toEqual(['h', 'pbh', 'pbh', 'pb'])
  })

  it('no cut at an empty paragraph', () => {
    const doc = schema.node('doc', null, [block('heading', 'A'), block('paragraph', ''), block('paragraph', 'B')])
    expect(runsOf(doc)).toHaveLength(1)
  })
})

describe('createRunSerializer', () => {
  it('serializes whole until checked, then a pause re-serializes only the run it changed', () => {
    const { serialize, calls } = stand()
    const runs = createRunSerializer(serialize)
    const opened = note(40)
    expect(runs.markdown(opened)).toBe(serialize(opened))
    expect(runs.state()).toBe('unchecked')
    // Warmed (as at idle after opening), then checked against the whole.
    expect(runs.warm(opened, 1000)).toBe(true)
    runs.check(opened, serialize(opened))
    expect(runs.state()).toBe('trusted')
    const before = calls()
    const typed = typedInto(opened, ' typed')
    expect(runs.markdown(typed)).toBe(serialize(typed))
    // One run serialized again (the last), then the check's whole one.
    expect(calls() - before).toBe(2)
  })

  it('a note changed since it opened (pasted into) is checked by a pause once its runs are warm', () => {
    const { serialize } = stand()
    const runs = createRunSerializer(serialize)
    // Opened empty: one run, nothing to check.
    const empty = schema.node('doc', null, [block('paragraph', '')])
    runs.check(empty, serialize(empty))
    expect(runs.state()).toBe('unchecked')
    // Pasted: a pause with every run new serializes whole, still unchecked.
    const pasted = note(40)
    runs.markdown(pasted)
    expect(runs.state()).toBe('unchecked')
    // Warmed at idle, then a key changes one run: the next pause checks.
    runs.warm(pasted, 1000)
    runs.markdown(typedInto(pasted, ' x'))
    expect(runs.state()).toBe('trusted')
  })

  it('never uses the runs when they differ from the whole serialization', () => {
    // A serializer whose output depends on the whole (a count at the end).
    const whole = (doc: ProseNode) => `${doc.childCount} blocks\n`
    const runs = createRunSerializer(whole)
    const doc = note(10)
    runs.warm(doc, 1000)
    runs.check(doc, whole(doc))
    expect(runs.state()).toBe('whole')
    expect(runs.markdown(typedInto(doc, ' x'))).toBe('30 blocks\n')
  })
})
