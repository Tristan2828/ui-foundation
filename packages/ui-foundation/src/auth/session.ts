// The session AuthProvider keeps: what a sign-in, a sign-out, an expiry or
// another person found by a refetch of /auth/me drops from the cache. Part
// of the auth module: only AuthProvider imports it (eslint.config.js), and
// it's a file of its own so its rules are unit tested in node
// (tests/auth-session.test.ts).
import type { Query, QueryClient } from '@tanstack/react-query'
import type { AppError } from '@/api/contracts'
import { DATA_LABEL_QUERY_KEY } from '@/hooks/use-data-label'
import { clearRecentRecords } from '@/lib/search-palette'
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

type Session = {
  /** A sign-in: the cache holds `user`'s data from here on. */
  start: (user: AuthUser) => void
  /** Signed out, or the session expired. */
  end: () => void
  /** Forgets this device's push subscription, sends the logout, and ends the session even when that fails. */
  logout: (request: () => Promise<void>) => Promise<void>
  /**
   * Follows the cache: a 401 on any other request ends the session, and
   * /auth/me answering someone else (signed out and in again in another
   * tab) changes it. Returns the undo.
   */
  watch: () => () => void
}

// Whose data the cache, the mutations and the records opened lately hold.
// Every change of person drops all three, so the next person never sees
// the last one's rows, a failed save of theirs, or their record titles in
// search.
export function createSession(
  queryClient: QueryClient,
  { forgetPushDevice }: { forgetPushDevice: () => Promise<void> },
): Session {
  // The signed-in user's id, null for nobody, undefined until known.
  let owner: number | null | undefined = undefined

  // `removeQueries`, not `clear()`: clear() would also drop the auth query
  // AuthProvider's own useQuery observes, and that observer wouldn't pick
  // up the replacement setQueryData creates.
  const dropUserData = () => {
    queryClient.removeQueries({ predicate: isUserScoped })
    queryClient.getMutationCache().clear()
    clearRecentRecords()
  }

  const start = (user: AuthUser) => {
    dropUserData()
    owner = user.id
    queryClient.setQueryData(AUTH_QUERY_KEY, user)
  }

  const end = () => {
    dropUserData()
    owner = null
    queryClient.setQueryData(AUTH_QUERY_KEY, null)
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
        if (isAuthError(error)) queueMicrotask(end)
      }
      const unsubscribeQueries = queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated') return
        const isAuth = event.query.queryKey[0] === AUTH_QUERY_KEY[0]
        // The auth query's own 401 is excluded: it is already the
        // "logged out" signal.
        if (event.action.type === 'error' && !isAuth) onError(event.action.error)
        if (event.action.type === 'success' && isAuth) {
          const id = (event.action.data as AuthUser | null | undefined)?.id ?? null
          if (owner === undefined || owner === id) {
            owner = id
            return
          }
          // A refetch found someone else signed in. The screens stay
          // mounted, so their queries are reset rather than removed: each
          // shows its loading state and fetches again as the new person.
          owner = id
          queueMicrotask(() => {
            void queryClient.resetQueries({ predicate: isUserScoped })
            queryClient.getMutationCache().clear()
            clearRecentRecords()
          })
        }
      })
      const unsubscribeMutations = queryClient.getMutationCache().subscribe((event) => {
        if (event.type === 'updated' && event.action.type === 'error') onError(event.action.error)
      })
      return () => {
        unsubscribeQueries()
        unsubscribeMutations()
      }
    },
  }
}
