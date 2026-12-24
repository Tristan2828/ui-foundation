import type { Page } from '@playwright/test'
import AxeBuilder from './axe'
import { expect, test } from './test'
import { waitForTransitions } from '../src/testing/transitions'

// The dialogs and feedback standard in a real browser: DeleteAction,
// the toaster's place and lifetimes, an action's error beside
// it, the skeleton's delay, a job's progress and the
// offline bar. Axe in both themes and the icons' 3:1 are
// e2e/fixtures-visual.spec.ts's.
const story = (id: string) => `http://localhost:6180/story.html?id=${id}`

const LAPTOP = { width: 1280, height: 800 }
const PHONE = { width: 375, height: 812 }

const toast = (page: Page, text: string) => page.locator('[data-sonner-toast]').filter({ hasText: text })

test.describe('DeleteAction', () => {
  test('a soft delete asks, says it comes back, then "Deleted <name>" with Undo, which restores it', async ({ page }) => {
    await page.setViewportSize(LAPTOP)
    await page.goto(story('app-deleteaction--soft'))
    await page.getByRole('button', { name: 'Delete' }).nth(1).click()

    const dialog = page.getByRole('dialog', { name: 'Delete Harbor Light?' })
    await expect(dialog.getByText('It goes to Deleted, and Restore brings it back.')).toBeVisible()
    // Cancel first, then the filled destructive button.
    const buttons = dialog.getByRole('button')
    await expect(buttons.filter({ hasText: /^(Cancel|Delete)$/ })).toHaveText(['Cancel', 'Delete'])
    await expect(dialog.getByRole('button', { name: 'Delete' })).toHaveAttribute('data-variant', 'destructive')

    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByText('Harbor Light', { exact: true })).toHaveCount(0)
    const deleted = toast(page, 'Deleted Harbor Light')
    await expect(deleted).toBeVisible()

    await deleted.getByRole('button', { name: 'Undo' }).click()
    await expect(toast(page, 'Restored Harbor Light')).toBeVisible()
    await expect(page.getByText('Harbor Light', { exact: true })).toBeVisible()
  })

  test('a hard delete says it can\'t be undone, and its toast has no Undo', async ({ page }) => {
    await page.goto(story('app-deleteaction--hard'))
    await page.getByRole('button', { name: 'Delete' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete the Nov 1 balance?' })
    await expect(dialog.getByText('This can’t be undone.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(page.getByText('The Nov 1 balance is gone.')).toBeVisible()
    const deleted = toast(page, 'Deleted the Nov 1 balance')
    await expect(deleted).toBeVisible()
    await expect(deleted.getByRole('button', { name: 'Undo' })).toHaveCount(0)
  })

  test('verb="Retire" asks, acts and says it in its own word', async ({ page }) => {
    await page.goto(story('app-deleteaction--retire'))
    await page.getByRole('button', { name: 'Retire' }).click()
    const dialog = page.getByRole('dialog', { name: 'Retire Corner Market?' })
    await dialog.getByRole('button', { name: 'Retire' }).click()
    await expect(toast(page, 'Retired Corner Market')).toBeVisible()
  })

  test('a refused delete stays open with the reason beside the button, and Try again finishes it', async ({ page }) => {
    await page.goto(story('app-deleteaction--refused'))
    await page.getByRole('button', { name: 'Delete' }).click()
    const dialog = page.getByRole('dialog', { name: 'Delete Harbor Light?' })
    await dialog.getByRole('button', { name: 'Delete' }).click()
    await expect(dialog.getByText('The server didn’t answer. Try again.')).toBeVisible()
    // Not a toast: the reason is in the dialog, beside what failed.
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)

    await dialog.getByRole('button', { name: 'Try Again' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(toast(page, 'Deleted Harbor Light')).toBeVisible()
  })

  test('reason: one field between the sentence and the buttons, its words reach onDelete, Try again keeps them', async ({ page }) => {
    await page.setViewportSize(LAPTOP)
    await page.goto(story('app-deleteaction--with-reason'))
    await page.getByRole('button', { name: 'Remove' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove Corner Market?' })
    // The confirm's width and its order: sentence, field, buttons.
    // Its layout width: the opening zoom scales the box, not the layout.
    expect(await dialog.evaluate((element) => (element as HTMLElement).offsetWidth)).toBe(420)
    await waitForTransitions(page)
    const box = dialog.getByRole('textbox', { name: 'Why remove it?' })
    await expect(dialog.getByText('Kept with its history.')).toBeVisible()
    const sentence = (await dialog.getByText('It comes off the list; its history stays.').boundingBox())!
    const field = (await box.boundingBox())!
    const button = (await dialog.getByRole('button', { name: 'Remove' }).boundingBox())!
    expect(sentence.y).toBeLessThan(field.y)
    expect(field.y + field.height).toBeLessThan(button.y)
    await expect(dialog.getByRole('button', { name: 'Remove' })).toHaveAttribute('data-variant', 'destructive')

    await box.fill('  Closed for good  ')
    await dialog.getByRole('button', { name: 'Remove' }).click()
    await expect(dialog.getByText('The server didn’t answer. Try again.')).toBeVisible()
    await expect(box).toHaveValue('  Closed for good  ')
    await dialog.getByRole('button', { name: 'Try Again' }).click()
    await expect(dialog).toHaveCount(0)
    await expect(toast(page, 'Removed Corner Market')).toBeVisible()
    await expect(page.getByTestId('reason')).toHaveText('Closed for good')
  })

  test('reason: closing with something typed asks first; with nothing typed it just closes', async ({ page }) => {
    await page.goto(story('app-deleteaction--with-reason'))
    await page.getByRole('button', { name: 'Remove' }).click()
    const dialog = page.getByRole('dialog', { name: 'Remove Corner Market?' })
    await page.keyboard.press('Escape')
    await expect(dialog).toHaveCount(0)

    await page.getByRole('button', { name: 'Remove' }).click()
    await dialog.getByRole('textbox', { name: 'Why remove it?' }).fill('Moved away')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    const ask = page.getByRole('dialog', { name: 'Discard your changes?' })
    await expect(ask).toBeVisible()
    await ask.getByRole('button', { name: 'Keep Editing' }).click()
    await expect(dialog.getByRole('textbox', { name: 'Why remove it?' })).toHaveValue('Moved away')

    await page.keyboard.press('Escape')
    await ask.getByRole('button', { name: 'Discard' }).click()
    await expect(dialog).toHaveCount(0)
    // Opened again, it starts empty.
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(dialog.getByRole('textbox', { name: 'Why remove it?' })).toHaveValue('')
  })

  test('reason: on a phone the field sits in the bottom sheet above the full-width buttons', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('app-deleteaction--open-with-reason'))
    const dialog = page.getByRole('dialog', { name: 'Remove Corner Market?' })
    const field = (await dialog.getByRole('textbox', { name: 'Why remove it?' }).boundingBox())!
    const remove = (await dialog.getByRole('button', { name: 'Remove' }).boundingBox())!
    expect(field.y + field.height).toBeLessThan(remove.y)
    expect(remove.width).toBeGreaterThan(300)
  })
})

test.describe('the toaster', () => {
  test('is at the top centre on a laptop', async ({ page }) => {
    await page.setViewportSize(LAPTOP)
    await page.goto(story('ui-toast--all-tones'))
    const toaster = page.locator('[data-sonner-toaster]')
    await expect(toaster).toHaveAttribute('data-y-position', 'top')
    await expect(toaster).toHaveAttribute('data-x-position', 'center')
  })

  test('is at the bottom on a phone, above whatever sets --toast-bottom-offset', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('ui-toast--all-tones'))
    const toaster = page.locator('[data-sonner-toaster]')
    await expect(toaster).toHaveAttribute('data-y-position', 'bottom')
    const first = page.locator('[data-sonner-toast]').first()
    await expect(first).toBeVisible()
    await waitForTransitions(page)
    const gapBefore = PHONE.height - (await first.boundingBox())!.y - (await first.boundingBox())!.height
    expect(gapBefore).toBeLessThan(40)

    // A stuck bar of 80px (EntityForm sets this on <html>): the toasts rise above it.
    await page.evaluate(() => document.documentElement.style.setProperty('--toast-bottom-offset', '80px'))
    await waitForTransitions(page)
    const box = (await first.boundingBox())!
    expect(PHONE.height - box.y - box.height).toBeGreaterThanOrEqual(80 + 16 - 1)
  })

  // Settled: the sheet's slide and the toast's own move are over.
  const above = async (page: Page, under: string) => {
    await waitForTransitions(page)
    const failed = toast(page, 'Couldn’t save Harbor Light')
    await expect
      .poll(async () => {
        const at = (await failed.boundingBox())!
        const top = (await page.locator(under).last().boundingBox())!.y
        return at.y >= 0 && at.y + at.height <= top
      })
      .toBe(true)
  }
  const bottomGap = async (page: Page) => {
    const at = (await toast(page, 'Couldn’t save Harbor Light').boundingBox())!
    return PHONE.height - at.y - at.height
  }

  test('on a phone, a toast sits above "Discard your changes?", whose buttons can be tapped at once', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('ui-toast--over-dialog'))
    await expect(toast(page, 'Couldn’t save Harbor Light')).toBeVisible()
    await page.getByRole('button', { name: 'Leave' }).click()
    const ask = page.getByRole('dialog', { name: 'Discard your changes?' })
    await expect(ask).toBeVisible()
    await above(page, '[data-discard-changes]')
    await ask.getByRole('button', { name: 'Keep Editing' }).click({ timeout: 2_000 })
    await expect(ask).toHaveCount(0)
    // Back down once the sheet has gone.
    await expect.poll(() => bottomGap(page)).toBeLessThan(40)
  })

  test('on a phone, a toast sits above a form dialog\'s buttons, then above the question over it, then above the buttons again', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('ui-toast--over-dialog'))
    await expect(toast(page, 'Couldn’t save Harbor Light')).toBeVisible()
    await page.getByRole('button', { name: 'Add a Book' }).click()
    const form = page.getByRole('dialog', { name: 'Add a Book' })
    await expect(form).toBeVisible()
    await above(page, '[data-slot=form-dialog-bar]')
    const overBar = await bottomGap(page)

    await form.getByRole('textbox', { name: 'Title' }).fill('The Long Walk')
    await form.getByRole('button', { name: 'Cancel' }).click({ timeout: 2_000 })
    const ask = page.getByRole('dialog', { name: 'Discard your changes?' })
    await expect(ask).toBeVisible()
    await above(page, '[data-discard-changes]')
    await ask.getByRole('button', { name: 'Keep Editing' }).click({ timeout: 2_000 })
    await expect(ask).toHaveCount(0)
    await expect.poll(() => bottomGap(page)).toBe(overBar)
  })

  test('on a phone, a toast sits above an open sheet from the bottom, and back down once it closes', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('ui-toast--over-sheet'))
    await expect(toast(page, 'Couldn’t save Harbor Light')).toBeVisible()
    // Two sheets are kept mounted, closed: they count for nothing.
    await expect(page.locator('[data-slot=sheet-content][hidden]')).toHaveCount(2)
    await expect.poll(() => bottomGap(page)).toBeLessThan(40)
    for (const name of ['Chapters', 'Shelf']) {
      await page.getByRole('button', { name }).click()
      const sheet = page.getByRole('dialog', { name })
      await expect(sheet).toBeVisible()
      await above(page, '[data-slot=sheet-content]:not([hidden])')
      await sheet.getByRole('button', { name: name === 'Shelf' ? 'Done' : 'Close' }).click({ timeout: 2_000 })
      await expect(sheet).toBeHidden()
      await expect.poll(() => bottomGap(page)).toBeLessThan(40)
    }
  })

  test('on a phone, a sheet too tall for a toast above it keeps its buttons clear once they are scrolled to', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await page.goto(story('ui-toast--over-sheet'))
    await expect(toast(page, 'Couldn’t save Harbor Light')).toBeVisible()
    await page.getByRole('button', { name: 'Every Field' }).click()
    const sheet = page.getByRole('dialog', { name: 'Every Field' })
    await expect(sheet).toBeVisible()
    await waitForTransitions(page)
    await sheet.evaluate((element) => element.scrollTo({ top: element.scrollHeight }))
    await above(page, '[data-slot=sheet-content]:not([hidden]) [data-slot=sheet-footer]')
    await sheet.getByRole('button', { name: 'Done' }).click({ timeout: 2_000 })
    await expect(sheet).toBeHidden()
    await expect.poll(() => bottomGap(page)).toBeLessThan(40)
  })

  test('the icons are in their tones: success, error, info and warning differ', async ({ page }) => {
    await page.goto(story('ui-toast--all-tones'))
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(5)
    const colour = (type: string) =>
      page.locator(`[data-sonner-toast][data-type="${type}"] [data-icon] svg`).first().evaluate((svg) => getComputedStyle(svg).color)
    const colours = await Promise.all(['success', 'error', 'info', 'warning'].map(colour))
    expect(new Set(colours).size).toBe(4)
    const text = await page.locator('[data-sonner-toast][data-type="success"]').first().evaluate((el) => getComputedStyle(el).color)
    expect(colours).not.toContain(text)
  })

  // The second line's colour is a token, so it reads on the popover
  // whichever theme the device is set to, and whichever the page shows:
  // the plain themes, and a palette that forces one.
  for (const device of ['light', 'dark'] as const) {
    for (const look of ['theme=light', 'theme=dark', 'palette=graphite-green', 'palette=palm-lcd']) {
      test(`a toast's description passes contrast (${look}, a device set to ${device})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: device })
        await page.goto(story(`ui-toast--all-tones&${look}`))
        await expect(toast(page, 'Couldn’t save Harbor Light').locator('[data-description]')).toHaveText('Your changes are still on the page.')
        const axe = await new AxeBuilder({ page }).include('[data-sonner-toaster]').withRules(['color-contrast']).analyze()
        expect(axe.violations).toEqual([])
        // Measured, not left out as something axe couldn't tell.
        expect(axe.passes.flatMap((rule) => rule.nodes.map((node) => node.html)).join()).toContain('data-description')
      })
    }

    for (const forced of ['dark', 'light'] as const) {
      test(`a theme forced on the page is the toaster's too (${forced}, a device set to ${device})`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: device })
        await page.goto(story(`ui-toast--forced-theme&theme=${forced}`))
        await expect(page.locator('[data-sonner-toast]')).toHaveCount(5)
        await expect(page.locator('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', forced)
      })
    }
  }

  test('an action that fails after its page was left is a toast that stays until it is closed', async ({ page }) => {
    await page.goto(story('app-feedback--left-the-page'))
    await page.getByRole('button', { name: 'Mark as read and leave' }).click()
    await expect(page.getByText('Another page.')).toBeVisible()
    const failed = toast(page, 'Couldn’t mark Harbor Light as read: the server didn’t answer.')
    await expect(failed).toBeVisible()
    // Past a toast's 4 seconds.
    // eslint-disable-next-line no-restricted-properties -- checks the toast outlasts the standard 4 seconds: nothing to wait on
    await page.waitForTimeout(5_000)
    await expect(failed).toBeVisible()
    await failed.getByRole('button', { name: 'Close toast' }).click()
    await expect(failed).toHaveCount(0)
  })

  test('a job that finishes after its page was left says so in a toast that goes after 4 seconds', async ({ page }) => {
    await page.goto(story('app-feedback--left-the-page'))
    await page.getByRole('button', { name: 'Check prices and leave' }).click()
    await expect(page.getByText('Another page.')).toBeVisible()
    const done = toast(page, 'Checked 12 · 2 deals')
    await expect(done).toBeVisible()
    await expect(done).toHaveCount(0, { timeout: 8_000 })
  })
})

