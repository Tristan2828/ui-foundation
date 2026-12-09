import type { Locator } from '@playwright/test'

// A ListEditor row's button by its laptop name ("Move item 2 up", "Remove
// pairing 1"): beside the item from md up, in the row's ⋯ menu on a phone
// ("Actions for item 2" › Move Up), where the buttons are hidden.
export async function clickRowAction(scope: Locator, name: string) {
  const button = scope.getByRole('button', { name, exact: true })
  if (await button.isVisible()) return button.click()
  const move = name.match(/^Move (.+) (up|down)$/)
  const other = name.match(/^(Remove|Duplicate) (.+)$/)
  const [row, item] = move
    ? [move[1], move[2] === 'up' ? 'Move Up' : 'Move Down']
    : other
      ? [other[2], other[1]]
      : [null, null]
  if (!row || !item) throw new Error(`Not a row action: ${name}`)
  await scope.getByRole('button', { name: `Actions for ${row}`, exact: true }).click()
  await scope.page().getByRole('menuitem', { name: item, exact: true }).click()
}
