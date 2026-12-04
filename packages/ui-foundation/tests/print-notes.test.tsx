// PrintNotes, the public Print button EntityView's Print Notes is made
// from, as rendered markup: its label and look. The printed copy (portaled
// into <body> only while printing, light on paper, folds open) and the
// phone's `afterprint` are e2e/print-notes.spec.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'
import { PrintNotes } from '../src/components/app/print-notes'
import * as foundation from '../src/index'

const note = [{ content: <Markdown>{'Some words.'}</Markdown> }]

describe('PrintNotes', () => {
  it('is exported from the package', () => {
    expect(foundation.PrintNotes).toBe(PrintNotes)
  })

  it('is an icon named "Print Notes" by default, and prints nothing until pressed', () => {
    const html = renderToStaticMarkup(<PrintNotes title="Weekend trip" sections={note} />)
    expect(html).toContain('aria-label="Print Notes"')
    expect(html).not.toContain('data-print-notes')
    expect(html).not.toContain('Some words.')
  })

  it('takes its own label, as an icon or in words', () => {
    expect(renderToStaticMarkup(<PrintNotes label="Print" title="Weekend trip" sections={note} />)).toContain('aria-label="Print"')
    const words = renderToStaticMarkup(<PrintNotes label="Print" look="words" title="Weekend trip" sections={note} />)
    expect(words).toContain('>Print</button>')
  })
})
