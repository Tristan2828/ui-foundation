import { createBrowserRouter, RouterProvider } from 'react-router'
import {
  AppShell,
  ChangePasswordRoute,
  LoginRoute,
  RegisterRoute,
  RouteErrorBoundary,
} from '@tristan2828/ui-foundation'
import { NAV_ITEMS } from '@/nav'
import { HomeRoute } from '@/routes/home'
import { NotFoundRoute } from '@/routes/not-found'
import { WidgetFormRoute } from '@/routes/widgets/widget-form'
import { WidgetViewRoute } from '@/routes/widgets/widget-view'
import { WidgetsTableRoute } from '@/routes/widgets/widgets-table'

// Set by the foundation's Vite plugin at build time (vite.config.ts), from
// BUILD_COMMIT, BUILD_PR and BUILD_REPO_URL. Undefined in development, and
// empty without the build args, so the sidebar shows no version then.
const BUILD_VERSION = {
  commit: import.meta.env.VITE_BUILD_COMMIT,
  pr: import.meta.env.VITE_BUILD_PR,
  repoUrl: import.meta.env.VITE_BUILD_REPO_URL,
}

const router = createBrowserRouter([
  // Siblings of the AppShell tree, not children of it — AppShell redirects
  // to /login when unauthenticated, so these must sit outside that
  // redirect or the two would loop. An app without self-service sign-up
  // drops /register and renders <LoginRoute registerPath={null} />.
  { path: '/login', element: <LoginRoute />, errorElement: <RouteErrorBoundary /> },
  { path: '/register', element: <RegisterRoute />, errorElement: <RouteErrorBoundary /> },
  {
    path: '/',
    element: <AppShell title="UI Foundation" nav={NAV_ITEMS} version={BUILD_VERSION} />,
    // The shell's own error (a child's is caught by the child's).
    errorElement: <RouteErrorBoundary />,
    children: [
      { index: true, element: <HomeRoute />, errorElement: <RouteErrorBoundary /> },
      {
        path: 'widgets',
        element: <WidgetsTableRoute />,
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'widgets/new',
        element: <WidgetFormRoute />,
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'widgets/:id',
        element: <WidgetViewRoute />,
        errorElement: <RouteErrorBoundary />,
      },
      {
        path: 'widgets/:id/edit',
        element: <WidgetFormRoute />,
        errorElement: <RouteErrorBoundary />,
      },
      // Signed in, so inside AppShell. Its nav entry is src/nav.ts's Account.
      {
        path: 'account/password',
        element: <ChangePasswordRoute />,
        errorElement: <RouteErrorBoundary />,
      },
      // Last: any address above doesn't match.
      { path: '*', element: <NotFoundRoute />, errorElement: <RouteErrorBoundary /> },
    ],
  },
])

function App() {
  return <RouterProvider router={router} />
}

export default App
