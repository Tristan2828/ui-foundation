// Zod 4 tries `Function('')` once to see whether it may compile its
// parsers. The backend's Content-Security-Policy (script-src 'self', no
// eval; docs/deploy.md "Security headers") blocks that, and the browser
// logs a violation on every load, though zod falls back. Jitless, it never
// tries. Its own module, imported first in main.tsx: a schema parsed while
// the other imports load would try before main.tsx's own code runs.
import { z } from 'zod'

z.config({ jitless: true })
