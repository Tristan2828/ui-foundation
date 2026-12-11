import AxeBuilder from './axe'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './test'

// A record's photo on its view (PhotoTile and photoInPlace), in a real
// browser, with a fake upload and save: the empty tile adds one, the tile
// opens it large with Replace beside it, a refused save says why, an app's
// own viewer opens through `onOpen`, the section's pencil replaces it, and
// every look passes axe in both themes. The fixtures:
// src/components/app/photo-tile.fixtures.tsx.
const HARNESS_URL = 'http://localhost:6180'

function story(id: string, theme: 'light' | 'dark' = 'light') {
  return `${HARNESS_URL}/story.html?id=${id}&theme=${theme}`
}

// As e2e/fixtures-visual.spec.ts: a story preview isn't a page.
function axe(page: Page) {
  return new AxeBuilder({ page }).disableRules(['landmark-one-main', 'page-has-heading-one', 'region']).analyze()
}

// A PNG's bytes (a 1×1 pixel).
function png(name: string) {
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  )
  return { name, mimeType: 'image/png', buffer }
}

function record(page: Page, slug: string): Locator {
  return page.locator(`[data-record="${slug}"]`)
}

// Picks a file through a button that opens the file picker, as a person would.
async function pick(page: Page, button: Locator, name: string) {
  const chooser = page.waitForEvent('filechooser')
  await button.click()
  await (await chooser).setFiles(png(name))
}

test.describe('PhotoTile', () => {
  test('an empty tile adds a photo: the dialog uploads it and the record saves its id', async ({ page }) => {
    await page.goto(story('app-phototile--default'))
    const fern = record(page, 'fern')
    await expect(fern.getByTestId('fern-saved')).toHaveText('none')
    const add = fern.getByRole('button', { name: 'No Photo: Add One' })
    await add.click()

    const dialog = page.getByRole('dialog', { name: 'Photo of Fern' })
    await expect(dialog).toBeVisible()
    expect((await axe(page)).violations).toEqual([])
    await pick(page, dialog.getByRole('button', { name: 'Add Photo', exact: true }), 'fern.png')
    await expect(dialog.getByRole('button', { name: 'Uploading photo…' })).toBeDisabled()
    // Stored, then saved: the record has it, and the dialog shows it.
    await expect(fern.getByTestId('fern-saved')).toHaveText(/^file-\d+$/)
    await expect(dialog.getByRole('img', { name: 'Current photo' })).toHaveAttribute('src', /^blob:/)
    await expect(dialog.getByRole('button', { name: 'Replace Photo' })).toBeEnabled()
    await dialog.getByRole('button', { name: 'Close' }).last().click()
    await expect(dialog).toBeHidden()

    // The header's tile now opens the photo.
    const openPhoto = fern.getByRole('button', { name: 'Open Photo' }).first()
    await expect(openPhoto.getByRole('img', { name: 'Photo of Fern' })).toHaveAttribute('src', /^blob:/)
    await expect(fern.getByRole('button', { name: 'No Photo: Add One' })).toHaveCount(0)
  })

  test('the tile opens the photo large, and Replace there opens the dialog, where Remove saves none', async ({ page }) => {
    await page.goto(story('app-phototile--with-photo'))
    const monstera = record(page, 'monstera')
    await expect(monstera.getByTestId('monstera-saved')).toHaveText('saved')
    // The header's thumbnail and the section's whole photo.
    const tiles = monstera.getByRole('button', { name: 'Open Photo' })
    await expect(tiles).toHaveCount(2)
    await tiles.first().click()

    const viewer = page.getByRole('dialog', { name: 'Photo of Monstera' })
    await expect(viewer.getByRole('img', { name: 'Photo of Monstera' })).toHaveAttribute('src', '/sample-photo.svg')
    await expect(viewer.getByText('Monstera', { exact: true })).toBeVisible()
    await viewer.getByRole('button', { name: 'Replace Photo' }).click()

    const dialog = page.getByRole('dialog', { name: 'Photo of Monstera' })
    await expect(dialog.getByRole('group', { name: 'Photo' })).toBeVisible()
    await expect(dialog.getByRole('img', { name: 'Current photo' })).toHaveAttribute('src', '/sample-photo.svg')
    await dialog.getByRole('button', { name: 'Remove photo' }).click()
    await expect(monstera.getByTestId('monstera-saved')).toHaveText('none')
    await expect(dialog.getByRole('button', { name: 'Add Photo', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    // No photo: the header adds one, the section says so.
    await expect(monstera.getByRole('button', { name: 'No Photo: Add One' })).toBeVisible()
    await expect(monstera.getByText('No photo', { exact: true })).toBeVisible()
  })

  test("the section's pencil replaces the photo in place (photoInPlace)", async ({ page }) => {
    await page.goto(story('app-phototile--with-photo'))
    const monstera = record(page, 'monstera')
    await monstera.getByRole('button', { name: 'Edit Photo' }).click()
    const field = monstera.getByRole('group', { name: 'Photo' })
    await expect(field.getByRole('img', { name: 'Current photo' })).toHaveAttribute('src', '/sample-photo.svg')
    await pick(page, field.getByRole('button', { name: 'Replace Photo' }), 'monstera.png')
    await expect(monstera.getByTestId('monstera-saved')).toHaveText(/^file-\d+$/)
  })

  test('a refused save says why in the dialog, and the record keeps what it had', async ({ page }) => {
    await page.goto(story('app-phototile--save-fails'))
    const cactus = record(page, 'cactus')
    await cactus.getByRole('button', { name: 'No Photo: Add One' }).click()
    const dialog = page.getByRole('dialog', { name: 'Photo of Cactus' })
    await pick(page, dialog.getByRole('button', { name: 'Add Photo', exact: true }), 'cactus.png')
    await expect(dialog.getByRole('alert')).toHaveText('The photo could not be saved. Try again.')
    await expect(dialog.getByRole('button', { name: 'Add Photo', exact: true })).toBeEnabled()
    await expect(cactus.getByTestId('cactus-saved')).toHaveText('none')
  })

  test("an app's own viewer opens through onOpen, and its action opens the tile's dialog", async ({ page }) => {
    await page.goto(story('app-phototile--app-viewer'))
    const pothos = record(page, 'pothos')
    await pothos.getByRole('button', { name: 'Open Photo' }).click()
    const viewer = page.getByRole('dialog', { name: 'Pothos' })
    await expect(viewer.getByText('1 of 2', { exact: true })).toBeVisible()
    await viewer.getByRole('button', { name: 'Change Photo' }).click()
    const dialog = page.getByRole('dialog', { name: 'Photo of Pothos' })
    await expect(dialog.getByRole('button', { name: 'Replace Photo' })).toBeVisible()
    await dialog.getByRole('button', { name: 'Remove photo' }).click()
    await expect(pothos.getByTestId('pothos-saved')).toHaveText('none')
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`every look passes axe (${theme})`, async ({ page }) => {
      await page.goto(story('app-phototile--all-looks', theme))
      await expect(page.getByRole('button', { name: 'Open Photo' })).toHaveCount(4)
      // The missing address shows the image glyph, named as the photo.
      await expect(page.getByRole('img', { name: 'Photo: Address missing' })).toBeVisible()
      await expect(page.getByRole('img', { name: 'No photo' })).toBeVisible()
      expect((await axe(page)).violations).toEqual([])
    })
  }
})
