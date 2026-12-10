import type { Page } from '@playwright/test'

/**
 * What a test does about its page's errors: `'fail'` (the default) fails
 * the test on any, `'allow'` checks nothing, and `{ allow: [...] }` fails
 * on any whose text none of the patterns match.
 */
export type PageErrorsOption = 'fail' | 'allow' | { allow: readonly RegExp[] }

export type PageErrorsWatch = {
  /** Every error seen so far that the option doesn't allow, one line each. */
  errors: () => string[]
  /** Throws naming every error that the option doesn't allow. */
  check: () => void
}

// The browser's own line for a response with an error status, or a request
// that never got one. A test that sends a 401 or a 500 on purpose sees it;
// whether the app handled the answer is the test's to check, and a request
// that went past the mocks is `watchMswBypass`'s.
const NETWORK_LINE = /^Failed to load resource\b/

/**
 * Collects the page's uncaught errors (`pageerror`) and its
 * `console.error` lines. A page that threw, or that logged an error, isn't
 * one a passing test should vouch for: a component that crashed in an
 * effect, a fixture that isn't there, a React key warning. The browser's
 * "Failed to load resource" lines are left out.
 *
 * The `test` exported here runs it on every test's `page`; this is for a
 * page an app's own fixture opens. Call `check()` after the test.
 */
export function watchPageErrors(page: Page, option: PageErrorsOption = 'fail'): PageErrorsWatch {
  const seen: string[] = []
  const allowed = (text: string) =>
    option === 'allow' || (typeof option === 'object' && option.allow.some((pattern) => pattern.test(text)))

  page.on('pageerror', (error) => {
    const text = error.message || String(error)
    if (!allowed(text)) seen.push(`uncaught ${error.name || 'error'}: ${text}`)
  })
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (NETWORK_LINE.test(text) || allowed(text)) return
    const { url, lineNumber } = message.location()
    seen.push(`console.error: ${text}${url ? ` (${url}:${lineNumber})` : ''}`)
  })

  const errors = () => [...seen]
  return {
    errors,
    check: () => {
      if (seen.length === 0) return
      throw new Error(
        `The page had ${seen.length} error(s):\n` +
          errors().map((line) => `  ${line}`).join('\n') +
          '\nFix the error. One the test causes on purpose can be allowed by its text: ' +
          "test.use({ pageErrors: { allow: [/pattern/] } }), or test.use({ pageErrors: 'allow' }) for none checked.",
      )
    },
  }
}
