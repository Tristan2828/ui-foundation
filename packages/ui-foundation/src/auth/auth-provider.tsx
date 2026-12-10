import { useEffect, useState, type ReactNode } from 'react'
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
import { AuthContext, type AuthStatus, type AuthUser, type SignInResult } from './auth-context'
import { AUTH_QUERY_KEY, createSession, isAuthError } from './session'

// This and ./session are the only files that know how auth works — everything else
// consumes useAuth() from ./use-auth, and the package exports nothing else
// of it (docs/ARCHITECTURE.md "The layers").
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session] = useState(() => createSession(queryClient, { forgetPushDevice: forgetThisPushDevice }))
  const {
    data: user,
    error,
    isLoading,
    refetch,
  } = useQuery<AuthUser | null, AppError>({
    queryKey: AUTH_QUERY_KEY,
    queryFn: getCurrentUser,
  })

  // A session can expire while the app is open: the next request for any
  // other resource comes back 401. End the session here, once, rather than
  // leaving each screen to show a "Not authorized" error inside a shell
  // that still thinks it's logged in — AppShell then redirects to /login.
  // A subscription, not a fetch.
  useEffect(() => session.watch(), [session])

  // A 401 always means logged out, even if a user was cached from before
  // (a background refetch of /auth/me after the session expired). Any other
  // failure with no user is 'unavailable', not logged out.
  const status: AuthStatus = isLoading
    ? 'loading'
    : isAuthError(error)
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
    await changePasswordRequest({ currentPassword, newPassword })
  }

  return (
    <AuthContext.Provider
      value={{
        user: status === 'authenticated' ? (user ?? null) : null,
        status,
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
