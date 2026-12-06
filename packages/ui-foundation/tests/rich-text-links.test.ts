// Following a link from the rich-text editor (src/components/app/rich-text-links.ts):
// the key held to open one (Ctrl, Cmd on a Mac), what a hover says, and
// that only an address a link may have is opened, in a new tab with no
// way back to this page.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { followHint, followKeyHeld, openLinkInNewTab } from '../src/components/app/rich-text-links'

const click = (keys: { ctrlKey?: boolean; metaKey?: boolean }) => ({ ctrlKey: false, metaKey: false, ...keys }) as MouseEvent

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('following a link', () => {
  it('is Ctrl+click on Windows and Linux, Cmd+click on a Mac', () => {
    vi.stubGlobal('navigator', { platform: 'Win32', userAgent: '' })
    expect(followKeyHeld(click({ ctrlKey: true }))).toBe(true)
    expect(followKeyHeld(click({ metaKey: true }))).toBe(false)
    expect(followHint('https://example.com/a')).toBe('https://example.com/a\nCtrl+click to open')
    vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: '' })
    expect(followKeyHeld(click({ metaKey: true }))).toBe(true)
    // Ctrl+click on a Mac is the context menu's.
    expect(followKeyHeld(click({ ctrlKey: true }))).toBe(false)
    expect(followHint('https://example.com/a')).toBe('https://example.com/a\n⌘+click to open')
  })

  it('opens a web or email address in a new tab, with noopener and noreferrer', () => {
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    expect(openLinkInNewTab('https://example.com/setup')).toBe(true)
    expect(openLinkInNewTab('mailto:someone@example.com')).toBe(true)
    expect(open.mock.calls).toEqual([
      ['https://example.com/setup', '_blank', 'noopener,noreferrer'],
      ['mailto:someone@example.com', '_blank', 'noopener,noreferrer'],
    ])
  })

  it('never opens an address that could run code or reach a file', () => {
    const open = vi.fn()
    vi.stubGlobal('window', { open })
    for (const written of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '//evil.example', '']) {
      expect(openLinkInNewTab(written)).toBe(false)
    }
    expect(open).not.toHaveBeenCalled()
  })
})
