// Logging out the way AppShell's own Log Out does, for an app that draws
// its own (a bare shell has no sidebar to hold the shell's): the logout is
// marked deliberate, so /login opens clean rather than sending whoever
// signs in next back to the last person's page, and the records opened
// lately are forgotten on this device.
import { createContext, useContext } from 'react'

export const LogOutContext = createContext<(() => void) | null>(null)

/**
 * Logs out as AppShell's Log Out button does: a clean /login, the recent
 * records forgotten. For a Log Out of the app's own (a bare shell, a
 * settings page). Works inside `<AppShell>`.
 */
export function useLogOut(): () => void {
  const logOut = useContext(LogOutContext)
  if (!logOut) throw new Error('useLogOut works inside <AppShell>.')
  return logOut
}
