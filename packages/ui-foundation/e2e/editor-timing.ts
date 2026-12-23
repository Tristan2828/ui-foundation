import type { Page } from '@playwright/test'

// The rich-text editor's own clocks. A spec waits on what's on screen; these
// are the moments nothing on screen shows, each named for the clock it
// outlasts, so a spec never sleeps for an unexplained number.

// ProseMirror reads the browser's caret on the page's `selectionchange`, a
// task that can land after the next key, which then acts on the old caret.
// Firing the event has the editor read the caret now: no wait at all.
export async function caretRead(page: Page) {
  await page.evaluate(() => document.dispatchEvent(new Event('selectionchange')))
}

// ProseMirror checks the browser's caret 20 ms after the editor takes focus
// (a click) and puts its own selection back if the two differ, so a key in
// that moment that moved the caret is undone.
export async function focusSettled(page: Page) {
  // eslint-disable-next-line no-restricted-properties -- ProseMirror's focus check is a timer, with nothing on screen to wait on
  await page.waitForTimeout(100)
}

// ProseMirror reads a caret collapsed onto the document's start within
// 200 ms of taking focus as the browser resetting the selection, and puts
// the old one back: Home or Ctrl/Cmd+Home on the first line needs this.
// No person is that fast.
export const PAST_FOCUS_MS = 300

export async function pastFocus(page: Page) {
  // eslint-disable-next-line no-restricted-properties -- ProseMirror's 200 ms focus window, with nothing on screen to wait on
  await page.waitForTimeout(PAST_FOCUS_MS)
}

// RichTextEditor reports an edit a pause after typing stops (300 ms): what
// it saved is read after that pause, and a check that nothing was saved
// waits it out.
export async function afterPause(page: Page) {
  // eslint-disable-next-line no-restricted-properties -- the editor's save debounce: "nothing saved" has no event to wait on
  await page.waitForTimeout(400)
}

// ProseMirror counts its own clicks: one within 500 ms of the last, near
// it, is a double click (a word selected). A single click after a click
// waits this out.
export async function pastDoubleClick(page: Page) {
  // eslint-disable-next-line no-restricted-properties -- ProseMirror's double-click window is a timer
  await page.waitForTimeout(600)
}

// ProseMirror's history joins edits less than 500 ms apart into one undo
// step: a pause this long makes the next edit a step of its own.
export async function newUndoStep(page: Page) {
  // eslint-disable-next-line no-restricted-properties -- the history's grouping delay is a timer
  await page.waitForTimeout(700)
}

// Alt+F10 in the same moment a floating bar appears, before the browser
// draws a frame: the earliest a key can land on it, and no press from
// outside the page is that exact. Call it before what brings the bar up.
export async function altF10AsItAppears(page: Page, text: string, slot: string) {
  await page.evaluate(
    ({ text, slot }) => {
      const observer = new MutationObserver(() => {
        const bar = document.querySelector<HTMLElement>(`[data-slot=${slot}]`)
        if (!bar?.style.top) return
        observer.disconnect()
        const editor = document.getElementById(text)!
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', altKey: true, bubbles: true, cancelable: true }))
      })
      observer.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['style'] })
    },
    { text, slot },
  )
}
