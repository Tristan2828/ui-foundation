import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Evening } from '@/tv/app.fixtures'

// The story TV/App Evening in React's development build and StrictMode, as
// an app runs in development, where effects run twice (e2e/dev-console.spec.ts).
// The harness is a production build, where they run once.
const render = Evening.render as () => ReactNode
createRoot(document.getElementById('root')!).render(<StrictMode>{render()}</StrictMode>)
