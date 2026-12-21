// mergeMarkdown (src/lib/markdown-merge.ts): a rich-text edit saved back
// to Markdown keeps every block the person didn't touch exactly as it was
// written. Runs on what the real editor serializes each fixture to
// (rich-text-editor.fixtures.ts); the browser round-trip lives in the
// e2e/rich-text-editor.spec.ts.
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import { unified } from 'unified'
import { describe, expect, it } from 'vitest'
import { MARKDOWN_FIXTURES } from '../src/components/app/rich-text-editor.fixtures'
import { MarkdownMergeError, markdownStyle, mergeEdit, mergeMarkdown, mergeParts, mergeStats } from '../src/lib/markdown-merge'

const processor = unified().use(remarkParse).use(remarkGfm)

// Each top-level block's [start, end) in the source.
function blockRanges(markdown: string) {
  const tree = processor.parse(markdown)
  return tree.children.map((node) => [node.position!.start.offset!, node.position!.end.offset!] as const)
}

// What the editor would serialize after the person changed the last word
// of the document's last block.
function editLastBlock(serialized: string) {
  const [start, end] = blockRanges(serialized).at(-1)!
  const block = serialized.slice(start, end)
  const edited = block.replace(/([A-Za-z]+)([^A-Za-z]*)$/, '$1Edited$2')
  return serialized.slice(0, start) + edited + serialized.slice(end)
}

