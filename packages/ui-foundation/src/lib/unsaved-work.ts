// Whether anything on the page was typed and isn't saved, asked in one
// place: signing out over a page (sign-in-ended-box.tsx) says so first.
// Each leave guard adds its own check (LeaveGuard, FormLeaveGuard).
import { flushPendingEdits } from './pending-edits'

const checks = new Set<() => boolean>()

/** Adds a check, asked each time; returns the undo. */
export function watchUnsavedWork(check: () => boolean): () => void {
  checks.add(check)
  return () => {
    checks.delete(check)
  }
}

export function hasUnsavedWork(): boolean {
  // What an editor holds back until its pause counts.
  flushPendingEdits()
  return [...checks].some((check) => check())
}
