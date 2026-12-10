import type { Meta, StoryObj } from '@/fixtures/types'
import { ListChecksIcon } from 'lucide-react'
import { MemoryRouter } from 'react-router'
import { useState } from 'react'
import type { AppError } from '@/api/contracts'
import { ErrorState } from './error-state'
import { ModuleCard } from './module-card'
import { WidgetCard } from './widget-card'

// Every AppError kind, full size (a table's, a record's, the shell's) and
// compact (a widget's), with and without `onRetry`: Try Again shows only
// for the kinds a retry can fix. A missing record with its way back (a
// link, and a dialog's close as a button); a retry that takes a while
// (a spinner, busy, until it settles); and a lapsed sign-in at a proxy in
// front of the app (kind `proxy_auth`): "Sign In Again" in place of a
// retry, also on a module card. Axe, the token check and the glyph check
// measure each in both themes (e2e/fixtures-visual.spec.ts);
// e2e/error-state.spec.ts presses them.
const meta: Meta = {
  title: 'app/ErrorState',
  parameters: { controls: { disable: true } },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
}

export default meta

const LAPSED: AppError = {
  kind: 'proxy_auth',
  message: 'Your sign-in has expired. Reload the page to sign in again.',
}

export const SignInAgain: StoryObj = {
  render: () => (
    <div className="flex max-w-xl flex-col gap-6 p-6">
      <ErrorState error={LAPSED} onRetry={() => {}} />
      <WidgetCard title="Ready to Start" icon={ListChecksIcon} error={LAPSED} onRetry={() => {}} isLoading={false} isEmpty={false} emptyMessage="Nothing ready">
        {null}
      </WidgetCard>
      <ModuleCard title="Projects" icon={ListChecksIcon} category={1} to="/projects" error={LAPSED} onRetry={() => {}} />
    </div>
  ),
}

const KINDS: AppError[] = [
  { kind: 'network', message: "Can't reach the server. Check your connection." },
  { kind: 'server', message: 'The server hit an error. It has been reported.' },
  { kind: 'rate_limited', message: 'Too many requests. Wait a minute, then try again.' },
  { kind: 'conflict', message: 'Someone else changed this while you had it open.' },
  { kind: 'notfound', message: "This widget doesn't exist, or was deleted." },
  { kind: 'auth', message: "You don't have access to this." },
  { kind: 'validation', message: 'Some of the values were refused.' },
  LAPSED,
]

function EveryKind({ retry }: { retry: boolean }) {
  return (
    <div className="flex flex-col gap-6 p-6">
      {KINDS.map((error) => (
        <div key={error.kind} data-kind-row={error.kind} className="grid max-w-4xl items-start gap-4 sm:grid-cols-2">
          <ErrorState error={error} onRetry={retry ? () => {} : undefined} />
          <ErrorState error={error} onRetry={retry ? () => {} : undefined} size="compact" className="border" />
        </div>
      ))}
    </div>
  )
}

export const EveryKindWithRetry: StoryObj = { render: () => <EveryKind retry /> }

export const EveryKindWithoutRetry: StoryObj = { render: () => <EveryKind retry={false} /> }

const MISSING: AppError = { kind: 'notfound', message: "This widget doesn't exist, or was deleted." }

export const NotFoundWithBack: StoryObj = {
  render: () => (
    <div className="flex max-w-xl flex-col gap-6 p-6">
      <ErrorState error={MISSING} onRetry={() => {}} back={{ label: 'Widgets', to: '/widgets' }} />
      <ErrorState error={MISSING} back={{ label: 'Projects', onClick: () => {} }} size="compact" className="border" />
      <ErrorState error={KINDS[0]!} onRetry={() => {}} back={{ label: 'Widgets', to: '/widgets' }} />
    </div>
  ),
}

// Try Again whose retry answers after a second and a half, as a refetch on
// a slow connection does: a spinner and busy until then, and it counts
// the presses that started a retry.
function SlowRetryDemo() {
  const [started, setStarted] = useState(0)
  const retry = () => {
    setStarted((n) => n + 1)
    return new Promise<void>((resolve) => setTimeout(resolve, 1500))
  }
  return (
    <div className="flex max-w-xl flex-col gap-6 p-6">
      <ErrorState error={KINDS[0]!} onRetry={retry} />
      <p data-slot="retries-started" className="type-body">
        Retries started: {started}
      </p>
    </div>
  )
}

export const SlowRetry: StoryObj = { render: () => <SlowRetryDemo /> }
