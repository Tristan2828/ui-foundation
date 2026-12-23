import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import type { AppError } from '@/api/contracts'
import {
  changePassword as changePasswordRequest,
  getCurrentUser,
  login as loginRequest,
  loginTotp as loginTotpRequest,
  logout as logoutRequest,
  register as registerRequest,
} from '@/api/gateway/auth'
import { forgetThisPushDevice } from '@/hooks/use-push-permission'
import { signInHold } from '@/lib/sign-in-hold'
import { AuthContext, type AuthStatus, type AuthUser, type SignInResult } from './auth-context'
import { AUTH_QUERY_KEY, createSession, isAuthError } from './session'

// This and ./session are the only files that know how auth works — everything else
// consumes useAuth() from ./use-auth, and the package exports nothing else
// of it (docs/ARCHITECTURE.md "The layers").
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session] = useState(() => createSession(queryClient, { forgetPushDevice: forgetThisPushDevice, hold: signInHold }))
  const ended = useSyncExternalStore(signInHold.subscribe, signInHold.hasEnded, () => false)
  const {
    data: user,
    error,
    isLoading,
    refetch,
  } = useQuery<AuthUser | null, AppError>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: getCurrentUser,
    // Signed in again in another tab: asked as soon as this one is back in view.
    ...(ended ? { refetchOnWindowFocus: 'always' as const } : {}),
  })

  // A session can expire while the app is open: the next request comes
  // back 401. With AppShell on screen it waits (lib/sign-in-hold.ts) while
  // the shell asks for the password over the page; with no shell the
  // session ends here, once. A subscription, not a fetch.
  useEffect(() => session.watch(), [session])

  // A 401 means logged out, unless it's an ended sign-in being asked for
  // again: that person is still who the page is for. Any other failure with
  // no user is 'unavailable', not logged out.
  const signInEnded = ended && Boolean(user)
  const status: AuthStatus = isLoading
    ? 'loading'
    : isAuthError(error) && !signInEnded
      ? 'unauthenticated'
      : user
        ? 'authenticated'
        : error
          ? 'unavailable'
          : 'unauthenticated'

  // With TOTP on, the password alone starts nothing: the server holds a
  // pending sign-in (its own short-lived cookie) until the code arrives.
  async function login(email: string, password: string): Promise<SignInResult> {
    const step = await loginRequest({ email, password })
    if ('next' in step) return { status: 'totp' }
    session.start(step.user)
    return { status: 'signed-in' }
  }

  async function submitTotp(code: string): Promise<SignInResult> {
    const step = await loginTotpRequest({ code })
    if ('restart' in step) return { status: 'restart', message: step.restart }
    session.start(step.user)
    return { status: 'signed-in' }
  }

  function logout() {
    return session.logout(logoutRequest)
  }

  async function register(email: string, name: string, password: string) {
    session.start(await registerRequest({ email, name, password }))
  }

  // The session is the same one afterwards (the server keeps it), so
  // nothing in the cache changes.
  async function changePassword(currentPassword: string, newPassword: string) {
    try {
      await changePasswordRequest({ currentPassword, newPassword })
    } catch (error) {
      if (isAuthError(error)) signInHold.end()
      throw error
    }
  }

  return (
    <AuthContext.Provider
      value={{
        user: status === 'authenticated' ? (user ?? null) : null,
        status,
        signInEnded,
        error: status === 'unavailable' ? error : null,
        retry: () => void refetch(),
        login,
        submitTotp,
        logout,
        register,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
