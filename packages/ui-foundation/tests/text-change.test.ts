// A long text's change (src/lib/text-change.ts), against the fixture the
// backend's `foundation_backend.versions` is checked against too
// (tests/fixtures/text-changes.json), so a browser and Python agree.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { applyTextChange, crc32, textChange, type TextChange } from '../src/lib/text-change'

type Fixture = {
  changes: { name: string; before: string; after: string; change: TextChange }[]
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
