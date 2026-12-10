// WidgetCard and OverviewPage's parts take the query they show: loading,
// the error with Try Again, and empty (a page with no items, or
// isEmpty(data)) come from it, and a flag given beside it wins. A group's
// storageKey makes its cards with an id collapsible. Folding, remembering
// and the hub grid in a browser are e2e/widget-hub.spec.ts's.
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AppError } from '../src/api/contracts'
import { hasNoRows, queryFlags } from '../src/components/app/query-state'
import { WidgetCard, WidgetCardGroup } from '../src/components/app/widget-card'
import { OverviewPage } from '../src/components/app/overview-page'

const ERROR: AppError = { kind: 'network', message: 'No connection.' }
const render = (node: React.ReactNode) => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const card = (query: object, extra: object = {}) =>
  render(
    <WidgetCard title="Ready" emptyMessage="Nothing waiting" query={query as never} {...extra}>
      <p>the rows</p>
    </WidgetCard>,
  )

describe('WidgetCard query', () => {
  it('loading from the query', () => {
    expect(card({ isLoading: true })).toContain('data-state="loading"')
  })

  it('the error from the query, with Try Again', () => {
    const html = card({ isLoading: false, error: ERROR, refetch: () => Promise.resolve() })
    expect(html).toContain('data-state="error"')
    expect(html).toContain('Connection problem')
    expect(html).toContain('Try Again')
  })

  it('empty from a page with no items, or a list with nothing in it', () => {
    expect(card({ isLoading: false, data: { items: [] } })).toContain('Nothing waiting')
    expect(card({ isLoading: false, data: [] })).toContain('Nothing waiting')
    expect(card({ isLoading: false, data: { items: [1] } })).toContain('the rows')
  })

  it('isEmpty as a function of the data', () => {
    const query = { isLoading: false, data: { total: 0 } }
    expect(card(query, { isEmpty: (data: { total: number }) => data.total === 0 })).toContain('Nothing waiting')
    expect(card(query)).toContain('the rows')
  })

  it('flags given beside the query win', () => {
    expect(card({ isLoading: true }, { isLoading: false, isEmpty: false })).toContain('the rows')
    expect(card({ isLoading: false, data: { items: [] } }, { isEmpty: false })).toContain('the rows')
    expect(card({ isLoading: false, error: ERROR }, { error: null, isEmpty: false })).toContain('the rows')
  })

  it('without a query or flags, the card is loaded', () => {
    expect(render(<WidgetCard title="Ready" emptyMessage="x">rows</WidgetCard>)).toContain('data-state="success"')
  })
})

describe('queryFlags and hasNoRows', () => {
  it('maps refetch to a retry and keeps given flags', () => {
    let calls = 0
    const flags = queryFlags({ isLoading: false, refetch: () => void calls++ }, {})
    flags.onRetry?.()
    expect(calls).toBe(1)
    expect(queryFlags({ isLoading: true, error: ERROR }, { isLoading: false, error: null })).toMatchObject({ isLoading: false, error: null })
  })

  it('reads a page with no items and an empty list as no rows', () => {
    expect(hasNoRows({ items: [] })).toBe(true)
    expect(hasNoRows([])).toBe(true)
    expect(hasNoRows({ items: [1] })).toBe(false)
    expect(hasNoRows({ total: 0 })).toBe(false)
    expect(hasNoRows(undefined)).toBe(false)
  })
})

describe('WidgetCardGroup storageKey', () => {
  it('a card with an id folds without its own collapsible; one without an id, or collapsible false, does not', () => {
    const html = render(
      <WidgetCardGroup accordion={false} storageKey="app:hub" layout="grid">
        <WidgetCard id="ready" title="Ready" emptyMessage="x">rows</WidgetCard>
        <WidgetCard title="No id" emptyMessage="x">rows</WidgetCard>
        <WidgetCard id="fixed" title="Fixed" collapsible={false} emptyMessage="x">rows</WidgetCard>
      </WidgetCardGroup>,
    )
    expect(html.match(/aria-expanded=/g)).toHaveLength(1)
    expect(html).toContain('data-layout="grid"')
    expect(html).toContain('minmax(min(100%,var(--hub-card-min-width)),1fr)')
  })
})

describe('OverviewPage part query', () => {
  it("a part's loading and error come from its query", () => {
    const html = render(
      <OverviewPage
        title="Money"
        parts={[
          { id: 'a', title: 'Savings', to: '/a', value: '$1', query: { isLoading: true } },
          { id: 'b', title: 'Deals', to: '/b', value: '2', query: { isLoading: false, error: ERROR } },
        ]}
      />,
    )
    expect(html).toMatch(/data-slot="overview-tile" data-state="loading"/)
    expect(html).toMatch(/data-slot="overview-tile" data-state="error"/)
  })
})
