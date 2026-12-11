// onUnhandledMockRequest, mock mode's answer to a request no handler
// matched: one to the app's own /api is an error naming the method and
// path and an ordinary 501, never a pass to the dev server (whose
// index.html reads as a lost session). The template's e2e/msw-boot.spec.ts
// checks the same through a real worker.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { onUnhandledMockRequest } from '../src/mocks/start-worker'

const ORIGIN = 'http://localhost:4180'

function answer(url: string, method = 'GET'): { thrown: unknown; logged: string[] } {
  const logged: string[] = []
  const spy = vi.spyOn(console, 'error').mockImplementation((line: unknown) => void logged.push(String(line)))
  let thrown: unknown
  try {
    onUnhandledMockRequest(new Request(url, { method }), ORIGIN)
  } catch (error) {
    thrown = error
  } finally {
    spy.mockRestore()
  }
  return { thrown, logged }
}

afterEach(() => vi.restoreAllMocks())

describe('onUnhandledMockRequest', () => {
  it('answers an unhandled /api request 501, naming its method and path, and logs it as an error', async () => {
    const { thrown, logged } = answer(`${ORIGIN}/api/gadgets/7?view=full`, 'PATCH')
    expect(logged).toHaveLength(1)
    expect(logged[0]).toContain('No mock handler for PATCH /api/gadgets/7')
    expect(thrown).toBeInstanceOf(Response)
    const response = thrown as Response
    expect(response.status).toBe(501)
    expect(response.headers.get('content-type')).toContain('application/json')
    expect(await response.json()).toEqual({ detail: logged[0] })
  })

  it('passes on anything else: assets, another origin, a path that only starts like /api', () => {
    for (const url of [`${ORIGIN}/src/main.tsx`, 'https://fonts.example.com/api/font', `${ORIGIN}/apiary`]) {
      expect(answer(url)).toEqual({ thrown: undefined, logged: [] })
    }
  })
})
