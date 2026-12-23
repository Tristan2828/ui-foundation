// MarkedWords: which pieces of a text are marked for the words searched.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { MarkedWords } from '../src/components/app/marked-words'

// The text with each marked piece in [brackets].
function read(text: string, words?: string | null) {
  return renderToStaticMarkup(<MarkedWords text={text} words={words} />)
    .replace(/<mark[^>]*>/g, '[')
    .replace(/<\/mark>/g, ']')
    .replaceAll('&amp;', '&')
}

describe('MarkedWords', () => {
  it('marks every place the words are, case ignored, the text as written', () => {
    expect(read('Take the Ferry, then ferry road', 'ferry')).toBe('Take the [Ferry], then [ferry] road')
  })

  it('takes the words as one piece, their ends trimmed, and part of a word counts', () => {
    expect(read('Trip Plan for a trip', '  trip pl ')).toBe('[Trip Pl]an for a trip')
  })

  it('marks nothing with no words, or none of them there', () => {
    for (const words of [undefined, null, '', '   ', 'boat']) expect(read('Trip plan', words)).toBe('Trip plan')
  })

  it('reads signs as themselves, never as a pattern', () => {
    expect(read('ssh -p 22 (home) a.b', '(home)')).toBe('ssh -p 22 [(home)] a.b')
    expect(read('axb a.b', 'a.b')).toBe('axb [a.b]')
    expect(read('C:\\notes\\[x] $1 & a/b', '\\[x] $1 & a/')).toBe('C:\\notes[\\[x] $1 & a/]b')
  })

  it('keeps the text whole around letters whose case changes length, and emoji', () => {
    expect(read('İstanbul ferry', 'ferry')).toBe('İstanbul [ferry]')
    expect(read('👩‍🍳 Menu ÉTÉ', 'été')).toBe('👩‍🍳 Menu [ÉTÉ]')
  })
})