describe('mergeMarkdown', () => {
  for (const [name, { markdown, editorWrites }] of Object.entries(MARKDOWN_FIXTURES)) {
    it(`${name}: untouched, it saves back byte for byte`, () => {
      expect(mergeMarkdown(markdown, editorWrites, editorWrites)).toBe(markdown)
    })

    it(`${name}: one block edited, every other block keeps its source`, () => {
      const merged = mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))
      const [lastStart] = blockRanges(markdown).at(-1)!
      // Everything before the edited block is the original, byte for byte.
      expect(merged.slice(0, lastStart)).toBe(markdown.slice(0, lastStart))
      expect(merged).toContain('Edited')
    })
  }

  it('keeps an untouched table as written (the editor pads its cells)', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.table
    expect(editorWrites).not.toBe(markdown)
    const merged = mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))
    expect(merged).toBe('| Part | Count | Note |\n| :--- | ---: | :---: |\n| Receiver | 1 | small |\n| Battery | 2 | AA |\n\nAfter the tableEdited.\n')
  })

  // Blocks the editor writes its own way on load (a short table row padded,
  // marks nested its way) still match their original, so an edit elsewhere
  // keeps them byte for byte.
  for (const name of ['shortTableRow', 'boldLink', 'nestedMarks']) {
    it(`${name}: editing the intro keeps the block the editor normalized as written`, () => {
      const { markdown, editorWrites } = MARKDOWN_FIXTURES[name]
      expect(editorWrites).not.toBe(markdown)
      const firstLine = editorWrites.slice(0, editorWrites.indexOf('\n'))
      const merged = mergeMarkdown(markdown, editorWrites, editorWrites.replace(firstLine, `${firstLine} Edited.`))
      expect(merged).toBe(markdown.replace(firstLine, `${firstLine} Edited.`))
    })
  }

  it('deletes an untouched table the editor padded, without bringing it back', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.shortTableRow
    const current = editorWrites.slice(0, editorWrites.indexOf('| a')) + editorWrites.slice(editorWrites.indexOf('Outro.'))
    expect(mergeMarkdown(markdown, editorWrites, current)).toBe('Intro line.\n\nOutro.\n')
  })

  it("writes a block the editor shows its own way, nothing lost, as the editor does when it can't match it", () => {
    // A rewrite on load that `meaning` doesn't know (here, made up) still
    // saves: the block is written the editor's way, never twice.
    const original = 'Intro.\n\nSome   text,\n*kept*.\n\nOutro.\n'
    const baseline = 'Intro.\n\n**Some text, kept.**\n\nOutro.\n'
    const current = baseline.replace('Intro.', 'Intro, edited.')
    expect(mergeMarkdown(original, baseline, current)).toBe('Intro, edited.\n\n**Some text, kept.**\n\nOutro.\n')
  })

  it('refuses, rather than save a block the editor dropped part of (an image)', () => {
    // The editor drops an image's data as it loads; writing its version would delete it. Any part dropped is refused.
    const original = 'Intro.\n\nText ![a chart](chart.png) more.\n\nOutro.\n'
    const baseline = 'Intro.\n\nText  more.\n\nOutro.\n'
    const current = baseline.replace('Intro.', 'Intro, edited.')
    expect(() => mergeMarkdown(original, baseline, current)).toThrow(MarkdownMergeError)
  })

  it("keeps a reference link and its definition when another block is edited", () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.referenceLinks
    const merged = mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))
    expect(merged).toBe('A [reference link][ref] here.\n\n[ref]: https://example.com/ref\n\nA closing paragraphEdited.\n')
  })

  it('keeps the definition after the paragraph using it when that paragraph is edited', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.referenceLinks
    const current = editorWrites.replace('here.', 'right here.')
    const merged = mergeMarkdown(markdown, editorWrites, current)
    expect(merged).toBe(
      'A [reference link](https://example.com/ref) right here.\n\n[ref]: https://example.com/ref\n\nA closing paragraph.\n',
    )
  })

  it('keeps raw HTML as the characters written', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.rawHtml
    const merged = mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))
    expect(merged).toContain('Before <b>not bold</b> after.\n\n<div>block html</div>\n\n<script>alert(1)</script>')
  })

  it('drops a deleted block and keeps the rest', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.headings
    const current = editorWrites.replace('Text under it.\n\n', '')
    expect(mergeMarkdown(markdown, editorWrites, current)).toBe(
      '# Title\n\nIntro paragraph.\n\n## Second level\n\n### Third level\n\nMore text.\n',
    )
  })

  it('adds a new block among untouched ones', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.table
    const current = `New first line.\n\n${editorWrites}`
    expect(mergeMarkdown(markdown, editorWrites, current)).toBe(`New first line.\n\n${markdown}`)
  })

  // A save changes only what was typed: editing the last block keeps the
  // document's own ending, with or without a final newline.
  it('edits the last block of a value with no final newline and adds none', () => {
    const original = 'First line.'
    const baseline = 'First line.\n'
    expect(mergeMarkdown(original, baseline, 'First line. More.\n')).toBe('First line. More.')
  })

  for (const ending of ['\n', '\n\n']) {
    it(`edits the last block of a value ending in ${JSON.stringify(ending)} and keeps it`, () => {
      const original = `Intro.\n\n- one\n- two\n\nLast line.${ending}`
      const baseline = 'Intro.\n\n* one\n* two\n\nLast line.\n'
      expect(mergeMarkdown(original, baseline, baseline.replace('Last line.', 'Last line, edited.'))).toBe(
        `Intro.\n\n- one\n- two\n\nLast line, edited.${ending}`,
      )
    })
  }

  it('keeps the ending when a new block is added after the last', () => {
    expect(mergeMarkdown('One.', 'One.\n', 'One.\n\nTwo.\n')).toBe('One.\n\nTwo.')
  })

  it('writes from scratch when there was nothing before', () => {
    expect(mergeMarkdown('', '', '# New\n\nText.\n')).toBe('# New\n\nText.\n')
  })

  // The editor loads only a fence's language; the rest of its info
  // string must survive an edit anywhere else.
  it("keeps an untouched fence's info string (title, line marks) when another block is edited", () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.fenceMeta
    expect(editorWrites).not.toContain('title=')
    expect(mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))).toBe(
      markdown.replace('paragraph.', 'paragraphEdited.'),
    )
  })

  it("never swaps a fence for the editor's copy that lost its info string", () => {
    // Even when the code itself doesn't match (made up here), the fence the
    // editor shows without its title isn't "the same, nothing lost".
    const original = 'Intro.\n\n```js title="app.js"\nlet   a = 1\n```\n\nOutro.\n'
    const baseline = 'Intro.\n\n```js\nlet a = 1\n```\n\nOutro.\n'
    const current = baseline.replace('Intro.', 'Intro, edited.')
    expect(() => mergeMarkdown(original, baseline, current)).toThrow(MarkdownMergeError)
  })

  // A Windows note's untouched blocks keep CRLF; what the editor
  // writes goes back in CRLF too, so the note doesn't end up mixed.
  it('keeps a CRLF note in CRLF when one block is edited', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.crlf
    const merged = mergeMarkdown(markdown, editorWrites, editorWrites.replace('# Packing', '# PackingZ'))
    expect(merged).toBe(markdown.replace('# Packing', '# PackingZ'))
  })

  it('writes an edited multi-line block of a CRLF note in CRLF', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.crlf
    const merged = mergeMarkdown(markdown, editorWrites, editLastBlock(editorWrites))
    expect(merged).toBe(markdown.replace('lines.', 'linesEdited.'))
    expect(merged.replace(/\r\n/g, '')).not.toContain('\n')
  })

  it('writes a new block of a CRLF note in CRLF', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.crlf
    const merged = mergeMarkdown(markdown, editorWrites, `${editorWrites}\nNew\nlines.\n`)
    expect(merged).toBe(`${markdown}\r\nNew\r\nlines.\r\n`)
  })

  // Select all and delete leaves no invisible definition behind.
  it('drops a definition once nothing uses it (select all, delete)', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.referenceLinks
    expect(mergeMarkdown(markdown, editorWrites, '')).toBe('')
    expect(mergeMarkdown('[r]: https://x.y\n\nSee [the site][r].\n', 'See [the site](https://x.y).\n', '')).toBe('')
  })

  it('drops a definition with the only paragraph that used it, keeping the rest', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.referenceLinks
    const current = editorWrites.slice(editorWrites.indexOf('A closing'))
    expect(mergeMarkdown(markdown, editorWrites, current)).toBe('A closing paragraph.\n')
  })

  it('keeps a definition something still uses, and one nothing used to begin with', () => {
    const original = 'One [a][r].\n\nTwo [b][r].\n\n[r]: https://x.y\n\n[spare]: https://spare.example\n\nEnd.\n'
    const baseline = 'One [a](https://x.y).\n\nTwo [b](https://x.y).\n\nEnd.\n'
    const current = baseline.replace('One [a](https://x.y).\n\n', '')
    expect(mergeMarkdown(original, baseline, current)).toBe('Two [b][r].\n\n[r]: https://x.y\n\n[spare]: https://spare.example\n\nEnd.\n')
  })

  it("refuses, rather than save something that means other than what's on screen", () => {
    // A numbered list between a `1)` and a `1.` list has no marker left:
    // with either, it would fuse with one of them.
    const original = '1) a\n\nPara.\n\n1. b\n'
    const current = '1) a\n\n1. Para.\n\n1) b\n'
    expect(() => mergeMarkdown(original, original, current)).toThrow(MarkdownMergeError)
  })
})

