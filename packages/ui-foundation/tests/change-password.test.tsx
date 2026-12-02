// Change Password: the form's schema, the gateway call's answers as
// AppErrors (against the mock handlers, which mirror the backend), and the
// form's markup. Typing, the server's field errors on their fields and the
// toast are the template's e2e/change-password.spec.ts.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { changePassword } from '../src/api/gateway/auth'
import { AuthContext, type AuthContextValue } from '../src/auth/auth-context'
import { authHandlers, MOCK_PASSWORD, MOCK_USER, resetMockAuth, setMockAuthenticated } from '../src/mocks'
import { ChangePasswordForm, ChangePasswordRoute } from '../src/routes/change-password'
import { changePasswordFormSchema } from '../src/routes/change-password-schema'

const server = setupServer(...authHandlers)
// MSW's fetch, taken once it is listening.
let realFetch: typeof fetch
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' })
  realFetch = globalThis.fetch
})
afterEach(() => server.resetHandlers())
afterAll(() => server.close())
beforeEach(() => {
  resetMockAuth()
  // The gateway asks for /api/...; node's fetch needs an origin.
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => realFetch(new URL(input, 'http://localhost'), init))
})
afterEach(() => vi.unstubAllGlobals())

const NEW_PASSWORD = 'a-brand-new-password'

async function rejection(promise: Promise<unknown>) {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('expected a rejection')
}

describe('changePasswordFormSchema', () => {
  const valid = { currentPassword: 'old', newPassword: NEW_PASSWORD, confirmNewPassword: NEW_PASSWORD }

  it('passes matching new passwords of 8 or more characters', () => {
    expect(changePasswordFormSchema.safeParse(valid).success).toBe(true)
  })

  it('puts a mismatch on the confirmation', () => {
    const result = changePasswordFormSchema.safeParse({ ...valid, confirmNewPassword: 'something-else' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => [issue.path, issue.message])).toEqual([
      [['confirmNewPassword'], 'Passwords do not match'],
    ])
  })

  it('wants a new password of at least 8 characters and the current one', () => {
    const result = changePasswordFormSchema.safeParse({ currentPassword: '', newPassword: 'short', confirmNewPassword: 'short' })
    expect(result.error?.issues.map((issue) => issue.path[0]).sort()).toEqual(['currentPassword', 'newPassword'])
  })
})

describe('the changePassword gateway call', () => {
  it('resolves on 204, and the next sign-in takes the new password only', async () => {
    await changePassword({ currentPassword: MOCK_PASSWORD, newPassword: NEW_PASSWORD })
    const login = (password: string) =>
      realFetch('http://localhost/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: MOCK_USER.email, password }),
      })
    expect((await login(MOCK_PASSWORD)).status).toBe(401)
    expect((await login(NEW_PASSWORD)).status).toBe(200)
  })

  it('makes a wrong current password a field error, not an auth error', async () => {
    const error = await rejection(changePassword({ currentPassword: 'not-it-at-all', newPassword: NEW_PASSWORD }))
    expect(error).toMatchObject({ kind: 'validation', fieldErrors: { currentPassword: ["That isn't your current password."] } })
  })

  it('makes a too-short new password a field error', async () => {
    const error = await rejection(changePassword({ currentPassword: MOCK_PASSWORD, newPassword: 'short' }))
    expect(error).toMatchObject({ kind: 'validation', fieldErrors: { newPassword: [expect.any(String)] } })
  })

  it('is an auth error when signed out', async () => {
    setMockAuthenticated(false)
    const error = await rejection(changePassword({ currentPassword: MOCK_PASSWORD, newPassword: NEW_PASSWORD }))
    expect(error).toMatchObject({ kind: 'auth' })
  })

  it("is rate_limited with the server's Retry-After", async () => {
    server.use(
      http.post('*/api/auth/password', () =>
        HttpResponse.json(
          { detail: 'Too many sign-in attempts. Try again in 5 minutes.' },
          { status: 429, headers: { 'Retry-After': '300' } },
        ),
      ),
    )
    const error = await rejection(changePassword({ currentPassword: 'x', newPassword: NEW_PASSWORD }))
    expect(error).toMatchObject({ kind: 'rate_limited', retryAfterSeconds: 300 })
  })
})

describe('ChangePasswordForm', () => {
  const auth: AuthContextValue = {
    user: MOCK_USER,
    status: 'authenticated',
    error: null,
    retry: () => {},
    login: async () => ({ status: 'signed-in' }),
    submitTotp: async () => ({ status: 'signed-in' }),
    logout: async () => {},
    register: async () => {},
    changePassword: async () => {},
  }
  const render = (element: React.ReactElement) =>
    renderToStaticMarkup(
      <QueryClientProvider client={new QueryClient()}>
        <AuthContext.Provider value={auth}>{element}</AuthContext.Provider>
      </QueryClientProvider>,
    )

  it('has the three fields in Title Case, with the autocomplete password managers need', () => {
    const html = render(<ChangePasswordForm />)
    for (const label of ['Current Password', 'New Password', 'Confirm New Password']) {
      expect(html).toContain(`>${label}</label>`)
    }
    expect(html.match(/autocomplete="current-password"/gi)).toHaveLength(1)
    expect(html.match(/autocomplete="new-password"/gi)).toHaveLength(2)
    // The account, for the password manager, hidden.
    expect(html).toMatch(/<input[^>]*autocomplete="username"[^>]*hidden=""/i)
    expect(html).toContain(`value="${MOCK_USER.email}"`)
    expect(html).toContain('>Change Password</button>')
  })

  it('is a page with a heading on the route', () => {
    expect(render(<ChangePasswordRoute />)).toContain('<h1 class="sr-only">Change Password</h1>')
  })
})
