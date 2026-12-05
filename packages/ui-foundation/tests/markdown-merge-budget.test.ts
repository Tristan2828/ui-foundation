// mergeMarkdown's cost on a long note (F6 of the 2026-11-17 review): an
// editor merges the same original and baseline against every edit, so
// those two are read once per mount, and a merge reads only the text now
// and what it would save (the guard). A long text that differs from one
// read lately by an edit is read only in the changed stretch (a stretch,
// not a whole parse). The time budget is generous (CI machines vary); the
// counts are exact.
import { beforeEach, describe, expect, it } from 'vitest'
import { longNote, sectionsNote, wordCount } from '../src/components/app/rich-text-long-note.fixtures'
import { mergeMarkdown, mergeStats } from '../src/lib/markdown-merge'

const NOTE = longNote()

// The note with a word typed into the paragraph at the middle.
function typedInto(markdown: string, word: string) {
  const middle = markdown.indexOf('## Part 7')
  const at = markdown.indexOf('. ', middle) + 1
  return markdown.slice(0, at) + ` ${word}` + markdown.slice(at)
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

describe('mergeMarkdown on a long note', () => {
  beforeEach(() => {
    mergeStats.parses = 0
    mergeStats.stretches = 0
  })
  // Texts read, whole or by their changed stretch.
  const read = () => mergeStats.parses + mergeStats.stretches

  it('is about 5,000 words with 13 tables', () => {
    expect(wordCount(NOTE)).toBeGreaterThan(4800)
    expect(wordCount(NOTE)).toBeLessThan(6000)
    expect(NOTE.match(/^\| :--- /gm)).toHaveLength(13)
  })

  it('keeps every untouched block as written', () => {
    const current = typedInto(NOTE, 'hello')
    expect(mergeMarkdown(NOTE, NOTE, current)).toBe(current)
  })

  it('parses the original and the baseline once, then two texts a merge', () => {
    // The editor writes some blocks its own way (here, the title's space).
    const original = NOTE.replace('Working notes', 'Working notes once')
    const baseline = original.replace('# Working', '#  Working')
    mergeMarkdown(original, baseline, typedInto(baseline, 'one'))
    // The first merge: the original, the baseline, the text now, the guard's.
    expect(read()).toBe(4)
    mergeStats.parses = 0
    mergeStats.stretches = 0
    for (const word of ['two', 'three', 'four']) mergeMarkdown(original, baseline, typedInto(baseline, word))
    expect(read()).toBe(6)
    // Each an edit to a text read lately: none parsed whole.
    expect(mergeStats.parses).toBe(0)
  })

  it('control: a new original and baseline are parsed again', () => {
    for (const word of ['a', 'b']) {
      const original = NOTE.replace('Working notes', `Working notes ${word}`)
      const baseline = original.replace('# Working', '#  Working')
      mergeMarkdown(original, baseline, typedInto(baseline, 'x'))
    }
    // Four texts a merge: nothing was reused.
    expect(read()).toBe(8)
  })

  it('merges a keystroke on a 5,000-word note within budget', () => {
    mergeMarkdown(NOTE, NOTE, typedInto(NOTE, 'warm'))
    const times: number[] = []
    for (let i = 0; i < 7; i++) {
      const current = typedInto(NOTE, `word${i}`)
      const start = performance.now()
      mergeMarkdown(NOTE, NOTE, current)
      times.push(performance.now() - start)
    }
    // About 37 ms on a laptop (2026-11-18). 200 ms leaves room for a slow
    // CI runner and catches a merge that grows worse than linear; the
    // parse counts above are the exact check on the cache.
    expect(median(times)).toBeLessThan(200)
  })
})

// A notes app's long note of short sections: about 157,000 characters,
// 3,600 blocks (the size the Quick Jot app measures its autosave on).
describe('mergeMarkdown on a 157,000-character note', () => {
  const SECTIONS = sectionsNote()

  it('is about 157,000 characters of 3,600 blocks', () => {
    expect(SECTIONS.length).toBeGreaterThan(157_000)
    expect(SECTIONS.match(/^## /gm)?.length).toBeGreaterThan(1150)
  })

  it('reads only the changed stretch of each edit, and keeps every untouched block', () => {
    mergeMarkdown(SECTIONS, SECTIONS, SECTIONS.replace(/\n$/, ' warm\n'))
    mergeStats.parses = 0
    mergeStats.stretches = 0
    const times: number[] = []
    for (let i = 0; i < 7; i++) {
      const current = SECTIONS.replace('under section 600,', `under section 600 typed${i},`)
      const start = performance.now()
      expect(mergeMarkdown(SECTIONS, SECTIONS, current)).toBe(current)
      times.push(performance.now() - start)
    }
    expect(mergeStats.parses).toBe(0)
    // About 10 ms on a laptop (2026-12-04), where a whole parse of the note
    // is over 500 ms: 200 ms catches a merge that reads the whole note.
    expect(median(times)).toBeLessThan(200)
  })
})

// The same note written in this sitting (pasted into an empty note): every
// block is one the editor wrote, with no original source.
describe('mergeMarkdown on a 157,000-character note written since the editor opened', () => {
  const SECTIONS = sectionsNote()

  it('reads only the changed stretch, and keeps the text as written', () => {
    mergeMarkdown('', '', SECTIONS)
    const times: number[] = []
    let current = SECTIONS
    for (let i = 0; i < 7; i++) {
      current = current.replace(/\n$/, ` w${i}\n`)
      const start = performance.now()
      expect(mergeMarkdown('', '', current)).toBe(current)
      times.push(performance.now() - start)
    }
    // About 10 ms on a laptop (2026-12-04); a whole parse of the note is
    // over 500 ms. Placing each written block by a search over the others
    // costs about 25 ms here, too close to tell apart on a CI runner: the
    // browser's budget catches that (e2e/rich-text-perf.spec.ts "typed at
    // length in one editor", 88 ms pauses with it).
    expect(median(times)).toBeLessThan(100)
  })
})