// A list the editor wrote right beside an untouched one: the untouched one
// is as it was, byte for byte, and the new one takes a marker that keeps
// them two lists. `current` is what the editor writes: each list in its own
// marker, or another when the list above it has that one.
describe('a written list beside an untouched one', () => {
  const cases: Record<string, { original: string; current: string; saved: string }> = {
    '`- ` above a `-` list': {
      original: 'Para one.\n\n- b\n- c\n\nTail.\n',
      current: '- Para one.\n\n* b\n* c\n\nTail.\n',
      saved: '* Para one.\n\n- b\n- c\n\nTail.\n',
    },
    '`* ` above a `*` list': {
      original: 'Para one.\n\n*   b\n*   c\n\nTail.\n',
      current: '* Para one.\n\n- b\n- c\n\nTail.\n',
      saved: '- Para one.\n\n*   b\n*   c\n\nTail.\n',
    },
    '`1. ` above a `1.` list': {
      original: 'Para one.\n\n1. b\n1. c\n\nTail.\n',
      current: '1. Para one.\n\n1) b\n2) c\n\nTail.\n',
      saved: '1) Para one.\n\n1. b\n1. c\n\nTail.\n',
    },
    'markers that differ already are left alone': {
      original: 'Para one.\n\n- b\n- c\n',
      current: '* Para one.\n\n- b\n- c\n',
      saved: '* Para one.\n\n- b\n- c\n',
    },
    'a bulleted list beside a numbered one is left alone': {
      original: 'Para one.\n\n1. b\n',
      current: '- Para one.\n\n1. b\n',
      saved: '- Para one.\n\n1. b\n',
    },
    'between a `-` and a `*` list': {
      original: '- a\n\nPara.\n\n* b\n',
      current: '- a\n\n* Para.\n\n- b\n',
      saved: '- a\n\n+ Para.\n\n* b\n',
    },
    'every item, what is nested in one as it was': {
      original: 'Para one.\n\n10. b\n',
      current: '9. x 1. y\n\n   1. nested\n\n10. - z\n11. w\n\n10) b\n',
      saved: '9) x 1. y\n\n   1. nested\n\n10) - z\n11) w\n\n10. b\n',
    },
    'three numbered lists above one: each decides the next': {
      original: 'One.\n\nTwo.\n\nThree.\n\n1. b\n',
      current: '1. One.\n\n1) Two.\n\n1. Three.\n\n1) b\n',
      saved: '1) One.\n\n1. Two.\n\n1) Three.\n\n1. b\n',
    },
    'numbered lists above and below one': {
      original: 'One.\n\n1. b\n\nTwo.\n\nThree.\n',
      current: '1. One.\n\n1) b\n\n1. Two.\n\n1) Three.\n',
      saved: '1) One.\n\n1. b\n\n1) Two.\n\n1. Three.\n',
    },
    'a CRLF note': {
      original: 'Para one.\r\n\r\n- b\r\n- c\r\n',
      current: '- Para one.\n- More.\n\n* b\n* c\n',
      saved: '* Para one.\r\n* More.\r\n\r\n- b\r\n- c\r\n',
    },
  }
  for (const [name, { original, current, saved }] of Object.entries(cases)) {
    it(name, () => {
      expect(mergeMarkdown(original, original.replace(/\r\n/g, '\n'), current)).toBe(saved)
    })
  }
})

