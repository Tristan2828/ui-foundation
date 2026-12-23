// Exposes the running MSW worker, plus the handler-building functions, on
// `window` so Playwright specs can force loading/empty/error/validation
// states via worker.use(...), and applies a pre-navigation override if a
// spec set one (see ./override.ts for the protocol).
//
// Only ever wired when MSW mocking itself is active (the app's main.tsx
// checks mock mode first) — there is no real backend or real data behind
// this in that mode, so there is nothing sensitive to expose.
import { delay, http, HttpResponse } from 'msw'
import type { SetupWorker } from 'msw/browser'
import { isMockAuthenticated, setMockAuthenticated } from './auth'
import './override'

// Answered with nobody signed in: signing in, and which data this is.
const NO_SIGN_IN_NEEDED = /\/api\/(auth\/.*|environment)$/

export function exposeMswForE2E(worker: SetupWorker): void {
  let gated = false
  const endSignIn = () => {
    setMockAuthenticated(false)
    if (gated) return
    gated = true
    // In front of the app's own handlers, which may not check who is
    // signed in; signed in again, it hands every request on to them.
    worker.use(
      http.all('*/api/*', ({ request }) => {
        if (isMockAuthenticated() || NO_SIGN_IN_NEEDED.test(new URL(request.url).pathname)) return undefined
        return HttpResponse.json({ detail: 'Session expired or invalid' }, { status: 401 })
      }),
    )
  }
  window.__msw = { worker, http, HttpResponse, delay, endSignIn }

  const override = window.__E2E_MSW_OVERRIDE__
  if (override) {
    // A held override answers once the test releases it: requests made
    // before then wait, any made after go straight through.
    const held: (() => void)[] = []
    window.__E2E_MSW_RELEASE__ = () => {
      window.__E2E_MSW_RELEASED__ = true
      for (const go of held.splice(0)) go()
    }
    // Counted here, not with MSW's own `once`, which is spent by the first
    // request on the path even when its query doesn't match.
    let answered = false
    worker.use(
      http[override.method](override.path, async ({ request }) => {
        // Returning nothing hands the request to the next handler: the app's
        // normal mocks.
        if (override.query && !hasQuery(new URL(request.url).searchParams, override.query)) return undefined
        if (override.once && answered) return undefined
        answered = true
        if (override.hold && !window.__E2E_MSW_RELEASED__) await new Promise<void>((go) => held.push(go))
        if (override.delayMs) await delay(override.delayMs)
        if (override.bodyBase64 !== undefined) {
          const bytes = Uint8Array.from(atob(override.bodyBase64), (character) => character.charCodeAt(0))
          return new HttpResponse(bytes, {
            status: override.status ?? 200,
            headers: { 'Content-Type': override.contentType ?? 'application/octet-stream', ...override.headers },
          })
        }
        return HttpResponse.json(override.body ?? {}, { status: override.status ?? 200, headers: override.headers })
      }),
    )
  }
}

function hasQuery(params: URLSearchParams, query: Record<string, string>): boolean {
  return Object.entries(query).every(([name, value]) => params.getAll(name).includes(value))
}
