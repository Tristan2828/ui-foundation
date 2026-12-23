// The player's chrome, React-free: when it shows (src/tv/player/idle-chrome.ts),
// the clock's words and where a seek bar's parts go. In a browser:
// e2e/tv-player.spec.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { chapterStep, currentChapter } from '../src/tv/player/chapters'
import { formatClock } from '../src/tv/player/format-clock'
import { createIdleChrome } from '../src/tv/player/idle-chrome'
import { chapterMask, seekPercent } from '../src/tv/player/seek-layout'

describe('formatClock', () => {
  it.each([
    [0, '0:00'],
    [9.9, '0:09'],
    [598, '9:58'],
    [3599, '59:59'],
    [3600, '1:00:00'],
    [3723, '1:02:03'],
    [36000, '10:00:00'],
  ])('%d seconds is %s', (seconds, words) => expect(formatClock(seconds)).toBe(words))

  it.each([NaN, Infinity, -5])('%d, a time not known yet, is 0:00', (seconds) => expect(formatClock(seconds)).toBe('0:00'))
})

describe('chapters', () => {
  // Out of order, as a file may list them; the first starts late.
  const CHAPTERS = [{ start: 300, title: 'Two' }, { start: 10, title: 'One' }, { start: 600, title: 'Three' }]

  it.each([
    [9, undefined],
    [10, 'One'],
    [299.9, 'One'],
    [300, 'Two'],
    [9000, 'Three'],
  ])('at %d the chapter is %s', (position, title) => expect(currentChapter(position, CHAPTERS)?.title).toBe(title))

  it.each([
    [450, 300],
    [303.1, 300],
    // Within 3 seconds of its start: the one before.
    [303, 10],
    [300, 10],
    // Nothing before the first.
    [11, 10],
    [200, 10],
    [5, null],
  ])('previous at %d goes to %s', (position, to) => expect(chapterStep(position, CHAPTERS, 'previous')).toBe(to))

  it.each([
    [0, 10],
    [10, 300],
    // Landed just short of where the last press went.
    [299.7, 600],
    [299, 300],
    [600, null],
  ])('next at %d goes to %s', (position, to) => expect(chapterStep(position, CHAPTERS, 'next')).toBe(to))

  it('with none, there is nowhere to go', () => {
    expect([currentChapter(5, []), chapterStep(5, [], 'previous'), chapterStep(5, [], 'next')]).toEqual([null, null, null])
  })
})

describe('the chrome', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }))
  afterEach(() => void vi.useRealTimers())
  // Past the press: the next bump is another one.
  const press = async (chrome: ReturnType<typeof createIdleChrome>) => {
    const was = chrome.bump()
    await Promise.resolve()
    return was
  }

  it('hides 3.5 seconds after the last press', async () => {
    const chrome = createIdleChrome()
    chrome.start()
    vi.advanceTimersByTime(3000)
    await press(chrome)
    vi.advanceTimersByTime(3499)
    expect(chrome.visible()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(chrome.visible()).toBe(false)
  })

  it('a press says whether it was showing, to everyone who asks during it', async () => {
    const chrome = createIdleChrome()
    chrome.start()
    vi.advanceTimersByTime(3500)
    // The engine's own bump, then the screen's in the same press.
    expect(chrome.bump()).toBe(false)
    expect(chrome.bump()).toBe(false)
    await Promise.resolve()
    expect(await press(chrome)).toBe(true)
  })

  it('a hold shows it and keeps it; the wait starts over when it ends', () => {
    const chrome = createIdleChrome()
    chrome.start()
    vi.advanceTimersByTime(3500)
    chrome.configure({ hideAfterMs: 3500, hold: true })
    expect(chrome.visible()).toBe(true)
    vi.advanceTimersByTime(60_000)
    expect(chrome.visible()).toBe(true)
    chrome.configure({ hideAfterMs: 3500, hold: false })
    vi.advanceTimersByTime(3499)
    expect(chrome.visible()).toBe(true)
    vi.advanceTimersByTime(1)
    expect(chrome.visible()).toBe(false)
  })

  it('waits as long as it is told, and not at all once stopped', () => {
    const chrome = createIdleChrome()
    chrome.configure({ hideAfterMs: 1000, hold: false })
    const stop = chrome.start()
    vi.advanceTimersByTime(1000)
    expect(chrome.visible()).toBe(false)
    chrome.bump()
    stop()
    vi.advanceTimersByTime(5000)
    expect(chrome.visible()).toBe(true)
  })
})

describe('the seek bar', () => {
  it('places a time along the bar, inside its ends', () => {
    expect(seekPercent(300, 1200)).toBe(25)
    expect(seekPercent(-5, 1200)).toBe(0)
    expect(seekPercent(1300, 1200)).toBe(100)
  })

  it('is empty while the duration is not known', () => {
    for (const duration of [0, NaN, Infinity]) expect(seekPercent(10, duration)).toBe(0)
  })

  it('cuts a gap at each chapter but one at an end', () => {
    expect(chapterMask([{ start: 0 }, { start: 1200 }], 1200)).toBeUndefined()
    const mask = chapterMask([{ start: 600 }, { start: 0 }, { start: 300 }], 1200)!
    expect([...mask.matchAll(/transparent calc\(([\d.]+)% -/g)].map(([, place]) => place)).toEqual(['25', '50'])
  })
})
