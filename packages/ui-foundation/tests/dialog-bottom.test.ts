// How far up a phone's toasts start while a dialog is open
// (lib/dialog-bottom.ts). In the browser: e2e/feedback.spec.ts.
import { describe, expect, it } from 'vitest'
import { dialogBottom } from '../src/lib/dialog-bottom'

const WINDOW = 812

describe('the room a dialog takes at the bottom', () => {
  it('is a bottom sheet\'s whole height, so the toast sits over the page', () => {
    expect(dialogBottom({ window: WINDOW, top: 620, bottom: WINDOW, bar: 706 })).toBe(192)
  })

  it('is the bar of buttons when the dialog fills the screen', () => {
    expect(dialogBottom({ window: WINDOW, top: 0, bottom: WINDOW, bar: 747 })).toBe(65)
  })

  it('is the bar of buttons when a sheet leaves too little room above it', () => {
    expect(dialogBottom({ window: WINDOW, top: 40, bottom: WINDOW, bar: 706 })).toBe(106)
  })

  it('is no less than nothing while a tall sheet\'s buttons are scrolled out below', () => {
    expect(dialogBottom({ window: WINDOW, top: 122, bottom: WINDOW, bar: 1400 })).toBe(0)
  })

  it('is none for a full screen with no bar of buttons', () => {
    expect(dialogBottom({ window: WINDOW, top: 0, bottom: WINDOW })).toBe(0)
  })

  it('is none for a dialog in the middle, its buttons clear of the toasts', () => {
    expect(dialogBottom({ window: WINDOW, top: 300, bottom: 520, bar: 460 })).toBe(0)
  })

  it('keeps clear of a tall dialog in the middle that reaches near the bottom', () => {
    expect(dialogBottom({ window: WINDOW, top: 16, bottom: WINDOW - 16, bar: 730 })).toBe(82)
  })
})
