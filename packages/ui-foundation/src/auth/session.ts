// The session AuthProvider keeps: what a sign-in, a sign-out or another
// person found by a refetch of /auth/me drops from the cache, and what an
// ended sign-in keeps until the same person is back. Part
// of the auth module: only AuthProvider imports it (eslint.config.js), and
// it's a file of its own so its rules are unit tested in node
// (tests/auth-session.test.ts).
import type { Query, QueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AppError } from '@/api/contracts'
import { DATA_LABEL_QUERY_KEY } from '@/hooks/use-data-label'
import { clearRecentRecords } from '@/lib/search-palette'
import { createSignInHold, type SignInHold } from '@/lib/sign-in-hold'
import type { AuthUser } from './auth-context'

// TanStack Query, not useEffect — AGENTS.md's "NEVER fetch in useEffect"
// rule applies here too. A 401 here just means "not logged in", which the
// global QueryClient retry policy (api/query-client.ts) already treats as
// final rather than retrying.
export const AUTH_QUERY_KEY = ['auth', 'me'] as const

export function isAuthError(error: unknown): boolean {
  return (error as AppError | null)?.kind === 'auth'
}

// Every cached query except these belongs to whoever was logged in when it
// ran: the session itself, and which data the backend serves
// (DataEnvironmentBanner's, the same for everyone).
const SESSION_INDEPENDENT_KEYS: ReadonlySet<unknown> = new Set([AUTH_QUERY_KEY[0], DATA_LABEL_QUERY_KEY[0]])
const isUserScoped = (query: Query) => !SESSION_INDEPENDENT_KEYS.has(query.queryKey[0])

// Now, and once more for a save refused by the change itself, which says so
// a moment later. Undismissed, a toast is shown again by the next Toaster.
function dropToasts() {
  toast.dismiss()
  setTimeout(() => toast.dismiss(), 0)
}

type Session = {
  /**
   * A sign-in: the cache holds `user`'s data from here on. The person whose
   * sign-in ended, back again, keeps theirs, and what waited is sent.
   */
  start: (user: AuthUser) => void
  /** Signed out, or the session ended with nothing on screen to ask for the sign-in. */
  end: () => void
  /** Forgets this device's push subscription, sends the logout, and ends the session even when that fails. */
  logout: (request: () => Promise<void>) => Promise<void>
  /**
   * Follows the cache: /auth/me answering 401 marks the sign-in ended,
   * answering the same person again (signed in in another tab) carries
   * on, and answering someone else changes the session. A 401 that
   * reached a query with nothing on screen to ask for the sign-in ends
   * it. Returns the undo.
   */
  watch: () => () => void
}

// Whose data the cache, the mutations and the records opened lately hold.
// Every change of person drops all three, and the toasts up, so the next
// person never sees the last one's rows, a failed save of theirs, text they
// didn't save, or their record titles in search. Whose requests are out is
// the hold's to know (lib/sign-in-hold.ts): it is told of every change
// first, so what was waiting is refused before anything is dropped.
export function createSession(
  queryClient: QueryClient,
  { forgetPushDevice, hold = createSignInHold() }: { forgetPushDevice: () => Promise<void>; hold?: SignInHold },
): Session {
  // `removeQueries`, not `clear()`: clear() would also drop the auth query
  // AuthProvider's own useQuery observes, and that observer wouldn't pick
  // up the replacement setQueryData creates.
  const dropUserData = () => {
    queryClient.removeQueries({ predicate: isUserScoped })
    queryClient.getMutationCache().clear()
    clearRecentRecords()
    dropToasts()
  }

  // An answer to /auth/me asked before a change says who it was then.
  const setUser = (user: AuthUser | null) => {
    void queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEY })
    queryClient.setQueryData(AUTH_QUERY_KEY, user)
  }

  // A query still waiting for its answer keeps waiting for that one.
  const reload = () => void queryClient.invalidateQueries({ predicate: isUserScoped }, { cancelRefetch: false })

  const start = (user: AuthUser) => {
    const back = hold.hasEnded() && hold.person === user.id
    hold.signedIn(user.id)
    if (!back) dropUserData()
    setUser(user)
    if (back) reload()
  }

  const end = () => {
    hold.signedOut()
    dropUserData()
    setUser(null)
  }

  return {
    start,
    end,
    // Logged out on screen even when the request fails (network down): the
    // person asked to leave, and a shell that still shows them signed in is
    // worse. Still rejects, so the caller knows the server didn't confirm.
    // The push subscription goes first, while the session can still remove
    // it from the account.
    async logout(request) {
      hold.signingOut()
      await forgetPushDevice().catch(() => {})
      try {
        await request()
      } finally {
        end()
      }
    },
    watch() {
      // Mutating the cache from inside its own notify callback would
      // re-enter it mid-dispatch: each change runs in a microtask, before
      // React renders the new state.
      const onError = (error: unknown) => {
        if (isAuthError(error) && typeof hold.person === 'number' && !hold.asks) queueMicrotask(end)
      }
      const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated') return
        const isAuth = event.query.queryKey[0] === AUTH_QUERY_KEY[0]
        if (event.action.type === 'error') {
          onError(event.action.error)
          if (!isAuth || !isAuthError(event.action.error)) return
          // Never signed in here, or the sign-in is over.
          if (hold.person === undefined) hold.signedOut()
          else hold.end()
        }
        if (event.action.type === 'success' && isAuth) {
          const id = (event.action.data as AuthUser | null | undefined)?.id ?? null
          const first = hold.person === undefined
          if (hold.person === id) {
            if (id === null || !hold.hasEnded()) return
            hold.signedIn(id)
            queueMicrotask(reload)
            return
          }
          if (id === null) hold.signedOut()
          else hold.signedIn(id)
          if (first) return
          // A refetch found someone else signed in. A screen outside
          // AppShell may stay mounted, so its queries are reset rather than
          // removed: each shows its loading state and fetches again as the
          // new person. (AppShell mounts its page anew.)
          queueMicrotask(() => {
            void queryClient.resetQueries({ predicate: isUserScoped })
            queryClient.getMutationCache().clear()
            clearRecentRecords()
            dropToasts()
          })
        }
      })
      // Asked before the sign-in ended, /auth/me may still answer that all is well.
      const unsubscribeHold = hold.subscribe(() => {
        if (hold.hasEnded()) void queryClient.cancelQueries({ queryKey: AUTH_QUERY_KEY })
      })
      const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
        if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error)
      })
      return () => {
        unsubscribeQueries()
        unsubscribeMutations()
        unsubscribeHold()
      }
    },
  }
}
