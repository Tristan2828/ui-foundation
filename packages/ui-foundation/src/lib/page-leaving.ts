// The page is going away (closing the tab, hidden on a phone): requests
// started now ask the browser to finish them after the page is gone
// (`keepalive`), so the last autosave still arrives. LeaveGuard
// marks it; the transport reads it. Only a body that fits the browser's
// keepalive budget (64 KB across the page's keepalive requests in flight,
// a request past it refused) goes that way: the transport counts the
// bytes of each until it's answered. A longer body goes as an ordinary
// request, which the leave prompt (`beforeunload`) gives time to finish;
// a long text's leaving save is a change, not the whole text
// (`saveChange`, lib/text-change.ts), so it fits.

/** One request's most, under the browser's 64 KB keepalive budget, with room for a second. */
export const KEEPALIVE_MAX_BYTES = 30_000

/**
 * The most a long text's change takes when it's sent as whole lines
 * (`textChangeByLine`): half, so a long line leaves room for the page's
 * other saves. Past it the smallest change goes instead.
 */
export const LINES_MAX_BYTES = KEEPALIVE_MAX_BYTES / 2

/** The most in flight at once across the page's keepalive requests: under Chrome's 64 KiB. */
export const KEEPALIVE_BUDGET_BYTES = 60_000

// The bytes of keepalive requests sent and not yet answered.
let inFlightBytes = 0

// How long after the mark a request still counts as made while leaving:
// the save goes through the mutation queue first.
const LEAVING_FOR_MS = 2_000

let leavingUntil = 0

/** The page is closing or hidden: requests started in the next moment use `keepalive`. */
export function markPageLeaving(now = Date.now()) {
  leavingUntil = now + LEAVING_FOR_MS
}

/** The page is back (visible again): requests are ordinary again. */
export function clearPageLeaving() {
  leavingUntil = 0
}

// The body's size when a request with it, started now, should be sent with
// `keepalive`, else null.
function keepaliveBytes(body: unknown, now: number): number | null {
  if (now >= leavingUntil) return null
  // A save's JSON; nothing else (a GET, an upload's form) needs it.
  if (typeof body !== 'string') return null
  const bytes = new TextEncoder().encode(body).length
  if (bytes > KEEPALIVE_MAX_BYTES || inFlightBytes + bytes > KEEPALIVE_BUDGET_BYTES) return null
  return bytes
}

/** Whether a request with this body, started now, should be sent with `keepalive`. */
export function keepaliveFor(body: unknown, now = Date.now()): boolean {
  return keepaliveBytes(body, now) !== null
}

/**
 * For a request about to start: when it should go with `keepalive`, its
 * bytes are counted against the budget and this returns the function to
 * call once it's answered (or failed); otherwise null.
 */
export function reserveKeepalive(body: unknown, now = Date.now()): (() => void) | null {
  const bytes = keepaliveBytes(body, now)
  if (bytes === null) return null
  inFlightBytes += bytes
  let released = false
  return () => {
    if (released) return
    released = true
    inFlightBytes -= bytes
  }
}
