import type { Page } from '@playwright/test'
import {
  POPUP_FOCUS_GUARDS,
  defineA11ySuite,
  expect,
  expectNoAxeViolations,
  forceMswOverride,
  test,
  waitForMswReady,
} from '@tristan2828/ui-foundation/testing'
import { NAV_ITEMS } from '../src/nav'
import { clickRowAction } from './list-row'

// Every page in the sidebar is checked, in the app's palette and in the
// plain light and dark themes, one test per page from the app's own nav
// (and one test that the sidebar links exactly those). Form screens aren't in the sidebar: add each entity's
// create route here, plus an edit route when the form shows something only
// existing data has (the Wireless Mouse's tag chips, with their remove
// buttons). Nor are views: add each entity's view of a full record and of
// its sparse one, so filled values and "not set" labels are both checked.
// The describe is this file's own so `playwright test <this file>`
// selects the suite (see mock-mode-banner.spec.ts).
test.describe('a11y', () => {
  defineA11ySuite({
    nav: NAV_ITEMS,
    formRoutes: ['/widgets/new'],
    viewRoutes: ['/widgets/1', '/widgets/4'],
    loggedOutRoutes: ['/login', '/register'],
    // The app's palette (src/main.tsx), checked in the dark theme it forces.
    palettes: ['graphite-silver'],
    // The plain light and dark themes too, the palette kept off the page:
    // the foundation's check, run here because the template is the app
    // it's built against. An app made from it may drop this line.
    plainThemes: true,
  })
})

// The rich-text editor arrives in a chunk of its own, after the form. The
// form is checked while that chunk is held back (its placeholder showing)
// and again once the editor is in. Between the two, the editor is made a
// few moments after its field shows, too briefly for a scan to land in, so
// every change to the page is watched for an aria-controls naming an
// element that isn't there.
declare global {
  interface Window {
    __missingControls: string[]
  }
}

test.describe('a11y: the rich-text editor while it loads', () => {
  // Dark only: the app's palette (src/main.tsx) forces it.
  for (const colorScheme of ['dark'] as const) {
    test(colorScheme, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await page.addInitScript(() => {
        window.__missingControls = []
        new MutationObserver(() => {
          for (const element of document.querySelectorAll('[aria-controls]')) {
            for (const id of element.getAttribute('aria-controls')!.split(/\s+/)) {
              if (id && !document.getElementById(id)) window.__missingControls.push(id)
            }
          }
        }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-controls', 'id'] })
      })
      let release = () => {}
      const held = new Promise<void>((resolve) => {
        release = resolve
      })
      await page.route('**/milkdown-editor-*.js', async (route) => {
        await held
        await route.continue()
      })
      await page.goto('/widgets/new')
      await expect(page.locator('form')).toBeVisible()
      await expect(page.locator('[data-slot="rich-text-editor"]')).toHaveAttribute('data-state', 'loading')
      await test.step('editor loading', () => expectNoAxeViolations(page))

      release()
      await expect(page.locator('#widget-description')).toBeVisible()
      await test.step('editor loaded', () => expectNoAxeViolations(page))
      expect(await page.evaluate(() => window.__missingControls)).toEqual([])
    })
  }
})

// Editing in place (cell pattern 18) changes the view while you work, so
// each state it can be in is checked on its own, in both themes: a field
// open, saving, refused, the rich-text editor, a choice's list, a
// picker's list, and the leave-page prompt.
const OPEN_LIST = { disableRules: ['region'], exclude: [POPUP_FOCUS_GUARDS] }

