import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { FoundationProviders } from '@/components/app/foundation-providers'

// An app's root as the template has it, served by Vite's dev server so React
// runs its development build, which is where its console warnings come from
// (e2e/dev-console.spec.ts).
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <FoundationProviders mockMode={false}>
      <main>
        <h1>Rendered</h1>
      </main>
    </FoundationProviders>
  </StrictMode>,
)
