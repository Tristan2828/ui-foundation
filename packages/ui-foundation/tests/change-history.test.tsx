// ChangeHistory's words for each change, by markup. Opening Show and Show
// All, and the phone layout, are e2e/change-history.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ChangeHistory, type ChangeHistoryKey, type ChangeHistoryItem } from '../src/components/app/change-history'

const NOW = new Date(2026, 11, 7, 18, 0)
const KEYS: Record<string, ChangeHistoryKey> = {
  name: { label: 'Name', format: String },
  status: { label: 'Status', format: (value) => (value === 'playing' ? 'Playing' : 'Backlog') },
  notes: { label: 'Notes', format: String, long: true },
}
const describeKey = (key: string) => KEYS[key] ?? null

const change = (over: Partial<ChangeHistoryItem>): ChangeHistoryItem => ({
  id: '1',
  at: new Date(2026, 11, 5, 14, 3).toISOString(),
  action: 'update',
  byName: 'Example Person',
  viaChat: false,
  chatName: null,
  before: { status: 'backlog' },
  after: { status: 'playing' },
  ...over,
})

const render = (changes: ChangeHistoryItem[], extra: { footnote?: string; emptyText?: string } = {}) =>
  renderToStaticMarkup(<ChangeHistory changes={changes} noun="the game" describe={describeKey} now={NOW} {...extra} />)

// The markup's words, tags dropped, spaces folded.
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('ChangeHistory', () => {
  it('reads an update as who, then the label, the old value struck through, an arrow and the new one', () => {
    const html = render([change({})])
    expect(text(html)).toContain('Example Person Status from Backlog → to Playing')
    expect(html).toMatch(/<del[^>]*>Backlog<\/del>/)
    expect(html).toMatch(/<ins[^>]*>Playing<\/ins>/)
    expect(html).toContain('class="font-semibold">Example Person<')
  })

  it("words a create, a delete and a restore with the record's noun", () => {
    const words = text(
      render([
        change({ id: '3', action: 'restore', before: { name: 'A' }, after: { name: 'A' } }),
        change({ id: '2', action: 'delete', before: { name: 'A' }, after: { name: 'A' } }),
        change({ id: '1', action: 'create', before: null, after: { name: 'A', status: 'backlog' } }),
      ]),
    )
    expect(words).toContain('Example Person restored the game')
    expect(words).toContain('Example Person deleted the game')
    expect(words).toContain('Example Person added the game')
    // The whole record a create holds isn't drawn as lines.
    expect(words).not.toContain('Name')
  })

  it('says via the chat, and via an AI chat once the chat is gone', () => {
    expect(text(render([change({ viaChat: true, chatName: 'Claude' })]))).toContain('Example Person via Claude')
    expect(text(render([change({ viaChat: true, chatName: null })]))).toContain('Example Person via an AI chat')
    expect(text(render([change({})]))).not.toContain('via')
  })

  it('names a removed account Someone', () => {
    expect(text(render([change({ byName: null })]))).toMatch(/^Dec 5 Someone Status/)
  })

  it('says None for an empty value', () => {
    const words = text(render([change({ before: { name: '' }, after: { name: 'Harbor Light' } })]))
    expect(words).toContain('Name from None → to Harbor Light')
  })

  it('folds a long value behind Show, with its before and after under it', () => {
    const html = render([change({ before: { notes: 'One line.' }, after: { notes: 'One line.\nAnd another.' } })])
    expect(text(html)).toContain('Notes Changed Show')
    expect(html).toContain('aria-label="Show the Notes change"')
    expect(html).toContain('aria-expanded="false"')
    expect(html).toMatch(/hidden=""[^>]*>.*Before.*One line\..*After.*And another\./s)
  })

  it('leaves out the keys describe leaves out, an unchanged key, and an update with nothing left', () => {
    const words = text(
      render([
        change({ id: '2', before: { status: 'backlog', secret: 1 }, after: { status: 'playing', secret: 2 } }),
        change({ id: '1', before: { secret: 1, name: 'Same' }, after: { secret: 2, name: 'Same' } }),
      ]),
    )
    expect(words).not.toContain('secret')
    expect(words).not.toContain('Same')
    // One entry only: the second change had nothing to show.
    expect(words.match(/Example Person/g)).toHaveLength(1)
  })

  it('dates a change Today, in this year without one, and with the year before, the time on hover', () => {
    const html = render([
      change({ id: '3', at: new Date(2026, 11, 7, 9, 15).toISOString() }),
      change({ id: '2', at: new Date(2026, 11, 5, 14, 3).toISOString() }),
      change({ id: '1', at: new Date(2025, 10, 28, 9, 30).toISOString() }),
    ])
    expect(html).toMatch(/<time dateTime="2026-12-07" title="Dec 7, 2026, 9:15\sAM">Today<\/time>/)
    expect(html).toMatch(/<time dateTime="2026-12-05" title="Dec 5, 2026, 2:03\sPM">Dec 5<\/time>/)
    expect(html).toContain('>Nov 28, 2025</time>')
  })

  it('folds more than five changes behind Show All', () => {
    const many = Array.from({ length: 7 }, (_, i) => change({ id: String(i) }))
    const html = render(many)
    expect(html.match(/data-slot="change-history-change"/g)).toHaveLength(5)
    expect(html).toContain('Show All 7')
  })

  it('says No changes logged yet when empty, and takes its own words', () => {
    expect(text(render([]))).toBe('No changes logged yet')
    expect(text(render([], { emptyText: 'Nothing changed' }))).toBe('Nothing changed')
    // A footnote is for a history that stops short, never an empty one.
    expect(text(render([], { footnote: 'Showing the newest 200.' }))).not.toContain('newest')
  })

  it('puts the footnote under the list', () => {
    const words = text(render([change({})], { footnote: 'Showing the newest 200.' }))
    expect(words).toMatch(/Playing Showing the newest 200\.$/)
  })
})
