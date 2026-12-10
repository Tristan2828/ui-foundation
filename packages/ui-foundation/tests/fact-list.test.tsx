// FactList's items as markup: a link in the app, a link out, a removed
// record, a line under the words, something at the end, and an empty
// list's own line; and the `list` fact drawing through the same items.
// The geometry (the end on the first line, the hanging indent) is
// e2e/fact-list.spec.ts.
import type { ReactNode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { factValue } from '../src/components/app/entity-view-facts'
import { FactList, FactListItem } from '../src/components/app/fact-list'

const render = (node: ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)

describe('FactListItem links', () => {
  it('draws `to` as a link in the app, in the link look', () => {
    const html = render(<FactListItem to="/guides/4">Bleeding the radiators</FactListItem>)
    expect(html).toMatch(/<a[^>]*href="\/guides\/4"[^>]*>Bleeding the radiators<\/a>/)
    expect(html).toContain('text-link')
    expect(html).not.toContain('target="_blank"')
  })

  it('draws `href` as a link out: a new tab, the external mark, said to a screen reader', () => {
    const html = render(<FactListItem href="https://example.com/m">The manual</FactListItem>)
    expect(html).toContain('href="https://example.com/m"')
    expect(html).toContain('target="_blank"')
    expect(html).toContain('lucide-external-link')
    expect(html).toContain('(opens in a new tab)')
  })

  it('draws `removed` muted and struck through with "Removed", never a link', () => {
    const html = render(
      <FactListItem to="/plans/2" removed>
        Old plan
      </FactListItem>,
    )
    expect(html).not.toContain('<a')
    expect(html).toContain('line-through')
    expect(html).toContain('text-muted-foreground')
    expect(html).toContain('>Removed</span>')
  })

  it('draws children as they are without a link prop', () => {
    expect(render(<FactListItem>Label the boxes</FactListItem>)).not.toContain('<a')
  })
})

describe('FactListItem meta and end', () => {
  it("puts meta on a muted line under the item's words", () => {
    const html = render(<FactListItem meta="Updated May 2">Gutters</FactListItem>)
    expect(html).toMatch(/<div>Gutters<\/div><div data-slot="fact-list-meta" class="type-caption text-muted-foreground">Updated May 2<\/div>/)
  })

  it('puts end after the words, outside them', () => {
    const html = render(<FactListItem end={<button type="button">Unlink</button>}>Shelves</FactListItem>)
    expect(html).toMatch(/Shelves<\/div><div data-slot="fact-list-end"[^>]*><button type="button">Unlink<\/button><\/div><\/li>/)
  })

  it('draws neither slot when not given', () => {
    const html = render(<FactListItem>Shelves</FactListItem>)
    expect(html).not.toContain('fact-list-meta')
    expect(html).not.toContain('fact-list-end')
  })
})

describe('FactList emptyText', () => {
  it('shows the line in place of an empty list', () => {
    const html = render(
      <FactList aria-label="Prints" emptyText="No prints yet.">
        {[]}
      </FactList>,
    )
    expect(html).toBe('<p data-slot="fact-list-empty" class="type-body text-muted-foreground">No prints yet.</p>')
  })

  it('shows the list when it has items', () => {
    const html = render(
      <FactList aria-label="Prints" emptyText="No prints yet.">
        <FactListItem>Shelf bracket</FactListItem>
      </FactList>,
    )
    expect(html).toContain('<ul data-slot="fact-list" aria-label="Prints"')
    expect(html).not.toContain('No prints yet.')
  })

  it('keeps an empty list without emptyText as it was', () => {
    expect(render(<FactList aria-label="Prints">{[]}</FactList>)).toContain('<ul data-slot="fact-list"')
  })
})

describe('the list fact draws through FactListItem', () => {
  it('links, a removed item and a meta line', () => {
    const html = render(
      factValue({
        kind: 'list',
        items: [
          { name: 'A discussion', to: '/discussions/3' },
          { name: 'Gone', to: '/discussions/4', removed: true, meta: 'Deleted May 1' },
        ],
      }),
    )
    expect(html).toContain('href="/discussions/3"')
    expect(html).not.toContain('href="/discussions/4"')
    expect(html).toContain('>Removed</span>')
    expect(html).toContain('Deleted May 1')
  })
})
