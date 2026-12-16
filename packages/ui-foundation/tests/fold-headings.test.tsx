// The heading store (src/hooks/fold-store.ts) an editor publishes its
// headings to, and NotesOutline reading them instead of parsing the
// Markdown. The editor's side, live, is e2e/folding.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { sameHeadings } from '../src/components/app/rich-text-fold'
import { NotesOutline } from '../src/components/app/notes-outline'
import { useOutlineHeadings, type OutlineHeadingsOptions } from '../src/hooks/outline-headings'
import { createHeadingStore, headingStore } from '../src/hooks/fold-store'
import * as fold from '../src/lib/markdown-fold'

vi.mock('../src/lib/markdown-fold', async (original) => {
  const actual = await original<typeof import('../src/lib/markdown-fold')>()
  return { ...actual, markdownFoldPlan: vi.fn(actual.markdownFoldPlan) }
})

const T = ' {toggle="true"}'
// Headings built as the editor builds them: from its blocks, not a parse.
const headingsOf = (text: string) =>
  fold.foldPlan(
    text.split('\n\n').map((block) => {
      const match = /^(#+) (.*?)( \{toggle="true"\})?$/.exec(block)
      return match ? { level: match[1].length, text: match[2], toggle: Boolean(match[3]) } : null
    }),
  ).headings

describe('createHeadingStore', () => {
  it('holds what an editor published, the same array until it publishes again, and null once it goes', () => {
    const store = createHeadingStore()
    const editor = {}
    const listener = vi.fn()
    store.subscribe('notes', listener)
    expect(store.get('notes')).toBeNull()
    const headings = headingsOf(`# A${T}\n\nx`)
    store.publish('notes', editor, headings)
    expect(store.get('notes')).toBe(headings)
    expect(store.get('notes')).toBe(store.get('notes'))
    expect(listener).toHaveBeenCalledTimes(1)
    store.withdraw('notes', editor)
    expect(store.get('notes')).toBeNull()
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it("gives the caret of the editor whose headings are listed, none once it's gone or withdrawn", () => {
    const store = createHeadingStore()
    const first = {}
    const second = {}
    const firstCaret = { takes: () => true, put: vi.fn() }
    const secondCaret = { takes: () => true, put: vi.fn() }
    store.offerCaret(first, firstCaret)
    expect(store.caret('notes')).toBeNull()
    store.publish('notes', first, headingsOf('# A'))
    expect(store.caret('notes')).toBe(firstCaret)
    // An editor that offers no caret (read-only from the start, say) listed last: none.
    store.publish('notes', second, headingsOf('# B'))
    expect(store.caret('notes')).toBeNull()
    store.offerCaret(second, secondCaret)
    expect(store.caret('notes')).toBe(secondCaret)
    store.offerCaret(second, null)
    expect(store.caret('notes')).toBeNull()
    store.withdraw('notes', second)
    store.publish('notes', first, headingsOf('# A'))
    expect(store.caret('notes')).toBe(firstCaret)
    store.withdraw('notes', first)
    expect(store.caret('notes')).toBeNull()
  })

  it("an editor going doesn't take away another's headings on the same key", () => {
    const store = createHeadingStore()
    const first = {}
    const second = {}
    store.publish('notes', first, headingsOf('# A'))
    const theirs = headingsOf('# B')
    store.publish('notes', second, theirs)
    store.withdraw('notes', first)
    expect(store.get('notes')).toBe(theirs)
    store.withdraw('notes', second)
    expect(store.get('notes')).toBeNull()
  })
})

describe('sameHeadings', () => {
  it('is true for the same headings rebuilt, false for a renamed, re-levelled, toggled or moved one', () => {
    const base = headingsOf(`# A${T}\n\nx\n\n## B`)
    expect(sameHeadings(base, headingsOf(`# A${T}\n\nx\n\n## B`))).toBe(true)
    expect(sameHeadings(base, headingsOf(`# A${T}\n\nx\n\n## C`))).toBe(false)
    expect(sameHeadings(base, headingsOf(`# A${T}\n\nx\n\n### B`))).toBe(false)
    expect(sameHeadings(base, headingsOf(`# A\n\nx\n\n## B`))).toBe(false)
    expect(sameHeadings(base, headingsOf(`# A${T}\n\nx\n\ny\n\n## B`))).toBe(false)
    expect(sameHeadings(base, headingsOf(`# A${T}\n\nx`))).toBe(false)
  })
})

describe('NotesOutline beside an editor', () => {
  const editor = {}
  afterEach(() => {
    headingStore.withdraw('test:live', editor)
    vi.mocked(fold.markdownFoldPlan).mockClear()
  })

  it("lists the editor's headings and parses no Markdown, even when given some", () => {
    headingStore.publish('test:live', editor, headingsOf(`# Live${T}\n\nx\n\n## Edited`))
    const html = renderToStaticMarkup(<NotesOutline markdown={'# Saved\n\n## Old\n'} foldKey="test:live" />)
    expect(html).toContain('>Live<')
    expect(html).toContain('>Edited<')
    expect(html).not.toContain('Saved')
    expect(fold.markdownFoldPlan).not.toHaveBeenCalled()
  })

  it('with no editor, reads the Markdown; with neither, shows nothing', () => {
    const html = renderToStaticMarkup(<NotesOutline markdown={'# Saved\n\n## Old\n'} foldKey="test:live" />)
    expect(html).toContain('>Saved<')
    expect(fold.markdownFoldPlan).toHaveBeenCalledTimes(1)
    expect(renderToStaticMarkup(<NotesOutline foldKey="test:live" />)).toBe('')
  })
})

describe('useOutlineHeadings', () => {
  const editor = {}
  afterEach(() => headingStore.withdraw('test:count', editor))
  function Listed({ options }: { options?: OutlineHeadingsOptions }) {
    return <>{useOutlineHeadings('test:count', options).map((heading) => heading.text).join('|')}</>
  }
  const listed = (options?: OutlineHeadingsOptions) => renderToStaticMarkup(<Listed options={options} />)

  it("lists what the outline lists: the editor's headings, the top two levels", () => {
    headingStore.publish('test:count', editor, headingsOf('# A\n\n## B\n\n### C\n\n# D'))
    expect(listed({ markdown: '# Saved\n\n# Old' })).toBe('A|B|D')
    expect(listed({ depth: 1 })).toBe('A|D')
  })

  it('reads the Markdown with no editor, and is empty under minHeadings, as the outline shows nothing', () => {
    expect(listed({ markdown: '## One\n\n## Two' })).toBe('One|Two')
    expect(listed({ markdown: '# Only one' })).toBe('')
    expect(renderToStaticMarkup(<NotesOutline markdown="# Only one" foldKey="test:count" />)).toBe('')
    expect(listed({ markdown: '# Only one', minHeadings: 1 })).toBe('Only one')
    expect(listed()).toBe('')
  })
})
