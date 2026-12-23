import { describe, expect, it } from 'vitest'
import { cycleShift, LETTER_KEYS, SEARCH_KEYS, shiftAfter, SYMBOL_KEYS, typedBy, withoutLast } from '@/tv/typing/keys'

describe('the key layouts', () => {
  it('search is four rows of nine, the alphabet and the ten digits once each', () => {
    expect(SEARCH_KEYS.map((row) => row.length)).toEqual([9, 9, 9, 9])
    expect([...SEARCH_KEYS.join('')].sort().join('')).toBe('0123456789abcdefghijklmnopqrstuvwxyz')
  })
  it('the full layout has the same cells on both pages, so a change of page keeps the focused one', () => {
    for (const page of [LETTER_KEYS, SYMBOL_KEYS]) expect(page.map((row) => row.length)).toEqual([10, 10, 10, 10])
  })
})

describe('Shift', () => {
  it('goes off, next letter, locked and off again', () => {
    expect(cycleShift('off')).toBe('next')
    expect(cycleShift('next')).toBe('locked')
    expect(cycleShift('locked')).toBe('off')
  })
  it('is used up by a letter only, and never when locked', () => {
    expect(shiftAfter('a', 'next')).toBe('off')
    expect(shiftAfter('1', 'next')).toBe('next')
    expect(shiftAfter('a', 'locked')).toBe('locked')
  })
  it('changes letters and nothing else', () => {
    expect(typedBy('a', 'off')).toBe('a')
    expect(typedBy('a', 'next')).toBe('A')
    expect(typedBy("'", 'locked')).toBe("'")
  })
})

it('deleting takes a whole character', () => {
  expect(withoutLast('ab😀')).toBe('ab')
  expect(withoutLast('')).toBe('')
})
