// The block keys (rich-text-format-items.ts BLOCK_KEYS, read by
// rich-text-shortcuts.ts): the key a format shows (its button's hint and
// `aria-keyshortcuts`) is one that makes it, and a task has two, 7 shown
// and 4 kept for a browser that passes it. The browser half is
// e2e/rich-text-editor.spec.ts "Notion shortcuts".
import { describe, expect, it } from 'vitest'
import { BLOCK_KEYS, FORMAT_GROUPS } from '../src/components/app/rich-text-format-items'
import { handleShortcut } from '../src/components/app/rich-text-shortcuts'
import { EditorState } from '@milkdown/kit/prose/state'
import { Schema } from '@milkdown/kit/prose/model'

describe('the block keys', () => {
  it('every shown block key makes its own format', () => {
    const shown = FORMAT_GROUPS.flat().filter((item) => item.keys?.startsWith('Block+'))
    expect(shown.length).toBeGreaterThan(0)
    for (const item of shown) expect(BLOCK_KEYS[item.keys!.slice('Block+'.length)], item.id).toBe(item.id)
  })

  it('a task is shown as 7, and 4 and 7 both make one', () => {
    expect(FORMAT_GROUPS.flat().find((item) => item.id === 'tasks')?.keys).toBe('Block+7')
    expect(BLOCK_KEYS['7']).toBe('tasks')
    expect(BLOCK_KEYS['4']).toBe('tasks')
  })

  it('Ctrl+Shift+7 is taken as a block key', () => {
    const schema = new Schema({ nodes: { doc: { content: 'paragraph+' }, paragraph: { content: 'text*' }, text: {} } })
    const state = EditorState.create({ schema })
    const press = (code: string) =>
      handleShortcut(state, () => {}, { code, key: '&', ctrlKey: true, shiftKey: true, altKey: false, metaKey: false, isComposing: false, preventDefault: () => {} } as unknown as KeyboardEvent)
    expect(press('Digit7')).toBe(true)
    expect(press('Digit4')).toBe(true)
    // Negative control: a digit with no block.
    expect(press('Digit9')).toBe(false)
  })
})
