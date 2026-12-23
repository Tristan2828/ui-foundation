// The sign-in ended while the page was open: AppShell asks for it again
// over the page, in every frame. The page stays mounted behind, dimmed and
// readable, with everything typed in it; requests wait for the sign-in
// (lib/sign-in-hold.ts) and go once the same person is back, and the focus
// (a note's caret) goes back where it was.
//
// - Nothing closes it but signing in or signing out: not Esc, not a click
//   outside.
// - Nothing behind it takes a key. Keys pressed in it stop at <body>, so a
//   shortcut listened for on the document or the window doesn't fire (the
//   shell's Ctrl+K and Ctrl+B, an open dialog's Esc). A listener in the
//   capture phase hears a key before that: an app's own reads `useAuth()`'s
//   `signInEnded`.
// - Keys still being typed as it opens reach no box: the focus is on the
//   box itself until typing has paused, then in the password. A stray Enter
//   would otherwise count against the sign-in limit.
// - Sign Out asks first when something typed isn't saved.
import { useEffect, useRef, useState, type RefObject } from 'react'
import { useAuth } from '@/auth/use-auth'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { signInHold } from '@/lib/sign-in-hold'
import { hasUnsavedWork } from '@/lib/unsaved-work'
import { SignInSteps } from '@/routes/sign-in-steps'

/** How long no key has been pressed before the password box takes the focus. */
const TYPING_PAUSE_MS = 600

const KEY_EVENTS = ['keydown', 'keypress', 'keyup'] as const

export function SignInEndedBox({ onSignOut, signingOut }: { onSignOut: () => void; signingOut: boolean }) {
  const { user, signInEnded = false } = useAuth()
  // While this is on screen a refused request waits for it.
  useEffect(() => signInHold.ask(), [])
  return signInEnded && user ? <Box email={user.email} onSignOut={onSignOut} signingOut={signingOut} /> : null
}

function Box({ email, onSignOut, signingOut }: { email: string; onSignOut: () => void; signingOut: boolean }) {
  const popup = useRef<HTMLDivElement>(null)
  useFocusBack()
  useKeysKept()
  const typingPaused = useTypingPaused(popup)
  const [asking, setAsking] = useState(false)

  return (
    <Dialog open disablePointerDismissal>
      <DialogContent
        ref={popup}
        data-slot="sign-in-ended"
        showCloseButton={false}
        initialFocus={popup}
        finalFocus={false}
        // Dimmed, not blurred: what was typed can still be read.
        overlayClassName="supports-backdrop-filter:backdrop-blur-none"
        // A phone: across the top, where the keyboard never covers it.
        className="top-0 left-0 max-h-dvh max-w-none translate-x-0 translate-y-0 gap-6 overflow-y-auto rounded-t-none rounded-b-xl p-6 pt-[calc(--spacing(6)+env(safe-area-inset-top))] sm:max-w-none md:top-1/2 md:left-1/2 md:max-w-[26.25rem] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:pt-6"
      >
        {/* Kept mounted while Sign Out asks, so a password half typed is still there. */}
        <div className="flex flex-col gap-6" hidden={asking}>
          <SignInSteps account={email} focusPassword={typingPaused} compact onSignedIn={() => {}}>
            {({ step, form }) => (
              <>
                {!asking && (
                  <DialogHeader>
                    <DialogTitle>Your Sign-In Ended</DialogTitle>
                    <DialogDescription>
                      {step === 'code'
                        ? 'Your account has two-step sign-in. What you typed is still here.'
                        : "What you typed is kept on this page, and saves once you're signed in."}
                    </DialogDescription>
                  </DialogHeader>
                )}
                {form}
              </>
            )}
          </SignInSteps>
          <Button
            variant="outline"
            disabled={signingOut}
            onClick={() => (signInHold.holdsWrites() || hasUnsavedWork() ? setAsking(true) : onSignOut())}
          >
            {signingOut && <Spinner className="size-4" />}
            Sign Out
          </Button>
        </div>
        {asking && (
          <>
            <DialogHeader>
              <DialogTitle>Sign out without saving?</DialogTitle>
              <DialogDescription>What you typed hasn't been saved. Signing out loses it.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" autoFocus disabled={signingOut} onClick={() => setAsking(false)}>
                Go Back
              </Button>
              <Button variant="destructive" disabled={signingOut} onClick={onSignOut}>
                {signingOut && <Spinner className="size-4" />}
                Sign Out
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

// Where the focus was, read before the box takes it, and put back once the
// box is gone: after the page behind it can be focused again. In rich text
// the caret too, which a plain focus() may put at the start.
function useFocusBack() {
  const [before] = useState(() => {
    const element = document.activeElement
    const selection = element instanceof HTMLElement && element.isContentEditable ? window.getSelection() : null
    return { element, range: selection?.rangeCount ? selection.getRangeAt(0).cloneRange() : null }
  })
  useEffect(
    () => () => {
      setTimeout(() => {
        const { element, range } = before
        // Signed out, or its record gone meanwhile.
        if (!(element instanceof HTMLElement) || !element.isConnected || element === document.body) return
        element.focus({ preventScroll: true })
        if (!range || !element.contains(range.startContainer)) return
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }, 0)
    },
    [before],
  )
}

function useKeysKept() {
  useEffect(() => {
    const keep = (event: Event) => event.stopPropagation()
    for (const type of KEY_EVENTS) document.body.addEventListener(type, keep)
    return () => {
      for (const type of KEY_EVENTS) document.body.removeEventListener(type, keep)
    }
  }, [])
}

// True once no key has been pressed for a moment. Until then a Tab doesn't
// move into the box's fields either: in a note it indents.
function useTypingPaused(popup: RefObject<HTMLElement | null>): boolean {
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (paused) return
    let timer = window.setTimeout(() => setPaused(true), TYPING_PAUSE_MS)
    const onKeyDown = (event: KeyboardEvent) => {
      const at = document.activeElement
      // Clicked into a field of the box: those keys are meant for it.
      if (at !== popup.current && popup.current?.contains(at)) return
      if (event.key === 'Tab') event.preventDefault()
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setPaused(true), TYPING_PAUSE_MS)
    }
    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown, true)
    }
  }, [paused, popup])
  return paused
}
