// What a session change drops (src/auth/auth-provider.tsx, createSession):
// every cached query but the session's own, every mutation, and the records
// opened lately, whether the change is a sign-in, a sign-out, an expiry or
// a different person seen by a refetch of /auth/me (signed out and in as
// someone else in another tab). Signing out also forgets this device's
// push subscription, before the session ends so the backend can be told.
import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AuthUser } from '../src/auth/auth-context'
import { createSession } from '../src/auth/session'
import { readRecentRecords, rememberRecentRecord } from '../src/lib/search-palette'

const ALICE: AuthUser = { id: 1, name: 'Alice', email: 'alice@example.com' }
const BOB: AuthUser = { id: 2, name: 'Bob', email: 'bob@example.com' }
const AUTH_KEY = ['auth', 'me']

function fakeStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  }
}

let queryClient: QueryClient
beforeEach(() => {
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  vi.stubGlobal('window', { localStorage: fakeStorage() })
})
afterEach(() => {
  queryClient.clear()
  vi.unstubAllGlobals()
})

// Alice's data as the shell leaves it: a list, a mutation that failed and
// is still shown, a record she opened.
async function aliceWasHere() {
  queryClient.setQueryData(['widgets'], [{ id: 1, name: "Alice's widget" }])
  await queryClient
    .getMutationCache()
    .build(queryClient, { mutationFn: () => Promise.reject(new Error('refused')) })
    .execute(undefined)
    .catch(() => {})
  rememberRecentRecord({ title: "Alice's secret plan", to: '/notes/1' })
}

function aliceGone() {
  expect(queryClient.getQueryData(['widgets'])).toBeUndefined()
  expect(queryClient.getMutationCache().getAll()).toEqual([])
  expect(readRecentRecords()).toEqual([])
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('createSession', () => {
  it("a refetch of /auth/me that answers someone else drops the last person's data", async () => {
    const session = createSession(queryClient, { forgetPushDevice: async () => {} })
    const unwatch = session.watch()
    let signedIn = ALICE
    await queryClient.fetchQuery({ queryKey: AUTH_KEY, queryFn: () => signedIn })
    await aliceWasHere()
    // Tab 1 comes back into focus after another tab signed out and in as Bob.
    signedIn = BOB
    await queryClient.refetchQueries({ queryKey: AUTH_KEY, type: 'all' })
    await flush()
    expect(queryClient.getQueryData(AUTH_KEY)).toEqual(BOB)
    aliceGone()
    unwatch()
  })

  it('a refetch that answers the same person keeps everything', async () => {
    const session = createSession(queryClient, { forgetPushDevice: async () => {} })
    const unwatch = session.watch()
    await queryClient.fetchQuery({ queryKey: AUTH_KEY, queryFn: () => ALICE })
    await aliceWasHere()
    await queryClient.fetchQuery({ queryKey: AUTH_KEY, queryFn: () => ({ ...ALICE, name: 'Alice B.' }), staleTime: 0 })
    await flush()
    expect(queryClient.getQueryData(['widgets'])).toEqual([{ id: 1, name: "Alice's widget" }])
    expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
    expect(readRecentRecords()).toHaveLength(1)
    unwatch()
  })

  it('signing in drops the data of whoever was here before', async () => {
    const session = createSession(queryClient, { forgetPushDevice: async () => {} })
    await aliceWasHere()
    session.start(BOB)
    aliceGone()
    expect(queryClient.getQueryData(AUTH_KEY)).toEqual(BOB)
  })

  it('a session that ends (an expiry, or signing out) drops it too', async () => {
    const session = createSession(queryClient, { forgetPushDevice: async () => {} })
    session.start(ALICE)
    await aliceWasHere()
    session.end()
    aliceGone()
    expect(queryClient.getQueryData(AUTH_KEY)).toBeNull()
  })

  it('signing out forgets the push subscription first, then ends the session', async () => {
    const log: string[] = []
    const session = createSession(queryClient, {
      forgetPushDevice: async () => {
        log.push(`forget push, signed in as ${(queryClient.getQueryData(AUTH_KEY) as AuthUser | null)?.name}`)
      },
    })
    session.start(ALICE)
    await session.logout(async () => {
      log.push('logout request')
    })
    expect(log).toEqual(['forget push, signed in as Alice', 'logout request'])
    expect(queryClient.getQueryData(AUTH_KEY)).toBeNull()
  })

  it('signing out still ends the session on screen when the request fails, and rejects', async () => {
    const session = createSession(queryClient, { forgetPushDevice: () => Promise.reject(new Error('no worker')) })
    session.start(ALICE)
    await aliceWasHere()
    await expect(session.logout(() => Promise.reject({ kind: 'network', message: 'offline' }))).rejects.toMatchObject({
      kind: 'network',
    })
    aliceGone()
    expect(queryClient.getQueryData(AUTH_KEY)).toBeNull()
  })
})