// Notes the merge used to refuse every edit to: blocks indented by a few
// spaces, footnotes in a long note, a label defined twice.
describe('notes that stay editable', () => {
  // Each fixture with "Intro" edited: the rest comes back byte for byte.
  for (const name of ['indentedList', 'indentedFence', 'indentedQuote', 'footnotes']) {
    it(`${name}: editing the first block keeps every other block as written`, () => {
      const { markdown, editorWrites } = MARKDOWN_FIXTURES[name]
      const current = editorWrites.replace('Intro', 'Intro Edited')
      expect(mergeMarkdown(markdown, editorWrites, current)).toBe(markdown.replace('Intro', 'Intro Edited'))
    })
  }

  it('duplicateDefinitions: editing the paragraph that uses them saves, its footnotes kept as written', () => {
    const { markdown, editorWrites } = MARKDOWN_FIXTURES.duplicateDefinitions
    const merged = mergeMarkdown(markdown, editorWrites, editorWrites.replace('See', 'See Edited'))
    // Written by the editor, so its link is inline, to the first definition's address.
    expect(merged).toContain('See Edited [the guide](https://example.com/first)')
    expect(merged).toContain('[^n]: First note.\n\n[^n]: Second note.\n\nOutro.\n')
  })

  it('an indented block after a block the editor wrote keeps its first line\'s indent', () => {
    const { blocks } = mergeParts
    const [, list] = blocks('Intro.\n\n  - a\n  - b\n')
    expect(list.source).toBe('  - a\n  - b')
  })

  it('the first of two definitions of a label is the one a reference means', () => {
    const original = '[a][x]\n\n[x]: https://first.example\n\n[x]: https://second.example\n\nEnd.\n'
    const baseline = '[a](https://first.example)\n\nEnd.\n'
    expect(mergeMarkdown(original, baseline, baseline.replace('End.', 'End, edited.'))).toBe(original.replace('End.', 'End, edited.'))
  })

  // Past the size where only the changed stretch is parsed (STRETCH_FROM).
  // The footnote's reference at the start, its definition at the end:
  // an edit to the reference is a stretch that doesn't reach the definition.
  function longNote(head: string, tail: string) {
    const paragraphs = Array.from({ length: 1500 }, (_value, index) => `Paragraph ${index} of the long note.`)
    return `${head}\n\n${paragraphs.join('\n\n')}\n\n${tail}\n`
  }

  it('a long note with a footnote: an edit to the paragraph using it saves', () => {
    const markdown = longNote('The note is here.[^1]', '[^1]: The footnote.')
    expect(markdown.length).toBeGreaterThan(20_000)
    const current = markdown.replace('The note is here.', 'The note is here, edited.')
    expect(mergeMarkdown(markdown, markdown, current)).toBe(current)
  })

  it('a long note with a footnote is parsed whole, as with a link definition', () => {
    const { blocks, parseBlocks } = mergeParts
    const base = longNote('Uses it.[^n]', '[^n]: Its text.')
    blocks(base)
    const edited = base.replace('Uses it.', 'Uses it, edited.')
    expect(blocks(edited)).toEqual(parseBlocks(edited))
  })
})

