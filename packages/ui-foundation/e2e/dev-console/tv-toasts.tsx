import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { tvNotify } from '@/tv/overlays'
import { Screens } from './tv-toast-screens'

// The screens of tv-toast-screens.tsx in React's development build and
// StrictMode (e2e/dev-console.spec.ts), with a couch toast up before the
// first one mounts.
tvNotify('Up before the screen')
const router = createMemoryRouter([{ path: '/', element: <Screens /> }])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
