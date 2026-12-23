// Requests refused because the sign-in ended, held until the same person
// has signed in again. A page that was signed in and gets a 401 keeps its
// screens, its cache and everything typed: `safeFetch` holds the request
// here, AppShell asks for the password over the page (sign-in-ended-box.tsx),
// and the request is then sent again as it was, its caller getting that
// answer. A 401 means the server did nothing, so sending again is never a
// second write.
//
// What it never does:
// - Send a request for another person. Each is stamped with whose it is
//   (`stay`), and refused once that changes: signing out, or /auth/me
//   answering someone else. While the sign-in is ended nothing is sent at
//   all, as another tab may have signed in as someone else since.
// - Wait with nobody asked. It holds only while something on screen asks
//   for the sign-in (`ask`, AppShell's box). A page with no shell gets the
//   401 itself, and the session ends (auth/session.ts).
// - Go round for ever. A request refused again straight after a sign-in is
//   answered with that refusal.
//
// One for the page (`signInHold`), as the requests are. auth/session.ts
// says who is signed in; nothing else does.
import type { AppError } from '@/api/contracts'

type Held = { writes: boolean; go: () => void }

/** The refusal of a request whose person has left. */
const leftBehind = new WeakSet<object>()

export const SIGN_IN_ENDED_MESSAGE = 'Your sign-in ended.'

function leftBehindError(): AppError {
  const error: AppError = { kind: 'auth', message: SIGN_IN_ENDED_MESSAGE }
  leftBehind.add(error)
  return error
}

/**
 * Whether this is the refusal of a request of someone who has since signed
 * out or been replaced: nobody on screen made it, so nothing says it.
 */
export function isLeftBehind(error: unknown): boolean {
  return typeof error === 'object' && error !== null && leftBehind.has(error)
}

export type HoldOptions = {
  /** The caller gave up (a query cancelled): the wait rejects with the signal's reason. */
  signal?: AbortSignal | null
  /** The request changes something: held, it counts as unsaved (`holdsWrites`). */
  writes?: boolean
}

export function createSignInHold() {
  // The signed-in user's id, null for nobody, undefined until known.
  let person: number | null | undefined
  let ended = false
  let signingOut = false
  // One per change of person, and one per sign-in (the same person's
  // second included): what a request was made in, compared once answered.
  let stay = 0
  let signIn = 0
  let asking = 0
  const held = new Set<Held>()
  const listeners = new Set<() => void>()

  // In the order they were held.
  const wake = () => {
    const waiting = [...held]
    held.clear()
    for (const request of waiting) request.go()
  }
  const notify = () => {
    for (const listener of [...listeners]) listener()
  }
  const become = (next: number | null) => {
    if (person !== undefined && person !== next) stay += 1
    person = next
    if (next !== null) signIn += 1
    ended = false
    signingOut = false
    wake()
    notify()
  }

  const wait = ({ signal, writes = false }: HoldOptions) =>
    new Promise<void>((resolve, reject) => {
      if (signal?.aborted) return reject(signal.reason as Error)
      const onAbort = () => {
        held.delete(request)
        reject(signal!.reason as Error)
      }
      const request: Held = {
        writes,
        go: () => {
          signal?.removeEventListener('abort', onAbort)
          resolve()
        },
      }
      signal?.addEventListener('abort', onAbort, { once: true })
      held.add(request)
    })

  return {
    /** Signed in: for the first time, again as the same person, or as someone else. */
    signedIn: (id: number) => become(id),
    /** Nobody is signed in. Whatever is held is refused. */
    signedOut: () => become(null),
    /** Whose requests these are: null for nobody, undefined until known. */
    get person() {
      return person
    },
    /** The sign-in ended. Holds from here on; does nothing with nobody signed in, or nothing to ask them. */
    end() {
      if (ended || signingOut || typeof person !== 'number' || asking === 0) return
      ended = true
      notify()
    },
    /** Signing out has started: from here a 401 is answered, never held, or the sign-out would wait for a sign-in. */
    signingOut() {
      signingOut = true
    },
    /** Whether the sign-in has ended and its person hasn't signed in again. */
    hasEnded: () => ended,
    subscribe(listener: () => void) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    /** Something on screen asks for the sign-in once it ends. Returns the undo. */
    ask() {
      asking += 1
      return () => {
        asking -= 1
      }
    },
    get asks() {
      return asking > 0
    },
    /** Whether a request that changes something is waiting: signing out now loses it. */
    holdsWrites: () => [...held].some((request) => request.writes),
    /**
     * Whether the person signed in now still is, asked later. True for
     * good with nobody signed in now: there is no one to be replaced.
     */
    samePerson(): () => boolean {
      const from = stay
      return typeof person === 'number' ? () => from === stay : () => true
    },
    /** Sends a request, holding it when it's refused because the sign-in ended (the top of this file). */
    async run<T extends { status: number }>(send: () => Promise<T>, options: HoldOptions = {}): Promise<T> {
      const from = stay
      let waited = false
      for (;;) {
        if (from !== stay) throw leftBehindError()
        if (ended) {
          if (signingOut) throw leftBehindError()
          await wait(options)
          continue
        }
        const sentIn = signIn
        const response = await send()
        if (response.status !== 401 || typeof person !== 'number' || signingOut || from !== stay) return response
        // Signed in again while it was out: the refusal is the old sign-in's.
        if (sentIn !== signIn) continue
        // Refused straight after a sign-in: its own refusal, not an ended sign-in's.
        if (waited || asking === 0) return response
        waited = true
        this.end()
      }
    },
  }
}

export type SignInHold = ReturnType<typeof createSignInHold>

/** The page's own. */
export const signInHold = createSignInHold()

/** An edit-in-place field's saves, refused once the person who typed is gone: never sent as someone else's. */
export function savesOf<T extends { save: (value: never) => Promise<unknown>; saveChange?: (changes: never) => Promise<unknown> }>(
  config: T,
  samePerson: () => boolean,
): T {
  if (samePerson()) return config
  const refuse = () => Promise.reject(leftBehindError())
  return { ...config, save: refuse, ...(config.saveChange ? { saveChange: refuse } : {}) }
}
