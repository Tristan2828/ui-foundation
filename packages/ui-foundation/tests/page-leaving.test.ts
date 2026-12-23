// A save started as the page goes asks the browser to finish it
// (`keepalive`) when its body fits the budget (src/lib/page-leaving.ts).
import { afterEach, describe, expect, it } from 'vitest'
import {
  KEEPALIVE_BUDGET_BYTES,
  KEEPALIVE_MAX_BYTES,
  clearPageLeaving,
  keepaliveFor,
  markPageLeaving,
  reserveKeepalive,
} from '../src/lib/page-leaving'

describe('keepalive while the page is leaving', () => {
  afterEach(() => clearPageLeaving())

  it('a save started just after the page starts leaving is kept alive', () => {
    markPageLeaving(1_000)
    expect(keepaliveFor('{"notes":"One"}', 1_500)).toBe(true)
  })

  it('not before the page leaves, nor long after (negative control)', () => {
    expect(keepaliveFor('{"notes":"One"}', 1_500)).toBe(false)
    markPageLeaving(1_000)
    expect(keepaliveFor('{"notes":"One"}', 10_000)).toBe(false)
  })

  it('a long note over the budget goes as an ordinary request', () => {
    markPageLeaving(1_000)
    expect(keepaliveFor(JSON.stringify({ notes: 'x'.repeat(KEEPALIVE_MAX_BYTES) }), 1_100)).toBe(false)
    expect(keepaliveFor(undefined, 1_100)).toBe(false)
  })
})

describe('the keepalive budget across requests', () => {
  afterEach(() => clearPageLeaving())

  it('counts the bytes of keepalive requests in flight, and frees them once answered', () => {
    markPageLeaving(1_000)
    const body = JSON.stringify({ notes: 'x'.repeat(25_000) })
    const first = reserveKeepalive(body, 1_100)
    const second = reserveKeepalive(body, 1_100)
    expect(first).not.toBeNull()
    expect(second).not.toBeNull()
    // A third of 25 KB would pass Chrome's 64 KB across them: an ordinary request.
    expect(reserveKeepalive(body, 1_100)).toBeNull()
    expect(keepaliveFor(body, 1_100)).toBe(false)
    first?.()
    first?.() // released once, however many calls
    const third = reserveKeepalive(body, 1_100)
    expect(third).not.toBeNull()
    expect(keepaliveFor(body, 1_100)).toBe(false)
    second?.()
    third?.()
    expect(keepaliveFor(body, 1_100)).toBe(true)
  })

  it('nothing is counted for a request that is not kept alive', () => {
    expect(reserveKeepalive('{"notes":"One"}', 1_100)).toBeNull()
    markPageLeaving(1_000)
    expect(KEEPALIVE_BUDGET_BYTES).toBeLessThan(64 * 1024)
  })
})
