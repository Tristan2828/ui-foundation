// ErrorState's buttons by kind: Try Again only for the kinds a retry can
// fix (network, server, rate_limited, conflict), never for notfound, auth
// or validation; a lapsed sign-in at a proxy in front of the app (kind
// proxy_auth) offers Sign In Again and never a retry, whether or not the
// screen passed onRetry; `back` is the way out, a link or a button.
// Pressing them, the pending retry and axe in both themes are
// e2e/error-state.spec.ts and e2e/fixtures-visual.spec.ts.
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import type { AppError } from '../src/api/contracts'
import { ERROR_TITLE_BY_KIND, retryHelps } from '../src/components/app/error-kinds'
import { ErrorState } from '../src/components/app/error-state'

const LAPSED: AppError = { kind: 'proxy_auth', message: 'Your sign-in has expired. Reload the page to sign in again.' }
const KINDS = ['network', 'server', 'notfound', 'auth', 'rate_limited', 'conflict', 'validation', 'proxy_auth'] as const satisfies readonly AppError['kind'][]

describe('ErrorState', () => {
  it('a lapsed proxy sign-in: its title and message, Sign In Again, no retry', () => {
    const html = renderToStaticMarkup(<ErrorState error={LAPSED} onRetry={() => {}} />)
    expect(html).toContain('Sign-in expired')
    expect(html).toContain(LAPSED.message)
    expect(html).toContain('Sign In Again')
    expect(html).not.toContain('Try Again')
  })

  it('offers Sign In Again with no onRetry too, and in the compact size', () => {
    const html = renderToStaticMarkup(<ErrorState error={LAPSED} size="compact" />)
    expect(html).toContain('data-size="compact"')
    expect(html).toContain('Sign In Again')
  })

  it.each(['network', 'server', 'rate_limited', 'conflict'] as const)(
    'kind %s offers Try Again (with onRetry) and never Sign In Again',
    (kind) => {
      const html = renderToStaticMarkup(<ErrorState error={{ kind, message: 'x' }} onRetry={() => {}} />)
      expect(html).toContain('Try Again')
      expect(html).not.toContain('Sign In Again')
    },
  )

  it.each(['notfound', 'auth', 'validation'] as const)('kind %s never offers Try Again, even with onRetry', (kind) => {
    const html = renderToStaticMarkup(<ErrorState error={{ kind, message: 'x' }} onRetry={() => {}} />)
    expect(html).not.toContain('Try Again')
    expect(html).not.toContain('Sign In Again')
  })

  it('every kind has a title, and only the retryable four offer a retry', () => {
    expect(KINDS.filter(retryHelps)).toEqual(['network', 'server', 'rate_limited', 'conflict'])
    for (const kind of KINDS) {
      const html = renderToStaticMarkup(<ErrorState error={{ kind, message: 'x' }} />)
      expect(html).toContain(ERROR_TITLE_BY_KIND[kind])
      expect(html).toContain(`data-kind="${kind}"`)
    }
  })

  it('a missing record with `back` as a link: Not found, its message, Back To Widgets, data-state notfound', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ErrorState error={{ kind: 'notfound', message: 'No widget 7.' }} onRetry={() => {}} back={{ label: 'Widgets', to: '/widgets' }} />
      </MemoryRouter>,
    )
    expect(html).toContain('Not found')
    expect(html).toContain('No widget 7.')
    expect(html).toMatch(/<a[^>]*href="\/widgets"[^>]*>Back To Widgets<\/a>/)
    expect(html).toContain('data-state="notfound"')
    expect(html).not.toContain('Try Again')
  })

  it('`back` as a button (a dialog close) sits beside Try Again for a retryable kind', () => {
    const html = renderToStaticMarkup(
      <ErrorState error={{ kind: 'network', message: 'x' }} onRetry={() => {}} back={{ label: 'Projects', onClick: () => {} }} />,
    )
    expect(html).toContain('Try Again')
    expect(html).toMatch(/<button[^>]*>Back To Projects<\/button>/)
    expect(html).toContain('data-state="error"')
  })
})
