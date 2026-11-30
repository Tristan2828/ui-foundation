import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import buildInfo, { pwa } from '@tristan2828/ui-foundation/vite'

// https://vite.dev/config/
// Only reached when VITE_API=real (src/main.tsx skips MSW in that mode) —
// forwards /api to the FastAPI backend started separately via
// `uvicorn app.main:app` from backend/. MSW intercepts requests before they
// reach the network otherwise, so this proxy is inert the rest of the time.
// BACKEND_URL moves it: the mock e2e run (playwright.config.ts) points it at
// a port nothing listens on, so a request that slips past MSW fails there
// instead of reaching a backend you have running.
const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000'

// Not Vite's defaults (5173, 4173): another Vite app on the same machine
// is likely on those, and Playwright reuses whatever answers on the test
// port (playwright.config.ts). strictPort: a busy port is an error, not a
// silent move to the next one. Another port for one run:
// `npm run dev -- --port 5181`.
const DEV_PORT = 5180
const PREVIEW_PORT = 4180

// buildInfo: on `vite build`, dist/build-info.json says whether the bundle
// calls the real API or MSW (the backend refuses a mock bundle with
// APP_ENV=production), and BUILD_COMMIT/BUILD_PR become the sidebar's
// version entry (docs/deploy.md "Which build is live"). Set repoUrl to this
// app's repository, or BUILD_REPO_URL at build time. `alembic` adds the
// migrations' head revision as `schema`, the one the backend migrates to.
//
// pwa: the app installable (a manifest and icons in the theme's colours)
// and /push-sw.js, the service worker reminders arrive through
// (docs/foundation/reminders.md). Name the app here.
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    buildInfo({ alembic: 'backend/migrations/versions' }),
    pwa({ name: 'UI Foundation', shortName: 'Foundation', palette: 'graphite-silver' }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  server: {
    port: DEV_PORT,
    strictPort: true,
    proxy: { '/api': BACKEND_URL },
  },
  preview: {
    port: PREVIEW_PORT,
    strictPort: true,
    proxy: { '/api': BACKEND_URL },
  },
})
