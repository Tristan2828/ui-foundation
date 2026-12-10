// A range never wraps at its dash (src/lib/markdown-ranges.ts): its dash
// and the characters either side go in a nowrap span; code and the text
// itself are untouched.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'

const block = (text: string) => renderToStaticMarkup(<Markdown>{text}</Markdown>)
const inline = (text: string) => renderToStaticMarkup(<Markdown inline>{text}</Markdown>)
const kept = (html: string) => [...html.matchAll(/<span data-range="" class="whitespace-nowrap">([^<]*)<\/span>/g)].map((m) => m[1])

describe('ranges', () => {
  it('an en dash between two non-spaces, in block and inline text', () => {
    expect(kept(block('Take it 2–3×/day.'))).toEqual(['2–3'])
    expect(kept(inline('Take it 2–3×/day, Mon–Fri.'))).toEqual(['2–3', 'n–F'])
  })

  it('a hyphen between two digits; one span for 1–2–3', () => {
    expect(kept(block('Pages 10-12 and 1–2–3.'))).toEqual(['0-1', '1–2–3'])
  })

  it('never a hyphen between letters, an em dash, a spaced dash, or code', () => {
    expect(kept(block('A well-known way—or not – maybe.'))).toEqual([])
    expect(kept(block('Run `seq 1–3` and\n\n```\n10-12\n```'))).toEqual([])
  })

  it('in a link, a table cell and a heading too; the words are unchanged', () => {
    const html = block('# Weeks 3–4\n\n[2–3 sets](https://example.com)\n\n| Dose |\n| --- |\n| 2–3 |\n')
    expect(kept(html)).toEqual(['3–4', '2–3', '2–3'])
    expect(html.replace(/<[^>]+>/g, '')).toContain('Weeks 3–4')
  })
})
