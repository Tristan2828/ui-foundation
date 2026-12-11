// The package's own lint: the same token and fetch rules apps get
// (./eslint/index.js), with the package's internal boundaries in place of
// an app's. Inside the package, transport/ is the one fetch caller and only
// the gateway modules may import it; auth internals stay behind use-auth.
import tanstackQuery from '@tanstack/eslint-plugin-query'
import { defineConfig, globalIgnores } from 'eslint/config'
import { baseConfig, kebabCaseFilenames, NO_BARE_FETCH, NO_GLOBAL_FETCH, TOKEN_SYNTAX_RULES } from './eslint/index.js'

const INTERNAL_BOUNDARIES = [
  {
    group: ['**/transport', '**/transport/*', '**/api/transport', '**/api/transport/*'],
    message: 'Only src/api/gateway/ may call transport/.',
  },
  {
    group: ['**/auth-provider', '**/auth/auth-provider', '**/auth/session'],
    message: 'Import from src/auth/use-auth instead — auth-provider.tsx (with its session.ts) is the only file that knows how auth works.',
  },
]

export default defineConfig([
  globalIgnores(['dist', 'harness-dist', 'test-results', '.claude/worktrees']),
  {
    ...baseConfig(),
    rules: {
      'no-restricted-syntax': ['error', ...TOKEN_SYNTAX_RULES, NO_BARE_FETCH, NO_GLOBAL_FETCH],
      'no-restricted-imports': ['error', { patterns: INTERNAL_BOUNDARIES }],
    },
  },
  {
    // The editor sits below editing in place (edit-in-place-store, the
    // layer that opens it): its files word a refusal through
    // src/lib/refusal.ts, never by importing the layer above.
    files: ['src/components/app/milkdown-editor.tsx', 'src/components/app/rich-text-*.{ts,tsx}', 'src/components/app/page-restore.ts'],
    ignores: ['src/**/*.fixtures.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...INTERNAL_BOUNDARIES,
            { group: ['**/edit-in-place', '**/edit-in-place-*'], message: 'The editor is below editing in place: use @/lib/refusal (messageOf).' },
          ],
        },
      ],
    },
  },
  {
    // shadcn-generated primitives: shadcn's convention exports a component
    // alongside its `*Variants` helper — a false positive for fast-refresh.
    files: ['src/components/ui/**/*.{ts,tsx}'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // Fixtures export states (and their helpers) for the harness, not
    // components for fast refresh.
    files: ['src/**/*.fixtures.tsx', 'e2e/harness/*.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  {
    // The gateway (and its public entry point) is the one permitted caller of transport/.
    files: ['src/api/gateway/**/*.ts', 'src/gateway.ts', 'src/auth/**/*.{ts,tsx}', 'src/index.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // transport/ is the one place a bare fetch call is expected.
    files: ['src/api/transport/**/*.ts'],
    rules: { 'no-restricted-syntax': ['error', ...TOKEN_SYNTAX_RULES], 'no-restricted-imports': 'off' },
  },
  {
    // Mock mode's boot probes its own service worker before any app code
    // runs (src/mocks/start-worker.ts); the request never reaches a server.
    files: ['src/mocks/start-worker.ts'],
    rules: { 'no-restricted-syntax': ['error', ...TOKEN_SYNTAX_RULES] },
  },
  {
    // Barrels and the Playwright helpers re-export or register, they don't render.
    files: ['src/index.ts', 'src/testing/**/*.ts', 'src/components/app/foundation-providers.tsx'],
    rules: { 'react-refresh/only-export-components': 'off' },
  },
  kebabCaseFilenames(['src/**/*.{ts,tsx}', 'tests/**/*.ts', 'e2e/**/*.ts'], ['src/components/ui/**']),
  {
    files: ['tests/**/*.{ts,tsx}', 'e2e/**/*.{ts,tsx}'],
    rules: { 'no-restricted-syntax': ['error', ...TOKEN_SYNTAX_RULES] },
  },
  {
    // The package's specs build axe from e2e/axe.ts, which waits out the
    // page's transitions before it measures; @axe-core/playwright's own
    // builder measures a menu mid-fade and fails contrast on correct colours.
    files: ['e2e/**/*.{ts,tsx}'],
    ignores: ['e2e/axe.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            ...INTERNAL_BOUNDARIES,
            { group: ['@axe-core/playwright'], message: "Build axe from './axe' (e2e/axe.ts): it waits out transitions before it measures." },
          ],
        },
      ],
    },
  },
  {
    // A spec waits on what's on screen, never a bare sleep: a sleep is slow,
    // flakes on a busy machine, and passes when the thing waited for never
    // happens. A wait that has nothing to wait on (a check that something
    // does NOT happen, a timer of the editor's own in e2e/editor-timing.ts)
    // says why on its own eslint-disable line.
    files: ['e2e/**/*.{ts,tsx}'],
    // Its two waits past the dialog's opening animation are still sleeps.
    ignores: ['e2e/record-dialog.spec.ts'],
    rules: {
      'no-restricted-properties': [
        'error',
        { property: 'waitForTimeout', message: "Wait on what's on screen (expect(...).toBeVisible(), toHaveText, waitForResponse, expect.poll). A wait with nothing to wait on says why on an eslint-disable line." },
      ],
    },
  },
  {
    // The session's own unit test.
    files: ['tests/auth-session.test.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // Node code: the build script, the CLI and the lint config itself.
    files: ['**/*.{js,mjs}'],
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
  ...tanstackQuery.configs['flat/recommended'],
])
