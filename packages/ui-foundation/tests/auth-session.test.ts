// What a session change drops (src/auth/auth-provider.tsx, createSession):
// every cached query but the session's own, every mutation, the toasts up
// and the records opened lately, whether the change is a sign-in, a sign-out or
// a different person seen by a refetch of /auth/me (signed out and in as
// someone else in another tab). Signing out also forgets this device's
// push subscription, before the session ends so the backend can be told.
import { QueryClient } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { toast } from 'sonner'
import type { AuthUser } from '../src/auth/auth-context'
import { onlyForThisPerson } from '../src/components/app/lost-edit-toast'
import { createSession } from '../src/auth/session'
import { readRecentRecords, rememberRecentRecord } from '../src/lib/search-palette'
import { createSignInHold, signInHold } from '../src/lib/sign-in-hold'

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

const EXPIRED = { kind: 'auth', message: 'Your sign-in ended.' }

// The sign-in ends in a page that's open, with AppShell there to ask for it.
describe('a sign-in that ends', () => {
  async function signedIn({ asks = true } = {}) {
    const hold = createSignInHold()
    if (asks) hold.ask()
    const session = createSession(queryClient, { forgetPushDevice: async () => {}, hold })
    const unwatch = session.watch()
    const me = { answer: ALICE as AuthUser | null }
    const askMe = () =>
      queryClient
        .fetchQuery({ queryKey: AUTH_KEY, queryFn: () => (me.answer ? me.answer : Promise.reject(EXPIRED)), staleTime: 0 })
        .catch(() => {})
    await askMe()
    await aliceWasHere()
    return { hold, session, me, askMe, unwatch }
  }

  it('/auth/me answering 401 keeps everything, and marks it ended', async () => {
    const { hold, me, askMe } = await signedIn()
    me.answer = null
    await askMe()
    await flush()
    expect(hold.hasEnded()).toBe(true)
    expect(queryClient.getQueryData(AUTH_KEY)).toEqual(ALICE)
    expect(queryClient.getQueryData(['widgets'])).toBeDefined()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
    expect(readRecentRecords()).toHaveLength(1)
  })

  it('the same person signing in keeps everything and loads the queries again', async () => {
    const { hold, session } = await signedIn()
    hold.end()
    session.start(ALICE)
    expect(hold.hasEnded()).toBe(false)
    expect(queryClient.getQueryData(['widgets'])).toBeDefined()
    expect(queryClient.getQueryState(['widgets'])?.isInvalidated).toBe(true)
    expect(queryClient.getMutationCache().getAll()).toHaveLength(1)
  })

  it('signed in again in another tab: /auth/me answering the same person carries on', async () => {
    const { hold, me, askMe } = await signedIn()
    me.answer = null
    await askMe()
    me.answer = ALICE
    await askMe()
    await flush()
    expect(hold.hasEnded()).toBe(false)
    expect(queryClient.getQueryData(['widgets'])).toBeDefined()
    expect(queryClient.getQueryState(['widgets'])?.isInvalidated).toBe(true)
  })

  it("someone else signing in, here or in another tab, drops it, and refuses what waited", async () => {
    for (const how of ['here', 'another tab'] as const) {
      const { hold, session, me, askMe, unwatch } = await signedIn()
      hold.end()
      const send = vi.fn(async () => ({ status: 200 }))
      const refused = expect(hold.run(send)).rejects.toEqual(EXPIRED)
      me.answer = BOB
      if (how === 'here') session.start(BOB)
      else await askMe()
      await refused
      await flush()
      aliceGone()
      expect(send).not.toHaveBeenCalled()
      expect(queryClient.getQueryData(AUTH_KEY)).toEqual(BOB)
      unwatch()
    }
  })

  it("an answer to /auth/me asked before it ended doesn't carry on", async () => {
    const { hold } = await signedIn()
    let answer: (user: AuthUser) => void = () => {}
    void queryClient
      .fetchQuery({ queryKey: AUTH_KEY, queryFn: () => new Promise<AuthUser>((resolve) => (answer = resolve)), staleTime: 0 })
      .catch(() => {})
    await flush()
    hold.end()
    answer(ALICE)
    await flush()
    expect(hold.hasEnded()).toBe(true)
    expect(queryClient.getQueryData(AUTH_KEY)).toEqual(ALICE)
  })

  it("a 401 to /auth/me asked before signing in again doesn't end the new sign-in", async () => {
    const { hold, session } = await signedIn()
    hold.end()
    let refuse: (error: unknown) => void = () => {}
    void queryClient
      .fetchQuery({ queryKey: AUTH_KEY, queryFn: () => new Promise<AuthUser>((_, reject) => (refuse = reject)), staleTime: 0 })
      .catch(() => {})
    await flush()
    session.start(ALICE)
    refuse(EXPIRED)
    await flush()
    expect(hold.hasEnded()).toBe(false)
    expect(queryClient.getQueryData(AUTH_KEY)).toEqual(ALICE)
    expect(queryClient.getQueryState(AUTH_KEY)?.error).toBeNull()
  })

  it('signing out while it is ended finishes: nothing it sends waits for a sign-in', async () => {
    const hold = createSignInHold()
    hold.ask()
    const send = vi.fn(async () => ({ status: 401 }))
    const session = createSession(queryClient, { forgetPushDevice: async () => void (await hold.run(send)), hold })
    session.start(ALICE)
    hold.end()
    const waiting = expect(hold.run(send)).rejects.toEqual(EXPIRED)
    await session.logout(async () => {})
    await waiting
    expect(send).not.toHaveBeenCalled()
    expect(queryClient.getQueryData(AUTH_KEY)).toBeNull()

    // Not known to have ended until the sign-out's own request is refused.
    session.start(ALICE)
    await session.logout(async () => {})
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('with nothing on screen to ask for it, a 401 ends the session as a sign-out does', async () => {
    const { hold } = await signedIn({ asks: false })
    await queryClient.fetchQuery({ queryKey: ['notes'], queryFn: () => Promise.reject(EXPIRED) }).catch(() => {})
    await flush()
    aliceGone()
    expect(hold.person).toBeNull()
    expect(queryClient.getQueryData(AUTH_KEY)).toBeNull()
  })

  it('a page never signed in is nobody, not an ended sign-in', async () => {
    const hold = createSignInHold()
    hold.ask()
    const session = createSession(queryClient, { forgetPushDevice: async () => {}, hold })
    session.watch()
    await queryClient.fetchQuery({ queryKey: AUTH_KEY, queryFn: () => Promise.reject(EXPIRED) }).catch(() => {})
    expect(hold.hasEnded()).toBe(false)
    expect(hold.person).toBeNull()
  })
})

describe('toasts, when the person changes', () => {
  it("are dismissed, one a refused save raises straight after included: the next Toaster shows none of the last person's", async () => {
    const session = createSession(queryClient, { forgetPushDevice: async () => {} })
    session.start(ALICE)
    await flush()
    toast.error("Alice's note wasn't saved")
    expect(toast.getToasts()).toHaveLength(1)
    session.end()
    void Promise.resolve().then(() => toast.error("Couldn't update Alice's note"))
    await flush()
    await flush()
    expect(toast.getToasts()).toEqual([])
  })

  it("a lost edit is told to the person who typed it, never to the next", () => {
    signInHold.signedIn(ALICE.id)
    const lost = vi.fn()
    const tell = onlyForThisPerson(lost)
    const edit = { label: 'Notes', value: 'Milk', reason: 'Refused.' }
    tell(edit)
    signInHold.signedIn(ALICE.id)
    tell(edit)
    expect(lost).toHaveBeenCalledTimes(2)
    signInHold.signedOut()
    tell(edit)
    signInHold.signedIn(BOB.id)
    tell(edit)
    expect(lost).toHaveBeenCalledTimes(2)
  })
})
