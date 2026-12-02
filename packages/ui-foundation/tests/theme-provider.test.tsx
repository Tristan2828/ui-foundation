// ThemeProvider's script (#474): in the browser next-themes' inline script
// gets a data-block type, so React 19 doesn't warn "Encountered a script tag"
// (e2e/dev-console.spec.ts watches that in React's development build); a
// server render keeps the executable no-flash script; an app's own
// scriptProps win.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../src/components/theme-provider'

const scriptTag = (html: string) => html.match(/<script[^>]*>/)?.[0] ?? ''

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ThemeProvider', () => {
  it('keeps the executable no-flash script on a server render', () => {
    const html = renderToStaticMarkup(<ThemeProvider attribute="class">x</ThemeProvider>)
    expect(scriptTag(html)).toBe('<script>')
    expect(html).toContain('localStorage')
  })

  it('gives the script a data-block type in the browser', () => {
    vi.stubGlobal('window', {})
    const html = renderToStaticMarkup(<ThemeProvider attribute="class">x</ThemeProvider>)
    expect(scriptTag(html)).toContain('type="application/json"')
  })

  it("lets an app's own scriptProps win", () => {
    vi.stubGlobal('window', {})
    const html = renderToStaticMarkup(
      <ThemeProvider attribute="class" scriptProps={{ 'data-cfasync': 'false' }}>
        x
      </ThemeProvider>,
    )
    expect(scriptTag(html)).toContain('data-cfasync="false"')
    expect(scriptTag(html)).not.toContain('application/json')
  })
})
