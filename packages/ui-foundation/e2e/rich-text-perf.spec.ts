import type { Page } from '@playwright/test'
import { expect, test } from './test'
import { sectionsNote } from '../src/components/app/rich-text-long-note.fixtures'

// Typing in a long note (a perf budget): about 5,000 words
// with 13 tables, typed into under 4× CPU throttling (Chrome's DevTools
// Protocol), the speed of a mid-range phone. Before the fix each key ran
// the whole merge back to Markdown and re-rendered every table's grips:
// 0.9 s a key. Now the merge waits for a pause, so no key's work is a
// long task over 50 ms. The control shows the measure catches per-key
// work: the same typing with 80 ms of work added to each key fails it.
const LONG_NOTE = 'http://localhost:6180/story.html?id=app-richtexteditor--long-note'
const BUDGET_MS = 50
const KEYS = 'steady words'

function editor(page: Page) {
  return page.getByRole('textbox', { name: 'long note', exact: true })
}

// Long tasks (over 50 ms, the browser's own threshold) from here on.
async function watchLongTasks(page: Page) {
  await page.evaluate(() => {
    const seen: number[] = []
    ;(window as unknown as { longTasks: number[] }).longTasks = seen
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.push(entry.duration)
    }).observe({ type: 'longtask' })
  })
}

const longTasks = (page: Page) => page.evaluate(() => (window as unknown as { longTasks: number[] }).longTasks)

// The long notes' pauses: long tasks with when they started, so a pause's
// are told from the keys' own (the keys have their own budget above).
async function watchTimedLongTasks(page: Page) {
  await page.evaluate(() => {
    const seen: { start: number; duration: number }[] = []
    ;(window as unknown as { timedTasks: typeof seen }).timedTasks = seen
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) seen.push({ start: entry.startTime, duration: entry.duration })
    }).observe({ type: 'longtask' })
  })
}

// Types `text`, then waits out the pause and the save: the long tasks that
// started after the last key.
async function typeThenPause(page: Page, text: string): Promise<number[]> {
  await page.keyboard.type(text, { delay: 80 })
  const lastKey = await page.evaluate(() => performance.now())
  // eslint-disable-next-line no-restricted-properties -- the measure: the long tasks a pause after the last key runs
  await page.waitForTimeout(1000)
  return page.evaluate(
    (after) => (window as unknown as { timedTasks: { start: number; duration: number }[] }).timedTasks.filter((task) => task.start >= after).map((task) => task.duration),
    lastKey,
  )
}