test.describe('a11y: editing in place on the view', () => {
  const nameField = (page: Page) => page.getByRole('textbox', { name: 'Name' })

  async function openName(page: Page) {
    await page.goto('/widgets/1')
    await page.getByRole('heading', { level: 1 }).getByText('Wireless Mouse').click()
    await expect(nameField(page)).toBeFocused()
  }

  // Dark only: the app's palette (src/main.tsx) forces it.
  for (const colorScheme of ['dark'] as const) {
    test.describe(colorScheme, () => {
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({ colorScheme })
      })

      test('a field open, saving, and refused', async ({ page }) => {
        await openName(page)
        await nameField(page).fill('Wireless Mouse Pro')
        await test.step('open', () => expectNoAxeViolations(page))

        await waitForMswReady(page)
        await page.evaluate(() => {
          const { worker, http, HttpResponse } = window.__msw
          worker.use(
            http.patch('*/api/widgets/:id', async () => {
              await new Promise((resolve) => setTimeout(resolve, 1500))
              return HttpResponse.json(
                { detail: [{ loc: ['body', 'name'], msg: 'A widget with this name already exists', type: 'value_error' }] },
                { status: 422 },
              )
            }),
          )
        })
        await page.keyboard.press('Enter')
        await expect(page.getByText('Saving…')).toBeVisible()
        await test.step('saving', () => expectNoAxeViolations(page))

        await expect(page.getByRole('alert')).toHaveText('A widget with this name already exists')
        await test.step('refused', () => expectNoAxeViolations(page))
      })

      test('long text in the rich-text editor, with the caret in it', async ({ page }) => {
        await page.goto('/widgets/1')
        // The notes are the editor at rest (inline); it builds itself a
        // moment after the page.
        await expect(page.getByRole('textbox', { name: 'Description' })).toBeVisible()
        await page.getByRole('region', { name: 'Description' }).getByText('Runs on one AA battery').click()
        await expect(page.getByRole('textbox', { name: 'Description' })).toBeFocused()
        await expectNoAxeViolations(page)
      })

      test("a choice's buttons and a picker's list", async ({ page }) => {
        await page.goto('/widgets/1')
        await page.getByRole('button', { name: 'Edit Status' }).click()
        await expect(page.getByRole('group', { name: 'Status' }).getByRole('button', { name: 'Archived' })).toBeVisible()
        await test.step('status buttons', () => expectNoAxeViolations(page))
        await page.keyboard.press('Escape')

        await page.getByRole('button', { name: 'Edit Extra Categories' }).click()
        await page.getByRole('combobox', { name: 'Extra Categories' }).fill('F')
        await expect(page.getByRole('option', { name: 'Furniture' })).toBeVisible()
        // A combobox you type in hides the rest of the page from screen
        // readers while its list is open (Floating UI's `markOthers`, the
        // ARIA combobox pattern: you work in the input and its list).
        // axe reads that as hidden focusable content and a missing <h1>;
        // the same happens with every picker, on the form too.
        await test.step('picker list', () =>
          expectNoAxeViolations(page, {
            ...OPEN_LIST,
            disableRules: [...OPEN_LIST.disableRules, 'aria-hidden-focus', 'page-has-heading-one'],
          }),
        )
      })

      test('the checklist: an item open, one being added, and a refused change', async ({ page }) => {
        await page.goto('/widgets/1')
        const checklist = page.getByRole('region', { name: 'Checklist' })
        await checklist.getByText('Pair the receiver', { exact: true }).click()
        await expect(page.getByRole('textbox', { name: 'Item 2 text' })).toBeFocused()
        await test.step('item open', () => expectNoAxeViolations(page))
        await page.keyboard.press('Escape')

        await checklist.getByRole('button', { name: 'Add Item' }).click()
        await expect(page.getByRole('textbox', { name: 'Item 3 text' })).toBeFocused()
        await test.step('item being added', () => expectNoAxeViolations(page))
        await page.keyboard.press('Escape')

        await waitForMswReady(page)
        await page.evaluate(() => {
          const { worker, http, HttpResponse } = window.__msw
          worker.use(http.patch('*/api/widgets/:id', () => HttpResponse.json({ detail: 'Database is down' }, { status: 500 })))
        })
        await clickRowAction(checklist, 'Move item 2 up')
        await expect(checklist.getByRole('alert')).toBeVisible()
        await test.step('change refused', () => expectNoAxeViolations(page))
      })

      test('the pairings: an item with a reference open, and refused', async ({ page }) => {
        await page.goto('/widgets/1')
        const pairings = page.getByRole('region', { name: 'Pairings' })
        await pairings.getByText('Furniture', { exact: true }).click()
        await expect(page.getByRole('combobox', { name: 'Pairing 2 category' })).toBeFocused()
        await test.step('item open', () => expectNoAxeViolations(page))

        await waitForMswReady(page)
        await page.evaluate(() => {
          const { worker, http, HttpResponse } = window.__msw
          worker.use(
            http.patch('*/api/widgets/:id', () =>
              HttpResponse.json(
                { detail: [{ loc: ['body', 'pairings', 1, 'categoryId'], msg: 'Category not found', type: 'value_error' }] },
                { status: 422 },
              ),
            ),
          )
        })
        await page.getByRole('textbox', { name: 'Pairing 2 note' }).fill('Spare')
        await page.keyboard.press('Enter')
        await expect(pairings.getByRole('alert')).toHaveText('Category not found')
        await test.step('refused', () => expectNoAxeViolations(page))
      })

      test('the leave-page prompt', async ({ page }) => {
        await openName(page)
        await nameField(page).fill('Half typed')
        await page.getByRole('main').getByRole('link', { name: 'Widgets', exact: true }).click()
        await expect(page.getByRole('dialog', { name: 'Discard your changes?' })).toBeVisible()
        await expectNoAxeViolations(page)
      })
    })
  }
})

// Written text's headings sit on tinted bands (`#` and `##`) or are a
// small muted label (`###`): their contrast is checked in both themes,
// read and open in the rich-text editor. No fixture has headings, so the
// Standing Desk is given some.
test.describe('a11y: headings in written text', () => {
  const description =
    '# Setup\n\nUnpack the frame first.\n\n## Parts\n\n- Two legs\n- One top\n\n### Tools\n\nA hex key, in the box.\n\n#### Spares\n\nFour bolts.'

  // Dark only: the app's palette (src/main.tsx) forces it.
  for (const colorScheme of ['dark'] as const) {
    test(colorScheme, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await forceMswOverride(page, {
        method: 'get',
        path: '*/api/widgets/2',
        body: {
          id: 2,
          name: 'Standing Desk',
          categoryId: 2,
          status: 'draft',
          availableFrom: '2026-03-01T00:00:00Z',
          assigneeEmail: null,
          price: '349.00',
          description,
          tags: ['bulky', 'featured'],
          inStock: true,
          extraCategoryIds: [1, 3],
          checklist: [],
          pairings: [],
          checklistState: 'none',
        },
      })
      await page.goto('/widgets/2')
      const region = page.getByRole('region', { name: 'Description' })
      await expect(region.getByRole('heading', { name: 'Setup' })).toBeVisible()
      await test.step('read', () => expectNoAxeViolations(page))

      await region.getByText('Unpack the frame first.').click()
      const editor = page.getByRole('textbox', { name: 'Description' })
      await expect(editor).toBeFocused()
      await expect(editor.getByRole('heading', { name: 'Parts' })).toBeVisible()
      await test.step('open in the editor', () => expectNoAxeViolations(page))
    })
  }
})