test.describe('an action beside its button', () => {
  test('a failure is a Notice next to it with Try again, never a toast', async ({ page }) => {
    await page.goto(story('app-feedback--action-failed'))
    await page.getByRole('button', { name: 'Mark as Read' }).click()
    const notice = page.locator('[data-slot=action-error] [data-slot=notice]')
    await expect(notice).toContainText('Couldn’t mark Harbor Light as read')
    await expect(notice).toHaveAttribute('data-tone', 'destructive')
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
    await notice.getByRole('button', { name: 'Try Again' }).click()
    await expect(notice).toBeVisible()
  })

  test('a job counts up beside its button, then its result stays; no toast while on screen', async ({ page }) => {
    await page.goto(story('app-feedback--job'))
    await page.getByRole('button', { name: 'Check Prices' }).click()
    const status = page.locator('[data-slot=job-status]')
    await expect(status).toContainText(/Checking \d+ of 12…/)
    await expect(status).toHaveText('Checked 12 · 2 deals')
    await expect(status).toHaveAttribute('data-state', 'done')
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0)
  })
})

test.describe('the skeleton', () => {
  test('a fast load never shows it; a slow one shows it after 300ms', async ({ page }) => {
    await page.goto(story('app-feedback--skeleton-delay'))
    // Record every skeleton that ever became visible.
    await page.evaluate(() => {
      const w = window as unknown as { shownSkeletons: number }
      w.shownSkeletons = 0
      new MutationObserver((records) => {
        for (const record of records) {
          if (record.target instanceof Element && record.target.matches('[data-slot=skeleton][data-shown]')) w.shownSkeletons++
          for (const node of record.addedNodes) if (node instanceof Element && node.matches('[data-slot=skeleton][data-shown]')) w.shownSkeletons++
        }
      }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-shown'] })
    })
    await page.getByRole('button', { name: 'Load Fast' }).click()
    await expect(page.getByText('The Long Walk')).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { shownSkeletons: number }).shownSkeletons)).toBe(0)

    await page.getByRole('button', { name: 'Load Slowly' }).click()
    const skeleton = page.locator('[data-slot=skeleton]').first()
    // There, holding its room, but not shown yet.
    await expect(skeleton).toBeAttached()
    await expect(skeleton).toBeVisible()
    await expect(skeleton).toHaveAttribute('data-shown', 'true')
    await expect(page.getByText('The Long Walk')).toBeVisible()
  })
})

test.describe('OfflineNotice', () => {
  test('shows while the browser is offline, and goes when it\'s back', async ({ page }) => {
    await page.goto(story('app-feedback--offline'))
    const bar = page.getByText('You’re offline. Changes won’t save until you’re back.')
    await expect(bar).toHaveCount(0)
    await page.getByRole('button', { name: 'Lose the Connection' }).click()
    await expect(bar).toBeVisible()
    await expect(page.locator('[data-slot=offline-notice]')).toHaveAttribute('role', 'status')
    await page.getByRole('button', { name: 'Get It Back' }).click()
    await expect(bar).toHaveCount(0)
  })

  test('shows when the page loads offline', async ({ page, context }) => {
    await page.goto(story('app-feedback--offline'))
    await context.setOffline(true)
    await expect(page.getByText('You’re offline. Changes won’t save until you’re back.')).toBeVisible()
    await context.setOffline(false)
    await expect(page.getByText('You’re offline. Changes won’t save until you’re back.')).toHaveCount(0)
  })
})
