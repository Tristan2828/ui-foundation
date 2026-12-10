// Only `~~` strikes through, in the renderer and in every helper that
// parses the text (src/lib/markdown-gfm.ts): a single tilde reads as written.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'
import { toggleTaskAt } from '../src/lib/markdown-tasks'

const block = (text: string) => renderToStaticMarkup(<Markdown>{text}</Markdown>)
const inline = (text: string) => renderToStaticMarkup(<Markdown inline>{text}</Markdown>)

describe('tildes', () => {
  it('single tildes are text, in block and inline alike', () => {
    for (const html of [block('From 2~3 to 5~6 times.'), inline('From 2~3 to 5~6 times.')]) {
      expect(html).not.toContain('<del>')
      expect(html).toContain('From 2~3 to 5~6 times.')
    }
    expect(block('About ~5 to ~6 a day.')).not.toContain('<del>')
  })

  it('two tildes still strike through', () => {
    expect(block('Not ~~this~~ one.')).toContain('<del>this</del>')
    expect(block('From 2~3 to ~~5~6~~ times.')).toContain('<del>5~6</del>')
  })

  it('a task after single tildes ticks at its own place', () => {
    const text = 'Dose 2~3 a day, then 5~6.\n\n- [ ] Refill\n'
    expect(toggleTaskAt(text, text.indexOf('- [ ]'))).toBe('Dose 2~3 a day, then 5~6.\n\n- [x] Refill\n')
  })
})
