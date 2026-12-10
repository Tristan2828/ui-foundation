// Timeline's four states by markup: loading (skeleton rows in its grid),
// an error (ErrorState, Try Again with onRetry), empty, and the entries.
// That the skeleton's rows sit where the entries land is
// e2e/timeline.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Timeline, type TimelineItem } from '../src/components/app/timeline'

const ITEMS: TimelineItem[] = [{ id: 'a', date: 'Nov 2', body: 'Visit booked.' }]
const FAILED = { kind: 'network' as const, message: "Couldn't reach the server." }

describe('Timeline states', () => {
  it('loading: three skeleton rows, busy and named, no entries', () => {
    const html = renderToStaticMarkup(<Timeline label="Changes" items={ITEMS} isLoading />)
    expect(html).toContain('data-state="loading"')
    expect(html).toMatch(/aria-busy="true"[^>]*aria-label="Changes"/)
    expect((html.match(/data-slot="timeline-item"/g) ?? []).length).toBe(3)
    expect(html).toContain('data-slot="skeleton"')
    expect(html).not.toContain('Visit booked.')
  })

  it('an error: ErrorState in its place, with Try Again given onRetry; it wins over loading', () => {
    const html = renderToStaticMarkup(<Timeline label="Changes" items={ITEMS} isLoading error={FAILED} onRetry={() => {}} />)
    expect(html).toContain('data-state="error"')
    expect(html).toContain('Try Again')
    expect(html).not.toContain('data-state="loading"')
    expect(html).not.toContain('Visit booked.')
  })

  it('empty and loaded are as before', () => {
    expect(renderToStaticMarkup(<Timeline label="Changes" items={[]} />)).toContain('Nothing yet')
    const html = renderToStaticMarkup(<Timeline label="Changes" items={ITEMS} />)
    expect(html).toContain('Visit booked.')
    expect(html).not.toContain('data-state=')
  })
})

describe('Timeline edited in place', () => {
  it('an entry with an editor gets an Edit button named for its date; at rest no form shows', () => {
    const html = renderToStaticMarkup(
      <Timeline label="Visits" items={[{ ...ITEMS[0], editor: () => <input aria-label="Note" /> }]} />,
    )
    expect(html).toContain('aria-label="Edit the Nov 2 entry"')
    expect(html).not.toContain('aria-label="Note"')
  })

  it('add: the Add button above the entries, and above "Nothing yet" when there are none', () => {
    const add = { label: 'Add a Visit', editor: () => null }
    const html = renderToStaticMarkup(<Timeline label="Visits" items={ITEMS} add={add} />)
    expect(html.indexOf('Add a Visit')).toBeLessThan(html.indexOf('Visit booked.'))
    const empty = renderToStaticMarkup(<Timeline label="Visits" items={[]} add={add} />)
    expect(empty).toContain('Add a Visit')
    expect(empty).toContain('Nothing yet')
  })
})