// What the editor's emit gets: an edit to save, or why not, whatever threw.
describe('mergeEdit', () => {
  it('gives the text to save', () => {
    expect(mergeEdit('One.\n', 'One.\n', () => 'One, edited.\n')).toEqual({ saved: 'One, edited.\n' })
  })

  it("gives the merge's refusal instead of throwing it", () => {
    const original = '1) a\n\nPara.\n\n1. b\n'
    const outcome = mergeEdit(original, original, () => '1) a\n\n1. Para.\n\n1) b\n')
    expect('refused' in outcome && outcome.refused).toBeInstanceOf(MarkdownMergeError)
  })

  it('gives any other throw, from reading the editor or from the merge, instead of throwing it', () => {
    const fault = new TypeError('serializer fault')
    expect(mergeEdit('One.\n', 'One.\n', () => {
      throw fault
    })).toEqual({ refused: fault })
  })
})

// `content` decides whether a block the editor shows its own way lost
// nothing. A field `meaning` compares that `content` doesn't count is a
// field the editor could drop on load with nobody told (a fence's
// info string). So: change any one field of any node, and if its meaning
// changes, its content must too. A node's type is the exception by design
// (`*a*` shown as `**a**` loses nothing).
describe('mergeParts: content counts every field meaning compares', () => {
  type Node = { type: string; children?: Node[]; [key: string]: unknown }
  const { parse, meaning, content } = mergeParts
  const samples = [
    ...Object.values(MARKDOWN_FIXTURES).map((fixture) => fixture.markdown),
    '3. three\n4. four\n\n#### Deep heading\n\n![alt](https://x.y/i.png "t")\n\n[t][r]\n\n[r]: https://x.y "T"\n',
  ]
  const changed = (value: unknown): unknown => {
    if (typeof value === 'string') return `${value}x`
    if (typeof value === 'number') return value + 1
    if (typeof value === 'boolean') return !value
    if (value === null) return 'x'
    if (Array.isArray(value)) return [...value, 'x']
    return value
  }
  const cases: { name: string; block: Node; path: number[]; key: string }[] = []
  for (const markdown of samples) {
    for (const block of (parse(markdown).children ?? []) as Node[]) {
      const walk = (node: Node, path: number[]) => {
        for (const key of Object.keys(node)) {
          if (['type', 'children', 'position', 'data', 'spread', 'label', 'referenceType'].includes(key)) continue
          cases.push({ name: `${node.type}.${key} in ${JSON.stringify(markdown.slice(0, 24))}`, block, path, key })
        }
        node.children?.forEach((child, index) => walk(child, [...path, index]))
      }
      walk(block, [])
    }
  }

  it('finds fields to check', () => {
    expect(cases.length).toBeGreaterThan(50)
    expect(cases.some((c) => c.key === 'meta')).toBe(true)
    expect(cases.some((c) => c.key === 'lang')).toBe(true)
  })

  for (const { name, block, path, key } of cases) {
    it(name, () => {
      const copy = structuredClone(block)
      let node = copy
      for (const index of path) node = node.children![index]
      node[key] = changed(node[key])
      const definitions = new Map()
      if (JSON.stringify(meaning(copy, definitions)) !== JSON.stringify(meaning(block, definitions))) {
        expect(content(copy, definitions)).not.toBe(content(block, definitions))
      }
    })
  }
})

