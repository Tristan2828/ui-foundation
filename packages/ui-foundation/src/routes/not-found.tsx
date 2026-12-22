// An address no route matches. The app's router puts it last among the
// shell route's children (`{ path: '*', element: <NotFoundRoute /> }`), so
// the page shows inside the shell, with the sidebar and search, and
// signing in is still asked first. Without it, React Router shows its own
// stock error page, outside the shell.
//
// The plain not-found ErrorState, with a way home the app can set.
import type { To } from 'react-router'
import { ErrorState } from '@/components/app/error-state'

export type NotFoundRouteProps = {
  /** The way out ("Back to {label}"). Defaults to the app's home, `/`. */
  home?: { label: string; to: To }
  /** What the page says under its title. */
  message?: string
}

const HOME = { label: 'Home', to: '/' } as const

export function NotFoundRoute({ home = HOME, message = 'There’s nothing at this address.' }: NotFoundRouteProps) {
  return (
    <>
      <h1 className="sr-only">Page not found</h1>
      <ErrorState error={{ kind: 'notfound', message }} back={home} />
    </>
  )
}
