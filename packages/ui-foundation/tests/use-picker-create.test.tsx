// usePickerCreate's open form, as plain state (pickerCreateSlot): one form
// at a time, a stale done ignored, a cancel resolving null; and the hook
// rendering the app's form only while one is open. The picker driving it
// through a real dialog is e2e/multi-pick.spec.ts's "MultiPick Create".
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { pickerCreateSlot, usePickerCreate } from '../src/hooks/use-picker-create'

type Option = { id: number; label: string }
const TAG: Option = { id: 7, label: 'Remote' }

function slot() {
  const seen: ({ name: string; done: (option: Option | null) => void } | null)[] = []
  const created = pickerCreateSlot<Option>((open) => seen.push(open))
  return { ...created, seen, last: () => seen[seen.length - 1] }
}

describe('pickerCreateSlot', () => {
  it('opens the form with the name and resolves with what the form saved', async () => {
    const s = slot()
    const answer = s.open('Remote')
    expect(s.last()?.name).toBe('Remote')
    s.last()!.done(TAG)
    await expect(answer).resolves.toEqual(TAG)
    expect(s.last()).toBeNull()
  })

  it('resolves null on Cancel', async () => {
    const s = slot()
    const answer = s.open('Remote')
    s.last()!.done(null)
    await expect(answer).resolves.toBeNull()
  })

  it('one form at a time: a second Create cancels the first, whose late done does nothing', async () => {
    const s = slot()
    const first = s.open('One')
    const firstDone = s.last()!.done
    const second = s.open('Two')
    await expect(first).resolves.toBeNull()
    expect(s.last()?.name).toBe('Two')
    firstDone(TAG)
    expect(s.last()?.name).toBe('Two')
    s.last()!.done({ id: 8, label: 'Two' })
    await expect(second).resolves.toEqual({ id: 8, label: 'Two' })
  })

  it('cancel (the screen left) resolves the open form null, and is harmless with none open', async () => {
    const s = slot()
    s.cancel()
    expect(s.seen).toEqual([])
    const answer = s.open('Remote')
    s.cancel()
    await expect(answer).resolves.toBeNull()
    expect(s.last()).toBeNull()
  })
})

describe('usePickerCreate', () => {
  it('renders no form until a Create opens one', () => {
    function Host() {
      const create = usePickerCreate<Option>((name) => <p data-form="">{name}</p>)
      return <div>{create.dialog}</div>
    }
    expect(renderToStaticMarkup(<Host />)).toBe('<div></div>')
  })
})