describe("spaces at a line's start", () => {
  // The editor leaves a paragraph's leading spaces out of what it writes
  // (rich-text-empty-paragraph.ts); a note that already holds one escaped
  // still matches what the editor shows.
  const original = '&#x20; escaped start.\n\nSecond.\n'
  const baseline = 'escaped start.\n\nSecond.\n'

  it('an untouched block holding an escaped space is kept as written', () => {
    expect(mergeMarkdown(original, baseline, baseline)).toBe(original)
    expect(mergeMarkdown(original, baseline, 'escaped start.\n\nSecond. Edited\n')).toBe('&#x20; escaped start.\n\nSecond. Edited\n')
  })

  it('edited, it is written as the editor writes it', () => {
    expect(mergeMarkdown(original, baseline, 'escaped start. Too\n\nSecond.\n')).toBe('escaped start. Too\n\nSecond.\n')
  })

  it('a heading likewise', () => {
    expect(mergeMarkdown('## &#x20;Title\n\nText.\n', '## Title\n\nText.\n', '## Title\n\nText. Edited\n')).toBe('## &#x20;Title\n\nText. Edited\n')
  })
})

describe('markdownStyle', () => {
  it("reads the document's own bullet and rule marks", () => {
    expect(markdownStyle('* a\n\n***\n')).toEqual({ bullet: '*', rule: '*' })
    expect(markdownStyle('- a\n\n___\n')).toEqual({ bullet: '-', rule: '_' })
    expect(markdownStyle('Just text.\n')).toEqual({ bullet: '-', rule: '-' })
  })
})

// A seeded random number, so a failure replays.
function seeded(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 2 ** 32
  }
}

describe('match: the trimmed table pairs what the whole table pairs', () => {
  const { match } = mergeParts
  type Keyed = Parameters<typeof match>[0]
  // The whole table, as match was before it trimmed the shared ends.
  function wholeTable(from: Keyed, to: Keyed) {
    const table = Array.from({ length: from.length + 1 }, () => new Array<number>(to.length + 1).fill(0))
    for (let i = from.length - 1; i >= 0; i--) {
      for (let j = to.length - 1; j >= 0; j--) {
        table[i][j] = from[i].key === to[j].key ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
      }
    }
    const pairs = new Map<number, number>()
    let i = 0
    let j = 0
    while (i < from.length && j < to.length) {
      if (from[i].key === to[j].key) {
        pairs.set(j, i)
        i++
        j++
      } else if (table[i + 1][j] >= table[i][j + 1]) i++
      else j++
    }
    return pairs
  }
  const keyed = (keys: string[]) => keys.map((key) => ({ key })) as unknown as Keyed

  it('on random lists with few keys, so ties are everywhere', () => {
    const random = seeded(7)
    for (let round = 0; round < 3000; round++) {
      const alphabet = 1 + Math.floor(random() * 4)
      const pick = () => String.fromCharCode(97 + Math.floor(random() * alphabet))
      const from = Array.from({ length: Math.floor(random() * 14) }, pick)
      // An edit: `to` is `from` with a few blocks changed, added or taken out.
      const to = [...from]
      for (let edit = Math.floor(random() * 4); edit > 0; edit--) {
        const at = Math.floor(random() * (to.length + 1))
        const kind = random()
        if (kind < 0.4) to.splice(at, 0, pick())
        else if (kind < 0.7) to.splice(at, 1)
        else to[at] = pick()
      }
      const a = keyed(from)
      const b = keyed(to.filter((key) => key !== undefined))
      expect([...match(a, b)].sort((x, y) => x[0] - y[0]), `${from.join('')} → ${to.join('')}`).toEqual(
        [...wholeTable(a, b)].sort((x, y) => x[0] - y[0]),
      )
    }
  })

  it('on unrelated lists', () => {
    const random = seeded(11)
    for (let round = 0; round < 500; round++) {
      const pick = () => String.fromCharCode(97 + Math.floor(random() * 3))
      const a = keyed(Array.from({ length: Math.floor(random() * 10) }, pick))
      const b = keyed(Array.from({ length: Math.floor(random() * 10) }, pick))
      expect([...match(a, b)].sort((x, y) => x[0] - y[0])).toEqual([...wholeTable(a, b)].sort((x, y) => x[0] - y[0]))
    }
  })
})

