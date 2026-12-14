// exposeMswForE2E's pre-navigation override (src/mocks/e2e-hooks.ts),
// run through MSW's own handler with requests made here: which requests
// it answers, and which it hands on to the app's normal mocks.
import type { RequestHandler } from 'msw'
import type { SetupWorker } from 'msw/browser'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { MswOverride } from '../src/mocks/override'

const { exposeMswForE2E } = await import('../src/mocks/e2e-hooks')

let handler: RequestHandler

function install(override: MswOverride) {
  ;(globalThis as { window?: unknown }).window = { __E2E_MSW_OVERRIDE__: override }
  const worker = { use: (next: RequestHandler) => (handler = next) } as unknown as SetupWorker
  exposeMswForE2E(worker)
}

// The status the override answers with, or undefined when it hands the
// request on to the next handler.
async function answer(url: string): Promise<number | undefined> {
  const result = await handler.run({ request: new Request(url), requestId: crypto.randomUUID() })
  return result?.response?.status
}

beforeEach(() => {
  ;(globalThis as { window?: unknown }).window = undefined
})
afterEach(() => {
  delete (globalThis as { window?: unknown }).window
})

describe('exposeMswForE2E override', () => {
  it('answers every request on its path by default', async () => {
    install({ method: 'get', path: '*/api/things', status: 500 })
    expect(await answer('http://app.test/api/things')).toBe(500)
    expect(await answer('http://app.test/api/things?limit=5')).toBe(500)
  })

  it('once: answers the first request, then hands the rest on', async () => {
    install({ method: 'get', path: '*/api/things', status: 500, once: true })
    expect(await answer('http://app.test/api/things')).toBe(500)
    expect(await answer('http://app.test/api/things')).toBeUndefined()
  })

  it('query: hands on a request on the same path with other parameters', async () => {
    install({ method: 'get', path: '*/api/things', status: 500, query: { sort: 'name:asc', limit: '20' } })
    expect(await answer('http://app.test/api/things?limit=5')).toBeUndefined()
    expect(await answer('http://app.test/api/things?sort=name%3Aasc')).toBeUndefined()
    expect(await answer('http://app.test/api/things?offset=0&limit=20&sort=name%3Aasc')).toBe(500)
  })

  it('query with once: a request the shell makes first leaves the one answer for the screen', async () => {
    install({ method: 'get', path: '*/api/things', status: 500, once: true, query: { sort: 'name:asc' } })
    expect(await answer('http://app.test/api/things?limit=5')).toBeUndefined()
    expect(await answer('http://app.test/api/things?sort=name%3Aasc')).toBe(500)
    expect(await answer('http://app.test/api/things?sort=name%3Aasc')).toBeUndefined()
  })

  it('query: a repeated parameter matches any of its values', async () => {
    install({ method: 'get', path: '*/api/things', status: 500, query: { tags: 'b' } })
    expect(await answer('http://app.test/api/things?tags=a&tags=b')).toBe(500)
    expect(await answer('http://app.test/api/things?tags=a')).toBeUndefined()
  })
})
