// <Markdown appLinks>: a link into the app opens in this tab (through the
// router when there is one), one out of it in a new tab; without the prop
// every link opens in a new tab, as before (src/lib/app-link.ts).
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { Markdown } from '../src/components/app/markdown'
import { appAddress } from '../src/lib/app-link'

const ORIGIN = 'https://app.example.com'

describe('appAddress', () => {
  it('a path, a relative address or the page own origin is in the app', () => {
    expect(appAddress('/tasks/3', ORIGIN, `${ORIGIN}/tasks`)).toBe('/tasks/3')
    expect(appAddress('/tasks/3?tab=notes#steps', ORIGIN, `${ORIGIN}/`)).toBe('/tasks/3?tab=notes#steps')
    expect(appAddress('7', ORIGIN, `${ORIGIN}/tasks/3`)).toBe('/tasks/7')
    expect(appAddress(`${ORIGIN}/tasks/3`, ORIGIN, `${ORIGIN}/`)).toBe('/tasks/3')
  })

  it('another site, a protocol-relative address or mailto: leaves it', () => {
    expect(appAddress('https://example.org/x', ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(appAddress('//example.org/x', ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(appAddress('mailto:a@example.com', ORIGIN, `${ORIGIN}/`)).toBeNull()
    expect(appAddress('http://app.example.com/x', ORIGIN, `${ORIGIN}/`)).toBeNull()
  })

  it('with no page, only a path counts', () => {
    expect(appAddress('/tasks/3')).toBe('/tasks/3')
    expect(appAddress('//example.org/x')).toBeNull()
    expect(appAddress('https://example.org/x')).toBeNull()
  })
})

const NOTE = 'See [task 3](/tasks/3) and [the site](https://example.org/x).'
const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const newTab = (html: string) => (html.match(/target="_blank"/g) ?? []).length

describe('<Markdown appLinks>', () => {
  it('opens a path in this tab, with no new-tab note; the other link keeps its new tab', () => {
    for (const html of [render(<Markdown appLinks>{NOTE}</Markdown>), render(<Markdown inline appLinks>{NOTE}</Markdown>)]) {
      const link = html.match(/<a [^>]*href="\/tasks\/3"[^>]*>/)?.[0] ?? ''
      expect(link).toContain('data-app-link=""')
      expect(link).not.toContain('target=')
      expect(newTab(html)).toBe(1)
      expect((html.match(/opens in a new tab/g) ?? []).length).toBe(1)
    }
  })

  it('outside a router, a plain link in this tab', () => {
    const html = renderToStaticMarkup(<Markdown appLinks>{NOTE}</Markdown>)
    const link = html.match(/<a [^>]*href="\/tasks\/3"[^>]*>/)?.[0] ?? ''
    expect(link).toContain('data-app-link')
    expect(link).not.toContain('target=')
    expect(link).not.toContain('data-discover')
  })

  it('without it, every link opens in a new tab', () => {
    expect(newTab(render(<Markdown>{NOTE}</Markdown>))).toBe(2)
    expect(newTab(render(<Markdown inline>{NOTE}</Markdown>))).toBe(2)
  })
})