// Types into the middle of the note, one key every 60 ms (a fast typist),
// throttled; the long tasks seen while typing, before the pause after it.
async function typeThrottled(page: Page) {
  await page.goto(LONG_NOTE)
  await expect(editor(page)).toBeVisible()
  const middle = editor(page).getByRole('heading', { name: 'Part 7' }).locator('xpath=following-sibling::p[1]')
  await middle.click()
  await expect(editor(page)).toBeFocused()
  await page.keyboard.press('End')
  // Opening the note isn't measured, nor the first letter and first space
  // after it: each pays once for compiling its path (the first letter's
  // layout too, about 45 ms throttled; the first space, its link and
  // input-rule checks, up to about 50). After a pause or a caret move the
  // first key is about 25 ms. Their merge has run before typing starts.
  await page.keyboard.type('a b', { delay: 60 })
  // eslint-disable-next-line no-restricted-properties -- the measure: a first merge run before the timed typing starts
  await page.waitForTimeout(1500)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await watchLongTasks(page)
  await page.keyboard.type(KEYS, { delay: 60 })
  // Within the pause (300 ms), so the merge it waits for isn't counted.
  // eslint-disable-next-line no-restricted-properties -- the measure: read within the 300 ms pause, so the merge it waits for isn't counted
  await page.waitForTimeout(100)
  const tasks = await longTasks(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
  return tasks
}

test.describe('rich text: typing in a long note', () => {
  // One at a time: two throttled pages at once share the machine's CPU.
  test.describe.configure({ mode: 'serial' })
  test.skip(({ browserName }) => browserName !== 'chromium', 'CPU throttling and long tasks are Chromium’s')

  test(`no key is a long task over ${BUDGET_MS} ms, throttled 4×`, async ({ page }) => {
    const tasks = await typeThrottled(page)
    expect(tasks.filter((duration) => duration > BUDGET_MS), `long tasks: ${tasks.map(Math.round).join(', ')} ms`).toEqual([])
    // The typing is all there, and saved once typing stops.
    await expect(page.getByTestId('saved-long note')).toContainText(KEYS)
  })

  test('control: 80 ms of work on each key fails the budget', async ({ page }) => {
    await page.addInitScript(() => {
      window.addEventListener(
        'keydown',
        () => {
          // Busy for 80 ms of the clock, however fast the CPU runs.
          const until = performance.now() + 80
          while (performance.now() < until) {
            // busy
          }
        },
        true,
      )
    })
    const tasks = await typeThrottled(page)
    expect(tasks.filter((duration) => duration > BUDGET_MS).length).toBeGreaterThanOrEqual(KEYS.length / 2)
  })

  test('the typing is reported at once on leaving the text, before the pause', async ({ page }) => {
    await page.goto(LONG_NOTE)
    await expect(editor(page)).toBeVisible()
    await editor(page).getByRole('heading', { name: 'Part 3' }).click()
    await expect(editor(page)).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.type(' quick')
    // Blurred in the same task as the check: the merge ran in the blur.
    const reported = await page.evaluate(() => {
      const text = document.querySelector<HTMLElement>('[contenteditable="true"]')!
      const saved = document.querySelector('[data-testid="saved-long note"]')!
      const before = saved.textContent!.includes('Part 3 quick')
      text.blur()
      return new Promise<{ before: boolean; after: boolean }>((resolve) =>
        // A frame later: React has drawn what onChange set, well inside the pause.
        requestAnimationFrame(() => resolve({ before, after: saved.textContent!.includes('Part 3 quick') })),
      )
    })
    expect(reported).toEqual({ before: false, after: true })
  })
})

// The pause after typing in a notes app's long note (LongNoteSections):
// about 157,000 characters of short sections, 3,600 blocks, the size the
// Quick Jot app measures its autosave on. Once typing stops, the editor
// writes the note back to Markdown and merges it with what was saved.
// Before, that was one long task of about 0.5 s, 0.2 s after the last key:
// a key typed then waited for it. Now the document is serialized by its
// runs of blocks (rich-text-serialize.ts) and the merge reads only the
// changed stretch (markdown-merge.ts), so nothing in a pause is a long
// task (over 50 ms) and the save is the note as typed, byte for byte. Three
// pauses in a row are measured, not one: in 16 pauses unthrottled on a
// desktop none held a long task. Throttled, they still do (2×: up to about
// 0.2 s; 4×: 0.06 to 0.3 s), so the budget is unthrottled. The control
// shows the measure catches work in the pause.
test.describe('rich text: the pause after typing in a 157,000-character note', () => {
  test.describe.configure({ mode: 'serial' })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Long tasks are Chromium’s')
  const SECTIONS = 'http://localhost:6180/story.html?id=app-richtexteditor--long-note-sections'
  const notes = (page: Page) => page.getByRole('textbox', { name: 'sections note', exact: true })
  const saved = (page: Page) => page.getByTestId('saved-sections note')
  const TYPED = [' abc', ' def', ' ghi']

  // Types at the note's end three times, waiting out each pause and its
  // save, and returns the long tasks seen in the pauses, from each last key
  // until well after its save.
  async function pauseAfterTyping(page: Page) {
    test.setTimeout(120_000)
    await page.goto(SECTIONS)
    await expect(notes(page)).toBeVisible({ timeout: 60_000 })
    await notes(page).getByRole('heading', { name: 'Section 1', exact: true }).click()
    await expect(notes(page)).toBeFocused()
    // eslint-disable-next-line no-restricted-properties -- the measure: focus settled the same way every run
    await page.waitForTimeout(400)
    await page.keyboard.press('ControlOrMeta+End')
    // A first edit and its save aren't measured: each path compiles once.
    await page.keyboard.type(' x', { delay: 80 })
    await expect(saved(page)).toContainText('another point x')
    // eslint-disable-next-line no-restricted-properties -- the measure: the first save's work done before timing starts
    await page.waitForTimeout(2000)
    await watchTimedLongTasks(page)
    const tasks: number[] = []
    for (const word of TYPED) {
      tasks.push(...(await typeThenPause(page, word)))
      await expect(saved(page)).toContainText(`another point x${TYPED.slice(0, TYPED.indexOf(word) + 1).join('')}`)
    }
    return tasks
  }

  test(`nothing in three pauses is a long task over ${BUDGET_MS} ms, and the save is the note as typed`, async ({ page }) => {
    const tasks = await pauseAfterTyping(page)
    expect(tasks.filter((duration) => duration > BUDGET_MS), `long tasks: ${tasks.map(Math.round).join(', ')} ms`).toEqual([])
    // The note as it opened, with the typing at its end: every other byte kept.
    const opened = sectionsNote()
    expect(await saved(page).textContent()).toBe(opened.replace(/another point\n$/, `another point x${TYPED.join('')}\n`))
  })

  test('control: 120 ms of work in the pause fails the budget', async ({ page }) => {
    await page.addInitScript(() => {
      // 120 ms busy, 400 ms after each key (in the pause, past the merge).
      window.addEventListener(
        'keydown',
        () =>
          setTimeout(() => {
            const until = performance.now() + 120
            while (performance.now() < until) {
              // busy
            }
          }, 400),
        true,
      )
    })
    const tasks = await pauseAfterTyping(page)
    expect(tasks.filter((duration) => duration > BUDGET_MS).length).toBeGreaterThanOrEqual(1)
  })
})

// Typed at length in one editor (LongNotePasted): the same 157,000
// characters pasted into an empty note, then typed in, all in the editor
// that opened empty. Everything is new since it opened, so every block is
// one the editor wrote. Before, each pause here was one long task of about
// 0.25 s that didn't shrink as the sitting went on: the merge placed each
// written block with a search over all the others, and the run serializer
// was never checked (an empty note has one run), so the note was
// serialized whole each time. Now, from the second pause after the paste,
// nothing in a pause is a long task, and the save is the note as typed.
test.describe('rich text: typed at length in one editor, a 157,000-character note', () => {
  test.describe.configure({ mode: 'serial' })
  test.skip(({ browserName }) => browserName !== 'chromium', 'Long tasks are Chromium’s')
  const PASTED = 'http://localhost:6180/story.html?id=app-richtexteditor--long-note-pasted'
  const notes = (page: Page) => page.getByRole('textbox', { name: 'pasted note', exact: true })
  const saved = (page: Page) => page.getByTestId('saved-pasted note')

  test(`after the paste, nothing in a pause is a long task over ${BUDGET_MS} ms, and the save is the note as typed`, async ({ page }) => {
    test.setTimeout(180_000)
    await page.goto(PASTED)
    await expect(notes(page)).toBeVisible({ timeout: 60_000 })
    await notes(page).click()
    await expect(notes(page)).toBeFocused()
    const markdown = sectionsNote()
    await page.evaluate((text) => {
      const data = new DataTransfer()
      data.setData('text/plain', text)
      document.activeElement?.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))
    }, markdown)
    await expect(saved(page)).toContainText('another point', { timeout: 60_000 })
    // eslint-disable-next-line no-restricted-properties -- the measure: the paste's work done before timing starts
    await page.waitForTimeout(1500)
    // The pause after the paste's save (each path compiles once, and the
    // runs are checked).
    await page.keyboard.press('ControlOrMeta+End')
    await page.keyboard.type(' x', { delay: 80 })
    await expect(saved(page)).toContainText('another point x')
    // eslint-disable-next-line no-restricted-properties -- the measure: the first save's work done before timing starts
    await page.waitForTimeout(2000)
    await watchTimedLongTasks(page)
    const tasks: number[] = []
    for (const word of [' abc', ' def', ' ghi']) tasks.push(...(await typeThenPause(page, word)))
    expect(tasks.filter((duration) => duration > BUDGET_MS), `long tasks: ${tasks.map(Math.round).join(', ')} ms`).toEqual([])
    expect(await saved(page).textContent()).toBe(markdown.replace(/another point\n$/, 'another point x abc def ghi\n'))
  })
})
