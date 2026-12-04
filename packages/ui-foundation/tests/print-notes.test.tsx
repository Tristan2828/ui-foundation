// PrintNotes, the public Print button EntityView's Print Notes is made
// from, and usePrintNotes, printing from a menu item, as rendered markup:
// the label and look, and no copy until printing. The printed copy (portaled
// into <body> only while printing, light on paper, folds open), one copy at
// a time, a menu item printing as its menu closes, and the phone's
// `afterprint` are e2e/print-notes.spec.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'
import { PrintNotes, type PrintNotesContent } from '../src/components/app/print-notes'
import { usePrintNotes } from '../src/components/app/use-print-notes'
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

describe('usePrintNotes', () => {
  it('is exported from the package', () => {
    expect(foundation.usePrintNotes).toBe(usePrintNotes)
  })

  it('gives a print() and no copy until it is called', () => {
    let print: unknown
    function Page() {
      const printing = usePrintNotes()
      print = printing.print
      return (
        <main>
          <p>On screen.</p>
          {printing.copy}
        </main>
      )
    }
    const html = renderToStaticMarkup(<Page />)
    expect(typeof print).toBe('function')
    expect(html).toBe('<main><p>On screen.</p></main>')
  })

  it('prints what PrintNotes takes: one shape for both', () => {
    const notes: PrintNotesContent = { title: 'Weekend trip', subtitle: 'Saturday', sections: note }
    expect(renderToStaticMarkup(<PrintNotes {...notes} />)).toContain('aria-label="Print Notes"')
  })
})