describe('stretches: an edit parsed alone gives the blocks the whole parse gives', () => {
  const { parseBlocks, blocks } = mergeParts
  // A long text of everything an edit can change the reading of: setext
  // headings, fences, lists, quotes, HTML, tables with their widths, hard
  // breaks, task lists, indented code.
  function mixed(sections: number) {
    const parts: string[] = []
    for (let s = 0; s < sections; s++) {
      parts.push(
        `## Part ${s}`,
        `A paragraph ${s} with **bold** and a [link](https://example.com/${s}).\nIts second line.`,
        `Setext ${s}\n===`,
        `- one ${s}\n- two\n  - nested\n\n  still the item`,
        `1. first\n2. second`,
        `> quoted ${s}\n> more`,
        '```ts\nconst a = 1\n```',
        `| A | B |\n| --- | --- |\n| ${s} | x |`,
        '<!-- widths: 40,60 -->',
        `<div>\nhtml ${s}\n</div>`,
        `- [ ] task ${s}\n- [x] done`,
        `Hard break  \nafter it ${s}`,
        `    indented code ${s}`,
        '***',
      )
    }
    return parts.join('\n\n') + '\n'
  }
  const SNIPPETS = ['```', '\n\n', '\n', '===', '---', '- ', '> ', '| ', '<!-- ', ' -->', '<div>', '    ', 'words', '**', '1. ', '\\', '  \n', '#']

  it('on random edits to a long mixed text', () => {
    const random = seeded(3)
    const base = mixed(90)
    expect(base.length).toBeGreaterThan(20_000)
    for (let round = 0; round < 120; round++) {
      // Parsed lately: the text before the edit.
      blocks(base)
      const at = Math.floor(random() * base.length)
      const kind = random()
      const snippet = SNIPPETS[Math.floor(random() * SNIPPETS.length)]
      const cut = Math.floor(random() * 6)
      const edited =
        kind < 0.5 ? base.slice(0, at) + snippet + base.slice(at) : kind < 0.8 ? base.slice(0, at) + base.slice(at + cut) : base.slice(0, at) + snippet + base.slice(at + cut)
      expect(blocks(edited), `round ${round}: at ${at}, ${JSON.stringify(snippet)}`).toEqual(parseBlocks(edited))
    }
    // Each round parses the whole text too, to compare: a long test.
  }, 120_000)

  it('control: a text with a link definition is parsed whole', () => {
    const base = mixed(90) + '\n[ref]: https://example.com/ref\n'
    blocks(base)
    const before = mergeStats.stretches
    const edited = base.replace('A paragraph 3 ', 'A paragraph 3 typed ')
    expect(blocks(edited)).toEqual(parseBlocks(edited))
    expect(mergeStats.stretches).toBe(before)
  })
})
