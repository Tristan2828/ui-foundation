// A long text's change (src/lib/text-change.ts), against the fixture the
// backend's `foundation_backend.versions` is checked against too
// (tests/fixtures/text-changes.json), so a browser and Python agree.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyTextChange, crc32, textChange, textChangeByLine, type TextChange } from '../src/lib/text-change'

type Fixture = {
  changes: { name: string; before: string; after: string; change: TextChange }[]
  lineChanges: { name: string; before: string; after: string; change: TextChange }[]
  applies: { name: string; text: string; changes: TextChange[]; result: string | null }[]
}

const fixture = JSON.parse(readFileSync(path.join(import.meta.dirname, 'fixtures/text-changes.json'), 'utf8')) as Fixture

describe('textChange', () => {
  it.each(fixture.changes.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(textChange(c.before, c.after)).toEqual(c.change)
    expect(applyTextChange(c.before, c.change)).toBe(c.after)
  })

  it("is a few hundred bytes for typing in one place, whatever the text's size", () => {
    const long = 'A line of a long note.\n\n'.repeat(5_000)
    const change = textChange(long, `${long}closed mid-sentence`)
    expect(JSON.stringify(change).length).toBeLessThan(200)
  })

  it('crc32 is zlib\'s (the standard check value)', () => {
    expect(crc32('123456789')).toBe(0xcbf43926)
    expect(crc32('')).toBe(0)
  })
})

describe('textChangeByLine', () => {
  it.each(fixture.lineChanges.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(textChangeByLine(c.before, c.after)).toEqual(c.change)
    expect(applyTextChange(c.before, c.change)).toBe(c.after)
  })

  it('any edit of any lines covers whole lines, and makes the same text', () => {
    // Every pair of texts of up to three of these pieces, joined.
    const pieces = ['', '- call Sue', '- call Sally', '😀', '😁\n', '\n', '\r\n', 'a\r\nb']
    const texts = [...new Set(pieces.flatMap((a) => pieces.flatMap((b) => pieces.map((c) => a + b + c))))]
    const bytes = new Map(texts.map((text) => [text, new TextEncoder().encode(text)]))
    const cutsALine = (text: string, at: number) => {
      const all = bytes.get(text)!
      const [before, after] = [all[at - 1], all[at]]
      if (at === 0 || at === all.length || before === 10) return false
      return !((after === 10 && before !== 13) || (after === 13 && all[at + 1] === 10))
    }
    const wrong: unknown[] = []
    for (const before of texts) {
      for (const after of texts) {
        const change = textChangeByLine(before, after)
        const insertEnd = change.at + new TextEncoder().encode(change.insert).length
        const whole =
          !cutsALine(before, change.at) &&
          !cutsALine(after, change.at) &&
          !cutsALine(before, change.at + change.remove) &&
          !cutsALine(after, insertEnd)
        if (!whole || applyTextChange(before, change) !== after) wrong.push({ before, after, change })
      }
    }
    expect(wrong).toEqual([])
  })

  it('the smallest change cuts the words typed above a line that begins the same way (negative control)', () => {
    const [before, after] = ['- call Sue', '- call Sally at 4\n- call Sue']
    expect(textChange(before, after).insert).toBe('ally at 4\n- call S')
    expect(textChangeByLine(before, after).insert).toBe('- call Sally at 4\n')
  })
})

describe('applyTextChange', () => {
  it.each(fixture.applies.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(applyTextChange(c.text, c.changes)).toBe(c.result)
  })

  it('a change made against another text is refused (negative control)', () => {
    const change = textChange('one two', 'one two three')
    expect(applyTextChange('one two', change)).toBe('one two three')
    expect(applyTextChange('one TWO', change)).toBeNull()
  })
})
