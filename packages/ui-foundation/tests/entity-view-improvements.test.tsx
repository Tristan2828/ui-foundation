// A view's sections keyed by tab and title, and a status fact drawn as its icon: two tabs can each have a
// "Notes" with no warning, and two sections sharing a tab and a title get
// keys of their own (so their state never mixes) while development warns
// about them.
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EntityView, type EntityViewSection } from '../src/components/app/entity-view'
import { factValue } from '../src/components/app/entity-view-facts'
import { keySections, sectionKey } from '../src/components/app/entity-view-section-keys'

const render = (sections: EntityViewSection[]) =>
  renderToStaticMarkup(
    <MemoryRouter>
      <EntityView isLoading={false} back={{ to: '/', label: 'Projects' }} title="Office move" sections={sections} />
    </MemoryRouter>,
  )

afterEach(() => vi.restoreAllMocks())

describe('section keys', () => {
  it('are the tab and title, numbered after the first when two share both', () => {
    const a = { title: 'Notes', tab: 'Plan' }
    const b = { title: 'Notes', tab: 'Log' }
    const c = { title: 'Notes', tab: 'Plan' }
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    keySections([a, b, c])
    expect(new Set([sectionKey(a), sectionKey(b), sectionKey(c)]).size).toBe(3)
    expect(sectionKey(c)).toMatch(/#2$/)
  })

  it('draw both sections titled alike, keyed apart, warning in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const html = render([
      { title: 'Notes', content: <p>First notes</p> },
      { title: 'Notes', content: <p>Second notes</p> },
    ])
    expect(html).toContain('First notes')
    expect(html).toContain('Second notes')
    expect(warn.mock.calls.flat().join(' ')).toMatch(/two sections are titled "Notes"/)
  })

  it("don't warn for the same title on two tabs", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render([
      { title: 'Notes', tab: 'Plan', content: <p>Plan notes</p> },
      { title: 'Notes', tab: 'Log', content: <p>Log notes</p> },
    ])
    expect(warn).not.toHaveBeenCalled()
  })
})

describe('a status fact as its icon', () => {
  const fact = { kind: 'status', status: 'done', word: 'Owned', iconOnly: true } as const
  const html = (printed: boolean) => renderToStaticMarkup(<MemoryRouter>{factValue(fact, 'Owned', printed)}</MemoryRouter>)

  it('draws the icon with the word for a screen reader', () => {
    expect(html(false)).toContain('data-icon-only')
    expect(html(false)).toContain('<span class="sr-only">Owned</span>')
  })

  it('prints the word', () => {
    expect(html(true)).not.toContain('data-icon-only')
    expect(html(true)).toContain('>Owned</span>')
  })

  it('draws the word without iconOnly', () => {
    expect(renderToStaticMarkup(<MemoryRouter>{factValue({ kind: 'status', status: 'done', word: 'Owned' })}</MemoryRouter>)).not.toContain('data-icon-only')
  })
})
