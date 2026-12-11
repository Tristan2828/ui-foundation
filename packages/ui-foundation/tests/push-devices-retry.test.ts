// The device list's query tries again only what might answer differently:
// a network error, twice. A 401, a 404 (push off on the server), a 422 or
// a 500 is the answer, shown at once.
import { describe, expect, it } from 'vitest'
import type { AppError } from '../src/api/contracts'
import { pushDevicesQuery } from '../src/hooks/use-push-devices'

const error = (kind: AppError['kind']): AppError => ({ kind, message: kind })

describe('the push device list retries', () => {
  it('a network error, twice', () => {
    expect(pushDevicesQuery.retry(0, error('network'))).toBe(true)
    expect(pushDevicesQuery.retry(1, error('network'))).toBe(true)
    expect(pushDevicesQuery.retry(2, error('network'))).toBe(false)
  })

  it('never an answer that will not change', () => {
    for (const kind of ['auth', 'notfound', 'validation', 'server', 'conflict', 'rate_limited', 'proxy_auth'] as const) {
      expect(pushDevicesQuery.retry(0, error(kind))).toBe(false)
    }
  })
})
