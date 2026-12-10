import { expect, test } from './test'

// <Markdown appLinks> in a real browser: a link into the app opens in
// this tab through the router (no new page), from block text and from an
// inline line in a clickable card, which it never opens; a link out of
// the app still opens a new tab. Which addresses count is
// tests/app-link.test.tsx's.
const APP_LINKS = 'http://localhost:6180/story.html?id=app-markdown--app-links'

test('a path in the text opens in this tab, through the router', async ({ page, context }) => {
  await page.goto(APP_LINKS)
  const pages = context.pages().length
  const link = page.getByTestId('app-links-block').getByRole('link', { name: 'task 3', exact: true })
  await expect(link).not.toHaveAttribute('target', /./)
  await link.click()
  await expect(page.getByTestId('task-screen')).toHaveText('Task at /tasks/3')
  expect(context.pages()).toHaveLength(pages)
  expect(page.url()).toBe(APP_LINKS)
})

test('a path in an inline line opens in this tab, never the card', async ({ page }) => {
  await page.goto(APP_LINKS)
  await page.getByTestId('app-links-card').getByRole('link', { name: 'task 7' }).click()
  await expect(page.getByTestId('task-screen')).toHaveText('Task at /tasks/7')
  await expect(page.getByTestId('app-links-opened')).toHaveText('Opened: nothing yet')
})

test('Enter on an inline app link never reaches the card', async ({ page }) => {
  await page.goto(APP_LINKS)
  await page.getByTestId('app-links-card').getByRole('link', { name: 'task 7' }).focus()
  await page.keyboard.press('Enter')
  await expect(page.getByTestId('task-screen')).toHaveText('Task at /tasks/7')
  await expect(page.getByTestId('app-links-opened')).toHaveText('Opened: nothing yet')
})

test('a link out of the app keeps its new tab', async ({ page }) => {
  await page.goto(APP_LINKS)
  const link = page.getByTestId('app-links-block').getByRole('link', { name: /the guide/ })
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toContainText('(opens in a new tab)')
})

test('a click on the card itself still opens it (control)', async ({ page }) => {
  await page.goto(APP_LINKS)
  await page.getByTestId('app-links-card').click({ position: { x: 4, y: 4 } })
  await expect(page.getByTestId('app-links-opened')).toHaveText('Opened: the card')
})
