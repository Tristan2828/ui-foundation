import { test as base } from '@playwright/test'
import { watchPageErrors, type PageErrorsOption } from '../src/testing/page-errors'

// The package's own specs import `test` and `expect` from here: Playwright's,
// with a `page` that fails the test on an uncaught error or a
// `console.error` (the same check as the /testing entry point's `test`).
// A fixture id the harness doesn't have logs one, so a spec can't pass on
// the "No fixture" page. `test.use({ pageErrors: { allow: [/pattern/] } })`
// allows an error a test causes on purpose.
export { expect } from '@playwright/test'

export const test = base.extend<{ pageErrors: PageErrorsOption }>({
  pageErrors: ['fail', { option: true }],
  page: async ({ page, pageErrors }, provide) => {
    const errors = watchPageErrors(page, pageErrors)
    await provide(page)
    errors.check()
  },
})
