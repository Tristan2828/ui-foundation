// The options startMockWorker gives worker.start(), on the installed MSW:
// 2 reads `onUnhandledRequest`, 3 reads `onUnhandledFrame`, and a name MSW
// doesn't read would leave an unhandled /api request to the network. Node's
// setupServer takes the same option as the worker.
import { setupServer } from 'msw/node'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { unhandledRequestOptions } from '../src/mocks/start-worker'

// .test never resolves, so a request that isn't answered here fails.
const ORIGIN = 'http://app.test'
const server = setupServer()

beforeAll(() => {
  vi.stubGlobal('location', { origin: ORIGIN })
  server.listen(unhandledRequestOptions)
})
afterEach(() => vi.restoreAllMocks())
afterAll(() => {
  server.close()
  vi.unstubAllGlobals()
})

describe('unhandledRequestOptions', () => {
  it('answers an unhandled /api request 501 on the installed MSW', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const response = await fetch(`${ORIGIN}/api/gadgets/7`, { method: 'DELETE' })
    expect(response.status).toBe(501)
    expect((await response.json()).detail).toContain('No mock handler for DELETE /api/gadgets/7')
    expect(logged).toHaveBeenCalledTimes(1)
  })

  it('answers the same through either name, and passes on a frame that is no request', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const request = new Request(`${ORIGIN}/api/gadgets`)
    const thrownBy = (run: () => void) => {
      try {
        run()
      } catch (error) {
        return error
      }
    }
    expect(thrownBy(() => unhandledRequestOptions.onUnhandledRequest(request))).toBeInstanceOf(Response)
    expect(thrownBy(() => unhandledRequestOptions.onUnhandledFrame({ frame: { protocol: 'http', data: { request } } }))).toBeInstanceOf(Response)
    expect(thrownBy(() => unhandledRequestOptions.onUnhandledFrame({ frame: { protocol: 'ws', data: { connection: {} } } }))).toBeUndefined()
  })
})
