// A request refused because the sign-in ended waits for the same person to
// sign in again (src/lib/sign-in-hold.ts). What matters most is what it
// never does: send one person's request as another's, send twice what was
// taken, or wait for ever once they've signed out.
import { describe, expect, it, vi } from 'vitest'
import { createSignInHold, isLeftBehind, savesOf } from '../src/lib/sign-in-hold'

const ALICE = 1
const BOB = 2
const flush = () => new Promise((resolve) => setTimeout(resolve, 0))

// A server that knows one cookie: 401 without a live sign-in, else it takes
// the request as whoever is signed in.
function setUp({ asks = true } = {}) {
  const hold = createSignInHold()
  if (asks) hold.ask()
  const server = { as: ALICE as number | null, taken: [] as string[], asked: 0 }
  const send = (name: string) => async () => {
    server.asked += 1
    const as = server.as
    await Promise.resolve()
    if (as === null) return { status: 401 }
    server.taken.push(`${name} as ${as}`)
    return { status: 200 }
  }
  hold.signedIn(ALICE)
  return { hold, server, send }
}

describe('a request held for the sign-in', () => {
  it('is sent again once the same person is back, and its caller gets that answer', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    const answer = hold.run(send('save'), { writes: true })
    await flush()
    expect(hold.hasEnded()).toBe(true)
    expect(hold.holdsWrites()).toBe(true)
    expect(server.taken).toEqual([])

    server.as = ALICE
    hold.signedIn(ALICE)
    expect(await answer).toEqual({ status: 200 })
    expect(server.taken).toEqual(['save as 1'])
    expect(hold.hasEnded()).toBe(false)
    expect(hold.holdsWrites()).toBe(false)
  })

  it('sends nothing at all while the sign-in is ended: another tab may be someone else', async () => {
    const { hold, server, send } = setUp()
    hold.end()
    server.as = BOB
    void hold.run(send('save')).catch(() => {})
    await flush()
    expect(server.asked).toBe(0)
  })

  it('is refused, never sent, once someone else is signed in', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    const early = hold.run(send('early'), { writes: true })
    await flush()
    const late = hold.run(send('late'), { writes: true })
    server.as = BOB
    hold.signedIn(BOB)
    for (const request of [early, late]) {
      const error = await request.then(() => null, (reason: unknown) => reason)
      expect(error).toEqual({ kind: 'auth', message: 'Your sign-in ended.' })
      expect(isLeftBehind(error)).toBe(true)
    }
    expect(server.taken).toEqual([])
    // Bob's own go through.
    await hold.run(send('his'))
    expect(server.taken).toEqual(['his as 2'])
  })

  it('is refused, not left waiting, once its person signs out, and stays so when they sign in again', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    const request = hold.run(send('save'))
    const settled = vi.fn()
    request.then(settled, settled)
    await flush()
    expect(settled).not.toHaveBeenCalled()
    hold.signedOut()
    hold.signedIn(ALICE)
    server.as = ALICE
    await flush()
    expect(settled).toHaveBeenCalledTimes(1)
    expect(isLeftBehind(settled.mock.calls[0]![0])).toBe(true)
    expect(server.taken).toEqual([])
  })

  it('goes once each, in the order they were made', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    const all = ['a', 'b', 'c'].map((name) => hold.run(send(name)))
    await flush()
    server.as = ALICE
    hold.signedIn(ALICE)
    hold.signedIn(ALICE)
    await Promise.all(all)
    expect(server.taken).toEqual(['a as 1', 'b as 1', 'c as 1'])
  })

  it('refused by the old sign-in after the new one started, is sent again with no second box', async () => {
    const { hold, server, send } = setUp()
    let answer: (value: { status: number }) => void = () => {}
    const sends = [() => new Promise<{ status: number }>((resolve) => (answer = resolve)), send('save')]
    const request = hold.run(() => sends.shift()!())
    hold.signedIn(ALICE)
    answer({ status: 401 })
    expect(await request).toEqual({ status: 200 })
    expect(server.taken).toEqual(['save as 1'])
    expect(hold.hasEnded()).toBe(false)
  })

  it('refused again straight after signing in, answers its caller rather than asking for ever', async () => {
    const { hold } = setUp()
    const send = vi.fn(async () => ({ status: 401 }))
    const request = hold.run(send)
    await flush()
    hold.signedIn(ALICE)
    expect(await request).toEqual({ status: 401 })
    expect(send).toHaveBeenCalledTimes(2)
    expect(hold.hasEnded()).toBe(false)
  })

  it('made by nobody (the start, before /auth/me answers) is never sent as whoever signs in', async () => {
    const hold = createSignInHold()
    hold.ask()
    let answer: (value: { status: number }) => void = () => {}
    const send = vi.fn(() => new Promise<{ status: number }>((resolve) => (answer = resolve)))
    const request = hold.run(send)
    hold.signedOut()
    hold.signedIn(BOB)
    answer({ status: 401 })
    expect(await request).toEqual({ status: 401 })
    expect(send).toHaveBeenCalledTimes(1)
  })

  it('a page never signed in gets its 401', async () => {
    const hold = createSignInHold()
    hold.ask()
    expect(await hold.run(async () => ({ status: 401 }))).toEqual({ status: 401 })
    expect(hold.hasEnded()).toBe(false)
  })

  it('with nothing on screen to ask for the sign-in, gets its 401', async () => {
    const { hold, server, send } = setUp({ asks: false })
    server.as = null
    expect(await hold.run(send('save'))).toEqual({ status: 401 })
    expect(hold.hasEnded()).toBe(false)
  })

  it('while signing out, is answered or refused, never held', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    hold.signingOut()
    expect(await hold.run(send('forget push'))).toEqual({ status: 401 })

    const other = setUp()
    other.hold.end()
    other.hold.signingOut()
    await expect(other.hold.run(other.send('forget push'))).rejects.toMatchObject({ kind: 'auth' })
  })

  it('given up by its caller stops waiting and is never sent', async () => {
    const { hold, server, send } = setUp()
    server.as = null
    const giveUp = new AbortController()
    const request = hold.run(send('save'), { signal: giveUp.signal, writes: true })
    const refused = expect(request).rejects.toThrow()
    await flush()
    giveUp.abort()
    await refused
    expect(hold.holdsWrites()).toBe(false)
    server.as = ALICE
    hold.signedIn(ALICE)
    await flush()
    expect(server.taken).toEqual([])
  })
})

describe('savesOf', () => {
  it("passes a field's saves on while its person is here, and refuses them after", async () => {
    const hold = createSignInHold()
    hold.signedIn(ALICE)
    const samePerson = hold.samePerson()
    const config = { save: vi.fn(async () => 'saved'), saveChange: vi.fn(async () => 'saved') }
    await expect(savesOf(config, samePerson).save()).resolves.toBe('saved')
    hold.signedIn(ALICE)
    expect(samePerson()).toBe(true)
    hold.signedIn(BOB)
    await expect(savesOf(config, samePerson).save()).rejects.toMatchObject({ kind: 'auth' })
    await expect(savesOf(config, samePerson).saveChange!()).rejects.toMatchObject({ kind: 'auth' })
    expect(config.save).toHaveBeenCalledTimes(1)
    expect(config.saveChange).not.toHaveBeenCalled()
  })
})
