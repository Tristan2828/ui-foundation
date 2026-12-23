import type { Meta, StoryObj } from '@/fixtures/types'
import { HomeIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router'
import { AuthContext, type AuthContextValue } from '@/auth/auth-context'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { watchUnsavedWork } from '@/lib/unsaved-work'
import { AppShell } from './app-shell'

// The box AppShell asks for an ended sign-in with, in both frames, over a
// page someone was typing in. Signed in through AuthContext directly, so
// nothing is fetched: the password is `right`, `limited` is refused as too
// many attempts, and with two steps the code is 123456. The sign-in ends as
// the first full stop is typed (or from the start, `ended`). What waits for it and
// what is sent after is unit tested (tests/sign-in-hold.test.ts,
// tests/auth-session.test.ts), and run whole in template/e2e/sign-in-ended.spec.ts.
// e2e/sign-in-ended.spec.ts; axe in both themes is
// e2e/fixtures-visual.spec.ts's COMPOSITE_STORIES.

const USER = { id: 1, name: 'Sam Example', email: 'sam@example.com' }

function Page({ onEnd, dialog }: { onEnd: () => void; dialog: boolean }) {
  const [text, setText] = useState('')
  const [shortcuts, setShortcuts] = useState(0)
  const saved = useRef('')
  const ended = useRef(false)
  useEffect(() => watchUnsavedWork(() => saved.current !== ''), [])
  useEffect(() => {
    // An app's own shortcut, listened for on the window.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'F2') setShortcuts((count) => count + 1)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
  const note = (
    <Textarea
      aria-label="Note"
      value={text}
      onChange={(event) => {
        setText(event.target.value)
        saved.current = event.target.value
        if (!ended.current && event.target.value.includes('.')) {
          ended.current = true
          onEnd()
        }
      }}
    />
  )
  return (
    <div className="flex flex-col gap-3">
      <h1 className="type-page-title text-foreground">Shopping</h1>
      <p className="text-sm text-muted-foreground">Shortcuts used: {shortcuts}</p>
      {dialog ? (
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>Edit</DialogTrigger>
          <DialogContent size="form">
            <DialogTitle>Edit the note</DialogTitle>
            <DialogDescription>Typed in a dialog.</DialogDescription>
            {note}
          </DialogContent>
        </Dialog>
      ) : (
        note
      )}
    </div>
  )
}

function LoginPage() {
  const from = (useLocation().state as { from?: string } | null)?.from
  return <p>Login page, back to: {from ?? 'nowhere'}</p>
}

function Ended({ frame = 'full', ended: startsEnded = false, twoStep = false, dialog = false }: {
  frame?: 'full' | 'bare'
  /** Ended from the start, rather than once a full stop is typed. */
  ended?: boolean
  twoStep?: boolean
  /** The note is typed in a dialog. */
  dialog?: boolean
}) {
  const [signInEnded, setEnded] = useState(startsEnded)
  const [signedIn, setSignedIn] = useState(true)
  const auth: AuthContextValue = {
    user: signedIn ? USER : null,
    status: signedIn ? 'authenticated' : 'unauthenticated',
    signInEnded: signedIn && signInEnded,
    error: null,
    retry: () => {},
    login: async (email, password) => {
      if (password === 'limited') throw { kind: 'rate_limited', message: 'Too many sign-in attempts. Try again in 5 minutes.', retryAfterSeconds: 300 }
      if (email !== USER.email || password !== 'right') throw { kind: 'auth', message: 'Invalid email or password' }
      if (twoStep) return { status: 'totp' }
      setEnded(false)
      return { status: 'signed-in' }
    },
    submitTotp: async (code) => {
      if (code !== '123456') throw { kind: 'auth', message: "That code isn't right. Check it and try again." }
      setEnded(false)
      return { status: 'signed-in' }
    },
    logout: async () => setSignedIn(false),
    register: async () => {},
  }
  const [router] = useState(() =>
    createMemoryRouter(
      [
        {
          path: '/',
          element: <AppShell title="Example" nav={[{ to: '/', label: 'Home', icon: HomeIcon, end: true }]} frame={frame} />,
          children: [{ index: true, element: <Page onEnd={() => setEnded(true)} dialog={dialog} /> }],
        },
        { path: '/login', element: <LoginPage /> },
      ],
      { initialEntries: ['/'] },
    ),
  )
  return (
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>
  )
}

const meta: Meta<typeof Ended> = {
  title: 'app/SignInEnded',
  component: Ended,
  parameters: { layout: 'fullscreen' },
}
export default meta

type Story = StoryObj<typeof Ended>

export const Full: Story = { args: { ended: true } }
export const Bare: Story = { args: { ended: true, frame: 'bare' } }
export const Typing: Story = { args: { frame: 'bare' } }
export const TypingFull: Story = { args: {} }
export const TwoStep: Story = { args: { frame: 'bare', twoStep: true } }
export const OverADialog: Story = { args: { dialog: true } }
