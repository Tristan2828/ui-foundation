import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { toast } from 'sonner'
import { Toaster } from '@/components/ui/sonner'
import { FocusProvider } from '@/tv/focus'
import { tvNotify, TvToaster } from '@/tv/overlays'

// Two couch screens, each with a TvToaster, and a desk screen with the
// desk's Toaster, one at a time, in React's development build and
// StrictMode (e2e/dev-console.spec.ts). A couch toast is up before the
// first screen mounts.
type Screen = 'Evening' | 'Library' | 'Desk'

function Screens() {
  const [screen, setScreen] = useState<Screen>('Evening')
  const go = (['Library', 'Desk'] as const).map((next) => (
    <button key={next} onClick={() => setScreen(next)}>
      Open {next}
    </button>
  ))
  if (screen === 'Desk')
    return (
      <>
        <h1>Desk</h1>
        <Toaster />
      </>
    )
  return (
    <FocusProvider key={screen} controls={[]}>
      <h1>{screen}</h1>
      <button onClick={() => tvNotify('Said on the couch')}>Say</button>
      <button onClick={() => toast('Said by the desk', { duration: Infinity })}>Say as the Desk</button>
      <button
        onClick={() => {
          tvNotify('Said on the way out')
          setScreen('Desk')
        }}
      >
        Say and Leave
      </button>
      {go}
      <TvToaster />
    </FocusProvider>
  )
}

tvNotify('Up before the screen')
const router = createMemoryRouter([{ path: '/', element: <Screens /> }])
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
