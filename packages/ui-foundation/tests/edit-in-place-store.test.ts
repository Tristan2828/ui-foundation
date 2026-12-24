// The rules of editing in place (src/components/app/edit-in-place-store.ts):
// nothing typed is ever lost. A field's save is a promise the test settles
// by hand, like a server that answers when told.
import { MutationObserver, QueryClient } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import type { AppError } from '../src/api/contracts'
import { CONFLICT_MESSAGE, EditInPlaceStore, type EditFieldConfig } from '../src/components/app/edit-in-place-store'
import { recordUpdateMutationOptions } from '../src/hooks/use-record-update'
import { applyTextChange, type TextChange } from '../src/lib/text-change'

function deferredSave() {
  const calls: { value: unknown; resolve: () => void; reject: (error: unknown) => void }[] = []
  const save = vi.fn(
    (value: unknown) =>
      new Promise<unknown>((resolve, reject) => {
        calls.push({ value, resolve: () => resolve(undefined), reject })
      }),
  )
  return { save, calls }
}

function field(store: EditInPlaceStore, key: string, config: Partial<EditFieldConfig> & Pick<EditFieldConfig, 'value'>) {
  const save = deferredSave()
  store.register(key, () => ({ save: save.save, ...config }))
  return save
}

const NAME_SCHEMA = z.string().trim().min(1, 'Name is required')
const UNPROCESSABLE: AppError = {
  kind: 'validation',
  message: 'Validation failed',
  fieldErrors: { name: ['A widget with this name already exists'] },
}

describe('editing in place', () => {
  it('an unchanged value closes with no request', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse', schema: NAME_SCHEMA })
    await store.start('name')
    store.change('name', 'Mouse!')
    store.change('name', 'Mouse')
    expect(await store.commit('name')).toBe(true)
    expect(name.save).not.toHaveBeenCalled()
    expect(store.state('name').status).toBe('closed')
  })

  it('saves the schema output, stays open read-only while saving, closes when the server agrees', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse', schema: NAME_SCHEMA })
    await store.start('name')
    store.change('name', '  Mouse Pro  ')
    const result = store.commit('name')
    expect(store.state('name')).toMatchObject({ status: 'saving', draft: '  Mouse Pro  ' })
    // Read-only while saving: typing doesn't reach the draft.
    store.change('name', 'something else')
    expect(store.state('name')).toMatchObject({ draft: '  Mouse Pro  ' })
    expect(name.calls[0].value).toBe('Mouse Pro')
    expect(store.dirty).toBe(true)

    name.calls[0].resolve()
    expect(await result).toBe(true)
    expect(store.state('name').status).toBe('closed')
    expect(store.dirty).toBe(false)
  })

  it('a failed save keeps the field open with exactly the draft and the reason, and retries', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse', schema: NAME_SCHEMA })
    await store.start('name')
    store.change('name', 'Keyboard')
    const first = store.commit('name')
    name.calls[0].reject(UNPROCESSABLE)
    expect(await first).toBe(false)
    expect(store.state('name')).toEqual({
      status: 'open',
      draft: 'Keyboard',
      initial: 'Mouse',
      error: 'A widget with this name already exists',
      problem: null,
    })
    expect(store.dirty).toBe(true)

    // Leaving again retries the same draft.
    const second = store.commit('name')
    expect(name.calls[1].value).toBe('Keyboard')
    name.calls[1].resolve()
    expect(await second).toBe(true)
  })

  it('a server error or no answer at all keeps the draft the same way', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    store.change('name', 'Keyboard')
    const result = store.commit('name')
    name.calls[0].reject({ kind: 'network', message: 'Network error — check your connection and try again.' })
    expect(await result).toBe(false)
    expect(store.state('name')).toMatchObject({
      status: 'open',
      draft: 'Keyboard',
      error: 'Network error — check your connection and try again.',
    })
  })

  it("a value the schema rejects never leaves the browser, and shows the schema's message", async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse', schema: NAME_SCHEMA })
    await store.start('name')
    store.change('name', '   ')
    expect(await store.commit('name')).toBe(false)
    expect(name.save).not.toHaveBeenCalled()
    expect(store.state('name')).toMatchObject({ status: 'open', draft: '   ', error: 'Name is required' })
  })

  it('Esc puts the saved value back, and does nothing while saving', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    store.change('name', 'Keyboard')
    store.cancel('name')
    expect(store.state('name').status).toBe('closed')
    expect(name.save).not.toHaveBeenCalled()

    // Reopened, it starts from the saved value, not the dropped draft.
    await store.start('name')
    expect(store.state('name')).toMatchObject({ draft: 'Mouse' })
    store.change('name', 'Keyboard')
    const saving = store.commit('name')
    store.cancel('name')
    expect(store.state('name').status).toBe('saving')
    name.calls[0].resolve()
    await saving
  })

  it('opening a second field saves the first; if that save fails, the first stays open and the second does not open', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    const price = field(store, 'price', { value: '24.99' })
    await store.start('name')
    store.change('name', 'Keyboard')

    const opening = store.start('price')
    expect(store.state('name').status).toBe('saving')
    name.calls[0].reject(UNPROCESSABLE)
    expect(await opening).toBe(false)
    expect(store.open).toBe('name')
    expect(store.state('name')).toMatchObject({ status: 'open', draft: 'Keyboard' })
    expect(store.state('price').status).toBe('closed')
    expect(price.save).not.toHaveBeenCalled()
  })

  it('opening a second field once the first saves opens it', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    field(store, 'price', { value: '24.99' })
    await store.start('name')
    store.change('name', 'Keyboard')
    const opening = store.start('price')
    name.calls[0].resolve()
    expect(await opening).toBe(true)
    expect(store.open).toBe('price')
    expect(store.state('name').status).toBe('closed')
  })

  it('opening a second field closes an unchanged first with no request', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    field(store, 'price', { value: '24.99' })
    await store.start('name')
    expect(await store.start('price')).toBe(true)
    expect(name.save).not.toHaveBeenCalled()
    expect(store.state('name').status).toBe('closed')
  })

  it('a choice saves the value it was picked with', async () => {
    const store = new EditInPlaceStore()
    const status = field(store, 'status', { value: 'draft' })
    await store.start('status')
    const result = store.commit('status', 'active')
    expect(status.calls[0].value).toBe('active')
    status.calls[0].resolve()
    expect(await result).toBe(true)
  })

  it("a problem the control reports blocks the save and shows its message, and the draft stays", async () => {
    const store = new EditInPlaceStore()
    const notes = field(store, 'notes', { value: '# Notes' })
    await store.start('notes')
    store.change('notes', '# Notes\n\nMore')
    store.report('notes', "This text can't be saved without changing parts you didn't edit.")
    expect(await store.commit('notes')).toBe(false)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.state('notes')).toMatchObject({ draft: '# Notes\n\nMore', error: expect.stringContaining("can't be saved") })
  })

  it('leaving the page would lose an open, changed draft (dirty), not an unchanged one', async () => {
    const store = new EditInPlaceStore()
    field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    expect(store.dirty).toBe(false)
    store.change('name', 'Keyboard')
    expect(store.dirty).toBe(true)
    store.discard()
    expect(store.dirty).toBe(false)
    expect(store.state('name').status).toBe('closed')
  })
})

// Autosave (long text, Notion-style): saved a pause after typing stops,
// editable all the while, one save at a time, the latest draft always.
describe('editing in place with autosave', () => {
  const PAUSE = 1000

  async function autosaving(config: Partial<EditFieldConfig> = {}) {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = field(store, 'notes', { value: 'One', autosave: true, ...config })
    await store.start('notes')
    return { store, notes }
  }

  // Lets settled saves' callbacks run.
  const settle = () => vi.advanceTimersByTimeAsync(0)

  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves once, the last draft, a pause after typing stops, and stays open', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One t')
    await vi.advanceTimersByTimeAsync(PAUSE - 1)
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE - 1)
    expect(notes.save).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    expect(notes.save).toHaveBeenCalledTimes(1)
    expect(notes.calls[0].value).toBe('One two')
    expect(store.state('notes')).toMatchObject({ status: 'open', autosave: 'saving' })

    notes.calls[0].resolve()
    await settle()
    expect(store.state('notes')).toMatchObject({ status: 'open', draft: 'One two', initial: 'One two', autosave: 'saved' })
    expect(store.open).toBe('notes')
    expect(store.dirty).toBe(false)
  })

  it('stays editable while a save is in flight; the next save waits behind it and sends the latest draft', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    // Not read-only: typing reaches the draft mid-save.
    store.change('notes', 'One two three')
    expect(store.state('notes')).toMatchObject({ status: 'open', draft: 'One two three', autosave: 'saving' })
    store.change('notes', 'One two three four')
    await vi.advanceTimersByTimeAsync(PAUSE)
    // Queued, not sent alongside.
    expect(notes.save).toHaveBeenCalledTimes(1)
    store.change('notes', 'One two three four five')
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.save).toHaveBeenCalledTimes(1)

    notes.calls[0].resolve()
    await settle()
    // One more save, of the draft as it is now.
    expect(notes.save).toHaveBeenCalledTimes(2)
    expect(notes.calls[1].value).toBe('One two three four five')
    expect(store.state('notes')).toMatchObject({ initial: 'One two', autosave: 'saving' })
    expect(store.dirty).toBe(true)
    notes.calls[1].resolve()
    await settle()
    expect(store.state('notes')).toMatchObject({ initial: 'One two three four five', autosave: 'saved' })
    expect(store.dirty).toBe(false)
  })

  it('latest wins: changes made while saving go out as one save, never an older draft after a newer one', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'A')
    await vi.advanceTimersByTimeAsync(PAUSE)
    for (const draft of ['AB', 'ABC', 'ABCD']) {
      store.change('notes', draft)
      await vi.advanceTimersByTimeAsync(PAUSE)
    }
    notes.calls[0].resolve()
    await settle()
    expect(notes.calls.map((call) => call.value)).toEqual(['A', 'ABCD'])
  })

  it('a failed save keeps exactly what was typed and the reason; typing again retries after the pause', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    notes.calls[0].reject({ kind: 'network', message: 'Network error — check your connection and try again.' })
    await settle()
    expect(store.state('notes')).toEqual({
      status: 'open',
      draft: 'One two',
      initial: 'One',
      error: 'Network error — check your connection and try again.',
      problem: null,
      autosave: undefined,
    })
    expect(store.dirty).toBe(true)

    store.change('notes', 'One two!')
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.calls[1].value).toBe('One two!')
    notes.calls[1].resolve()
    await settle()
    expect(store.state('notes')).toMatchObject({ error: null, autosave: 'saved' })
  })

  it('a save queued behind one that fails sends only something new, never the refused draft again', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    // Leaving mid-save queues a save behind it, with nothing new typed.
    const leaving = store.commit('notes')
    notes.calls[0].reject(UNPROCESSABLE)
    expect(await leaving).toBe(false)
    expect(notes.save).toHaveBeenCalledTimes(1)
    expect(store.state('notes')).toMatchObject({ status: 'open', draft: 'One two', error: 'A widget with this name already exists' })
  })

  it('leaving saves what is left at once, then closes; nothing reverts', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    const leaving = store.commit('notes')
    expect(notes.calls[0].value).toBe('One two')
    notes.calls[0].resolve()
    expect(await leaving).toBe(true)
    expect(store.state('notes').status).toBe('closed')
    // The pause that was running sends nothing more.
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.save).toHaveBeenCalledTimes(1)
  })

  it('opening another field saves the autosaving one first, waiting out a save in flight', async () => {
    const { store, notes } = await autosaving()
    field(store, 'name', { value: 'Mouse' })
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    store.change('notes', 'One two three')
    const opening = store.start('name')
    notes.calls[0].resolve()
    await settle()
    expect(notes.calls[1].value).toBe('One two three')
    notes.calls[1].resolve()
    expect(await opening).toBe(true)
    expect(store.open).toBe('name')
    expect(store.state('notes').status).toBe('closed')
  })

  it('a problem the control reports: nothing is saved, and its message shows after the pause', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    store.report('notes', "This text can't be saved without changing parts you didn't edit.")
    // Unsaved at once, not only after the pause, and leaving asks rather than saving.
    expect(store.dirty).toBe(true)
    expect(store.savesOnLeave).toBe(false)
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.state('notes')).toMatchObject({ draft: 'One two', error: expect.stringContaining("can't be saved") })
    expect(await store.commit('notes')).toBe(false)
    expect(notes.save).not.toHaveBeenCalled()

    // Once it can save again, the latest draft does, after the pause.
    store.report('notes', null)
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.calls[0].value).toBe('One two')
  })

  it('a value the schema rejects is never sent, and says why after the pause', async () => {
    const { store, notes } = await autosaving({ schema: z.string().refine((value) => value.trim() !== '', 'Notes are required') })
    store.change('notes', '  ')
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.state('notes')).toMatchObject({ error: 'Notes are required' })
  })

  it('dirty while a save waits for the pause or is in flight, clean once saved', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    expect(store.dirty).toBe(true)
    expect(store.savesOnLeave).toBe(true)
    await vi.advanceTimersByTimeAsync(PAUSE)
    // The draft is the one being sent, but it isn't saved until the server agrees.
    expect(store.dirty).toBe(true)
    notes.calls[0].resolve()
    await settle()
    expect(store.dirty).toBe(false)
  })

  it('leaving the page saves every autosaving field now; a field that does not autosave still asks', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    const saving = store.saveAll()
    expect(notes.calls[0].value).toBe('One two')
    notes.calls[0].resolve()
    expect(await saving).toBe(true)
    expect(store.dirty).toBe(false)

    field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    store.change('name', 'Keyboard')
    expect(store.savesOnLeave).toBe(false)
  })

  it('discarding sends nothing that was waiting for the pause', async () => {
    const { store, notes } = await autosaving()
    store.change('notes', 'One two')
    store.discard()
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.dirty).toBe(false)
  })

  it('a problem reported with nothing typed still counts as unsaved at once (negative control: none, clean)', async () => {
    const { store } = await autosaving()
    expect(store.dirty).toBe(false)
    store.report('notes', "This text can't be saved without changing parts you didn't edit.")
    expect(store.dirty).toBe(true)
    store.report('notes', null)
    expect(store.dirty).toBe(false)
  })

  it('a field leaving mid-save still sends what was typed after that save started (F3)', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'Start.', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'Start. A')
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(save.calls).toHaveLength(1)
    store.change('notes', 'Start. A B-typed-during-save')
    unregister()
    // Leaving the view doesn't end the job: it's still unsaved until sent.
    expect(store.dirty).toBe(true)
    save.calls[0].resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(save.calls).toHaveLength(2)
    expect(save.calls[1].value).toBe('Start. A B-typed-during-save')
    save.calls[1].resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(store.dirty).toBe(false)
  })

  it('a field leaving mid-save with nothing typed since sends nothing more (negative control)', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'Start.', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'Start. A')
    await vi.advanceTimersByTimeAsync(PAUSE)
    unregister()
    save.calls[0].resolve()
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(save.calls).toHaveLength(1)
  })

  it('a field leaving the page with a save waiting for the pause sends it at once', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'One', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'One two')
    unregister()
    expect(save.calls[0].value).toBe('One two')
  })

  const REFUSED: AppError = { kind: 'server', message: 'The server refused it.' }

  it('a field that left the view and whose save then fails says so through onLost, with the draft and the reason', async () => {
    vi.useFakeTimers()
    const onLost = vi.fn()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE, onLost })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'One', label: 'Notes', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'One two')
    unregister()
    expect(store.dirty).toBe(true)
    save.calls[0].reject(REFUSED)
    await vi.advanceTimersByTimeAsync(0)
    expect(onLost).toHaveBeenCalledTimes(1)
    expect(onLost).toHaveBeenCalledWith({ label: 'Notes', value: 'One two', reason: 'The server refused it.' })
    expect(store.dirty).toBe(false)
  })

  it('a field that left the view after its save failed tries once more, and says so if that fails too', async () => {
    vi.useFakeTimers()
    const onLost = vi.fn()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE, onLost })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'One', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    save.calls[0].reject(REFUSED)
    await vi.advanceTimersByTimeAsync(0)
    expect(store.state('notes')).toMatchObject({ error: 'The server refused it.' })
    unregister()
    expect(save.calls).toHaveLength(2)
    save.calls[1].reject(REFUSED)
    await vi.advanceTimersByTimeAsync(0)
    expect(onLost).toHaveBeenCalledWith({ label: 'your changes', value: 'One two', reason: 'The server refused it.' })
  })

  it('a field that left mid-save, whose save in flight then fails, says so through onLost', async () => {
    vi.useFakeTimers()
    const onLost = vi.fn()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE, onLost })
    const save = deferredSave()
    const unregister = store.register('notes', () => ({ value: 'One', label: 'Notes', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    unregister()
    save.calls[0].reject(REFUSED)
    await vi.advanceTimersByTimeAsync(0)
    expect(save.calls).toHaveLength(1)
    expect(onLost).toHaveBeenCalledWith({ label: 'Notes', value: 'One two', reason: 'The server refused it.' })
  })

  it('a field that left the view and saved, or held nothing unsaved, loses nothing (negative control)', async () => {
    vi.useFakeTimers()
    const onLost = vi.fn()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE, onLost })
    const save = deferredSave()
    const first = store.register('notes', () => ({ value: 'One', autosave: true, save: save.save }))
    await store.start('notes')
    store.change('notes', 'One two')
    first()
    save.calls[0].resolve()
    const second = store.register('other', () => ({ value: 'Two', alwaysEditable: true, save: save.save }))
    second()
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(save.calls).toHaveLength(1)
    expect(onLost).not.toHaveBeenCalled()
    expect(store.dirty).toBe(false)
  })
})

describe('an always-editable field', () => {
  const PAUSE = 1000

  afterEach(() => {
    vi.useRealTimers()
  })

  function always(store: EditInPlaceStore, value = 'One') {
    const save = deferredSave()
    let current = value
    const unregister = store.register('notes', () => ({ value: current, alwaysEditable: true, save: save.save }))
    return { ...save, unregister, setValue: (next: string) => (current = next) }
  }

  it('is open from the start, without being the open field, and autosaves', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    expect(store.state('notes')).toMatchObject({ status: 'open', draft: 'One', initial: 'One' })
    expect(store.open).toBeNull()
    expect(store.editing).toBe(true)
    store.change('notes', 'One two')
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(notes.calls[0].value).toBe('One two')
    notes.calls[0].resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(store.state('notes')).toMatchObject({ status: 'open', autosave: 'saved' })
  })

  it('never closes: leaving it saves and it stays; Esc does nothing; other fields open beside it', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    field(store, 'name', { value: 'Mouse' })
    store.change('notes', 'One two')
    const leaving = store.commit('notes')
    notes.calls[0].resolve()
    expect(await leaving).toBe(true)
    expect(store.state('notes').status).toBe('open')
    store.cancel('notes')
    expect(store.state('notes').status).toBe('open')

    expect(await store.start('name')).toBe(true)
    expect(store.open).toBe('name')
    expect(store.state('notes').status).toBe('open')
  })

  it('counts toward leaving the page while unsaved', () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    always(store)
    expect(store.dirty).toBe(false)
    store.change('notes', 'One two')
    expect(store.dirty).toBe(true)
    expect(store.savesOnLeave).toBe(true)
    store.discard()
    expect(store.dirty).toBe(false)
  })

  it('shows a value saved elsewhere at once while nothing of its own is unsaved', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    store.change('notes', 'One two')
    const saved = store.commit('notes')
    notes.calls[0].resolve()
    await saved
    // Its own save, echoed back, isn't a change.
    notes.setValue('One two')
    expect(store.refresh('notes')).toBe(false)
    expect(store.state('notes')).not.toHaveProperty('revision')
    notes.setValue('Changed elsewhere')
    expect(store.refresh('notes')).toBe(true)
    expect(store.state('notes')).toMatchObject({ draft: 'Changed elsewhere', initial: 'Changed elsewhere', revision: 1 })
  })

  it('a value saved elsewhere under unsaved typing is a conflict: nothing saves until the person picks (F4)', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store, 'Para one.\n\nPara two.')
    store.change('notes', 'Para one. edit in A\n\nPara two.')
    notes.setValue('Para one.\n\nPara two.\n\nPara three ADDED IN TAB B.')
    expect(store.refresh('notes')).toBe(false)
    expect(store.state('notes')).toMatchObject({ conflict: true, error: CONFLICT_MESSAGE, draft: 'Para one. edit in A\n\nPara two.' })
    // The pause, leaving the field, leaving the page: none of them saves over it.
    await vi.advanceTimersByTimeAsync(PAUSE)
    expect(await store.commit('notes')).toBe(false)
    expect(await store.saveAll()).toBe(false)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.dirty).toBe(true)
    expect(store.savesOnLeave).toBe(false)

    // "Keep mine" saves what's typed over it.
    const kept = store.keepMine('notes')
    expect(notes.calls[0].value).toBe('Para one. edit in A\n\nPara two.')
    notes.calls[0].resolve()
    expect(await kept).toBe(true)
    expect(store.state('notes')).toMatchObject({ conflict: false, error: null })
  })

  it('a conflict answered "show the saved one" starts over from it and sends nothing', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    store.change('notes', 'One mine')
    notes.setValue('One theirs')
    store.refresh('notes')
    store.takeSaved('notes')
    expect(store.state('notes')).toMatchObject({ draft: 'One theirs', initial: 'One theirs', revision: 1 })
    expect(store.state('notes')).not.toHaveProperty('conflict')
    expect(store.dirty).toBe(false)
    expect(notes.save).not.toHaveBeenCalled()
  })

  it('the saved value changing to what this field already holds is no conflict (negative control)', () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    store.change('notes', 'One two')
    notes.setValue('One')
    expect(store.refresh('notes')).toBe(false)
    expect(store.state('notes')).toMatchObject({ draft: 'One two', error: null })
    expect(store.state('notes')).not.toMatchObject({ conflict: true })
  })

  it("the server trimming the text it was sent is its own echo: no start over, no conflict (F25)", async () => {
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    store.change('notes', 'One two  \n\n')
    const saved = store.commit('notes')
    notes.calls[0].resolve()
    await saved
    notes.setValue('One two')
    expect(store.refresh('notes')).toBe(false)
    expect(store.state('notes')).toMatchObject({ error: null })
    expect(store.state('notes')).not.toHaveProperty('revision')
    expect(store.dirty).toBe(false)
    // Negative control: a real change after that still starts it over.
    notes.setValue('One two three')
    expect(store.refresh('notes')).toBe(true)
  })

  it('a hidden page saves at once rather than after the pause (F13)', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: PAUSE })
    const notes = always(store)
    store.change('notes', 'One two')
    store.hurry(true)
    expect(notes.calls[0].value).toBe('One two')
    notes.calls[0].resolve()
    await vi.advanceTimersByTimeAsync(0)
    store.change('notes', 'One two three')
    await vi.advanceTimersByTimeAsync(0)
    expect(notes.calls[1].value).toBe('One two three')
    store.hurry(false)
    notes.calls[1].resolve()
    await vi.advanceTimersByTimeAsync(0)
    store.change('notes', 'One two three four')
    await vi.advanceTimersByTimeAsync(PAUSE - 1)
    expect(notes.calls).toHaveLength(2)
  })

  it('stops counting once it leaves the view', () => {
    const store = new EditInPlaceStore()
    const notes = always(store)
    notes.unregister()
    expect(store.editing).toBe(false)
  })
})

// A text this field sent can become the saved one again on purpose: an
// earlier version restored, an Undo, another device putting it back.
describe('a saved value going back to one this field sent', () => {
  function pane(value = 'Opened') {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const save = deferredSave()
    let current = value
    store.register('notes', () => ({ value: current, alwaysEditable: true, save: save.save }))
    /** Typed and sent; its answer is still to come. */
    const send = (text: string) => {
      store.change('notes', text)
      const saved = store.saveNow('notes')
      return { saved, call: save.calls[save.calls.length - 1] }
    }
    /** The record's saved value is `text` now, however it came. */
    const arrives = (text: string) => {
      current = text
      return store.refresh('notes')
    }
    /** Typed, saved, and seen coming back. */
    const typed = async (text: string) => {
      const { saved, call } = send(text)
      call.resolve()
      await saved
      expect(arrives(text)).toBe(false)
    }
    return { store, save, send, arrives, typed, state: () => store.state('notes') }
  }

  it('one it never sent is shown (negative control)', async () => {
    const { typed, arrives, state } = pane()
    await typed('Typed')
    expect(arrives('Last week')).toBe(true)
    expect(state()).toMatchObject({ draft: 'Last week', initial: 'Last week', revision: 1 })
  })

  it('one it sent before the last is shown: the text from before a cut, restored', async () => {
    const { typed, arrives, state, store } = pane()
    await typed('Everything')
    await typed('Cut')
    expect(arrives('Everything')).toBe(true)
    expect(state()).toMatchObject({ draft: 'Everything', initial: 'Everything', revision: 1 })
    expect(store.dirty).toBe(false)
  })

  it('the last one it sent is shown again after another took its place: Undo of a restore', async () => {
    const { typed, arrives, state } = pane()
    await typed('Typed today')
    expect(arrives('Last week')).toBe(true)
    expect(arrives('Typed today')).toBe(true)
    expect(state()).toMatchObject({ draft: 'Typed today', initial: 'Typed today', revision: 2 })
    // And the restore again.
    expect(arrives('Last week')).toBe(true)
  })

  it('one it sent, typed away and back before either came back, is shown', async () => {
    const { send, arrives, state } = pane('One')
    for (const text of ['One two', 'One']) {
      const { saved, call } = send(text)
      call.resolve()
      await saved
    }
    // The record reads what it did before both: nothing to see come back.
    expect(arrives('One')).toBe(false)
    expect(arrives('One two')).toBe(true)
    expect(state()).toMatchObject({ draft: 'One two', revision: 1 })
  })

  it('under unsaved typing it is a conflict, and nothing saves until the person picks', async () => {
    const { store, save, typed, arrives, state } = pane()
    await typed('Everything')
    await typed('Cut')
    store.change('notes', 'Cut and more')
    expect(arrives('Everything')).toBe(false)
    expect(state()).toMatchObject({ conflict: true, draft: 'Cut and more', error: CONFLICT_MESSAGE })
    expect(await store.saveAll()).toBe(false)
    expect(save.calls).toHaveLength(2)
    store.takeSaved('notes')
    expect(state()).toMatchObject({ draft: 'Everything', initial: 'Everything' })
    // The one it replaced, put back: shown too.
    expect(arrives('Cut')).toBe(true)
  })

  it('under typing whose save failed it is a conflict, not a retry over it', async () => {
    const { store, save, send, typed, arrives, state } = pane()
    await typed('Everything')
    await typed('Cut')
    const { saved, call } = send('Cut and more')
    call.reject({ kind: 'network', message: 'Network error' })
    await saved
    arrives('Everything')
    expect(state()).toMatchObject({ conflict: true, draft: 'Cut and more' })
    expect(await store.saveAll()).toBe(false)
    expect(save.calls).toHaveLength(3)
  })

  it('after "keep mine", the text both replaced is shown when it comes back', async () => {
    const { store, save, typed, arrives, state } = pane()
    await typed('Typed today')
    store.change('notes', 'Typed today, more')
    arrives('Last week')
    const kept = store.keepMine('notes')
    save.calls[1].resolve()
    expect(await kept).toBe(true)
    expect(arrives('Typed today, more')).toBe(false)
    expect(arrives('Typed today')).toBe(true)
    expect(state()).toMatchObject({ draft: 'Typed today' })
  })

  it("a save's text that failed, typed away, then found saved after all, is shown", async () => {
    const { store, send, typed, arrives, state } = pane()
    await typed('One')
    const { saved, call } = send('One two')
    call.reject({ kind: 'network', message: 'Network error' })
    await saved
    store.change('notes', 'One')
    expect(await store.saveNow('notes')).toBe(true)
    expect(arrives('One two')).toBe(true)
    expect(state()).toMatchObject({ draft: 'One two', error: null })
  })

  describe("its own saves coming back late still aren't a change", () => {
    it('an earlier one while a later one is in flight, with newer typing', async () => {
      const { store, send, arrives, state } = pane()
      const first = send('One')
      first.call.resolve()
      await first.saved
      const second = send('One two')
      store.change('notes', 'One two three')
      expect(arrives('One')).toBe(false)
      expect(state()).toMatchObject({ draft: 'One two three', error: null })
      expect(state()).not.toMatchObject({ conflict: true })
      second.call.resolve()
      await second.saved
      expect(arrives('One two')).toBe(false)
      expect(state()).toMatchObject({ draft: 'One two three' })
      expect(state()).not.toMatchObject({ conflict: true })
      expect(state()).not.toHaveProperty('revision')
    })

    it('an earlier one after a later one landed, from a refetch: the later text stays', async () => {
      const { send, arrives, state, store } = pane()
      for (const text of ['One', 'One two']) {
        const { saved, call } = send(text)
        call.resolve()
        await saved
      }
      expect(arrives('One')).toBe(false)
      expect(arrives('One two')).toBe(false)
      expect(state()).toMatchObject({ draft: 'One two', error: null })
      expect(state()).not.toHaveProperty('revision')
      expect(store.dirty).toBe(false)
    })

    it('one whose answer was lost, with newer typing', async () => {
      const { store, send, typed, arrives, state } = pane()
      await typed('One')
      const { saved, call } = send('One two')
      call.reject({ kind: 'network', message: 'Network error' })
      await saved
      store.change('notes', 'One two three')
      expect(arrives('One two')).toBe(false)
      expect(state()).toMatchObject({ draft: 'One two three' })
      expect(state()).not.toMatchObject({ conflict: true })
    })

    it('one seen as sent, then as the server trimmed it', async () => {
      const { typed, arrives, state } = pane()
      await typed('One two  \n')
      expect(arrives('One two')).toBe(false)
      expect(state()).not.toHaveProperty('revision')
    })
  })

  // The field as an app wires it: useRecordUpdate over a server that
  // refuses a save built on a version that's no longer the record's.
  describe('saving on from it', () => {
    type Note = { id: number; body: string; updatedAt: number }

    function wired() {
      const server: Note = { id: 1, body: 'Opened', updatedAt: 1 }
      const queryClient = new QueryClient()
      const detailKey = ['notes', 'detail', 1]
      queryClient.setQueryData(detailKey, { ...server })
      const update = (_id: number, input: Partial<Note> & { baseUpdatedAt?: number }) => {
        if (input.baseUpdatedAt !== server.updatedAt) return Promise.reject<Note>({ kind: 'conflict', message: 'Changed' })
        Object.assign(server, { body: input.body, updatedAt: server.updatedAt + 1 })
        return Promise.resolve({ ...server })
      }
      const saves = new MutationObserver(
        queryClient,
        recordUpdateMutationOptions<Note, Partial<Note> & { baseUpdatedAt?: number }>(queryClient, {
          id: 1,
          detailKey,
          listsKey: ['notes', 'list'],
          update,
          name: () => 'Note',
          optimistic: false,
          toastOnError: false,
          withVersion: (change, note) => ({ ...change, baseUpdatedAt: note.updatedAt }),
        }),
      )
      const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
      store.register('notes', () => ({
        value: queryClient.getQueryData<Note>(detailKey)?.body,
        alwaysEditable: true,
        save: (body) => saves.mutate({ body: body as string }),
      }))
      const type = async (text: string) => {
        store.change('notes', text)
        const saved = await store.saveNow('notes')
        store.refresh('notes')
        return saved
      }
      const restore = (text: string) => {
        Object.assign(server, { body: text, updatedAt: server.updatedAt + 1 })
        queryClient.setQueryData(detailKey, { ...server })
        store.refresh('notes')
      }
      return { server, store, type, restore }
    }

    it('the next save is built on the text put back, with no conflict', async () => {
      const { server, store, type, restore } = wired()
      await type('Everything')
      await type('Cut')
      restore('Everything')
      expect(store.state('notes')).toMatchObject({ draft: 'Everything' })
      expect(await type('Everything, and more')).toBe(true)
      expect(server.body).toBe('Everything, and more')
      restore('Cut')
      expect(store.state('notes')).toMatchObject({ draft: 'Cut' })
      restore('Everything, and more')
      expect(await type('Everything, and more again')).toBe(true)
      expect(server.body).toBe('Everything, and more again')
    })

    it('typing not yet saved never goes over it unasked', async () => {
      const { server, store, type, restore } = wired()
      await type('Everything')
      await type('Cut')
      store.change('notes', 'Cut, typing')
      restore('Everything')
      expect(await store.saveNow('notes')).toBe(false)
      expect(server.body).toBe('Everything')
      expect(store.state('notes')).toMatchObject({ conflict: true, draft: 'Cut, typing' })
    })
  })
})

describe('leaving the page while autosaving', () => {
  it('a hold keeps the view editing (the leave prompt mounted) after the save closes the field', async () => {
    const store = new EditInPlaceStore()
    const notes = field(store, 'notes', { value: 'One', autosave: true })
    await store.start('notes')
    store.change('notes', 'One two')
    const release = store.hold()
    const saving = store.saveAll()
    // Leaving the field (the click on the link) closes it once saved.
    const leaving = store.commit('notes')
    notes.calls[0].resolve()
    expect(await saving).toBe(true)
    await leaving
    expect(store.open).toBeNull()
    expect(store.editing).toBe(true)
    release()
    expect(store.editing).toBe(false)
  })

  it('a click-to-edit save in flight: leaving waits for it rather than asking, and goes once it lands', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    store.change('name', 'Keyboard')
    const saved = store.commit('name')
    expect(store.dirty).toBe(true)
    expect(store.savesOnLeave).toBe(true)
    const leaving = store.saveAll()
    name.calls[0].resolve()
    expect(await saved).toBe(true)
    expect(await leaving).toBe(true)
    expect(store.dirty).toBe(false)
  })

  it('a click-to-edit save in flight that fails: leaving then asks, the draft kept', async () => {
    const store = new EditInPlaceStore()
    const name = field(store, 'name', { value: 'Mouse' })
    await store.start('name')
    store.change('name', 'Keyboard')
    void store.commit('name')
    const leaving = store.saveAll()
    name.calls[0].reject(UNPROCESSABLE)
    expect(await leaving).toBe(false)
    expect(store.savesOnLeave).toBe(false)
    expect(store.state('name')).toMatchObject({ status: 'open', draft: 'Keyboard' })
  })
})

// A long text that gives `saveChange`: as the page goes it sends the change
// since each text the server may have, at once.
function changeField(store: EditInPlaceStore, key: string, value: string) {
  const whole = deferredSave()
  const calls: { changes: readonly TextChange[]; resolve: () => void; reject: (error: unknown) => void }[] = []
  const saveChange = vi.fn(
    (changes: readonly TextChange[]) =>
      new Promise<unknown>((resolve, reject) => {
        calls.push({ changes, resolve: () => resolve(undefined), reject })
      }),
  )
  store.register(key, () => ({ save: whole.save, saveChange, value, alwaysEditable: true }))
  return { whole, saveChange, calls }
}

const CONFLICT: AppError = { kind: 'conflict', message: 'This changed since you opened it.' }

describe('leaving the page with a long text that sends its change', () => {
  const LONG = 'A line of a long note.\n\n'.repeat(4_000)

  it('sends the change since the text the server has, not the whole text', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', LONG)
    store.change('notes', `${LONG}closed mid-sentence`)
    const leaving = store.saveAll({ leaving: true })
    expect(notes.whole.save).not.toHaveBeenCalled()
    expect(notes.calls).toHaveLength(1)
    const { changes } = notes.calls[0]
    expect(changes).toHaveLength(1)
    expect(JSON.stringify(changes).length).toBeLessThan(200)
    expect(applyTextChange(LONG, changes)).toBe(`${LONG}closed mid-sentence`)
    notes.calls[0].resolve()
    expect(await leaving).toBe(true)
    expect(store.dirty).toBe(false)
    expect(store.state('notes')).toMatchObject({ initial: `${LONG}closed mid-sentence`, autosave: 'saved' })
  })

  it('an ordinary save, and leaving within the app, still send the whole text', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'One')
    store.change('notes', 'One two')
    const moving = store.saveAll()
    expect(notes.saveChange).not.toHaveBeenCalled()
    expect(notes.whole.calls[0].value).toBe('One two')
    notes.whole.calls[0].resolve()
    expect(await moving).toBe(true)
  })

  it('with a save in flight, goes at once, against both texts the server may have', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'Notes')
    store.change('notes', 'Notes first')
    void store.saveNow('notes')
    expect(notes.whole.calls[0].value).toBe('Notes first')
    store.change('notes', 'Notes first then more')
    const leaving = store.saveAll({ leaving: true })
    // Not behind the save in flight: its answer never comes once the page is gone.
    expect(notes.calls).toHaveLength(1)
    const { changes } = notes.calls[0]
    expect(changes).toHaveLength(2)
    expect(applyTextChange('Notes', changes)).toBe('Notes first then more')
    expect(applyTextChange('Notes first', changes)).toBe('Notes first then more')
    // The change lands; the whole save it overtook is refused (its version is old).
    notes.calls[0].resolve()
    notes.whole.calls[0].reject(CONFLICT)
    expect(await leaving).toBe(true)
    await Promise.resolve()
    expect(store.state('notes')).toMatchObject({ error: null, initial: 'Notes first then more' })
    expect(store.state('notes')).not.toMatchObject({ conflict: true })
    expect(store.dirty).toBe(false)
    expect(notes.whole.save).toHaveBeenCalledTimes(1)
  })

  it('the save it overtook landing after it changes nothing on screen', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'Notes')
    store.change('notes', 'Notes first')
    const first = store.saveNow('notes')
    store.change('notes', 'Notes first then more')
    const leaving = store.saveAll({ leaving: true })
    notes.calls[0].resolve()
    expect(await leaving).toBe(true)
    notes.whole.calls[0].resolve()
    await first
    expect(store.state('notes')).toMatchObject({ initial: 'Notes first then more', error: null })
    expect(store.dirty).toBe(false)
  })

  it('a save in flight with nothing typed since is sent again as a change: it was never kept alive', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'Notes')
    store.change('notes', 'Notes first')
    void store.saveNow('notes')
    void store.saveAll({ leaving: true })
    expect(notes.calls).toHaveLength(1)
    expect(applyTextChange('Notes', notes.calls[0].changes)).toBe('Notes first')
    expect(applyTextChange('Notes first', notes.calls[0].changes)).toBe('Notes first')
  })

  it('sent once as the page goes, however many times leaving is told (beforeunload, then pagehide)', () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'One')
    store.change('notes', 'One two')
    void store.saveAll({ leaving: true })
    void store.saveAll({ leaving: true })
    expect(notes.calls).toHaveLength(1)
  })

  it('the change covers whole lines, so a server that refuses it can keep its words', () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', '- call Sue')
    store.change('notes', '- call Sally at 4\n- call Sue')
    void store.saveAll({ leaving: true })
    expect(notes.calls[0].changes.map((change) => change.insert)).toEqual(['- call Sally at 4\n'])
  })

  it('lines too long to go so are sent as the smallest change, still kept alive', () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    // One paragraph with no line break, past what lines may take but not the cap.
    const paragraph = 'x'.repeat(20_000)
    const notes = changeField(store, 'notes', paragraph)
    store.change('notes', `${paragraph} and tea`)
    void store.saveAll({ leaving: true })
    expect(notes.whole.save).not.toHaveBeenCalled()
    const { changes } = notes.calls[0]
    expect(changes.map((change) => change.insert)).toEqual([' and tea'])
    expect(applyTextChange(paragraph, changes)).toBe(`${paragraph} and tea`)
  })

  it('a change over the keepalive cap goes whole, as before', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'One')
    const paste = 'x'.repeat(40_000)
    store.change('notes', `One ${paste}`)
    void store.saveAll({ leaving: true })
    expect(notes.saveChange).not.toHaveBeenCalled()
    expect(notes.whole.calls[0].value).toBe(`One ${paste}`)
  })

  it('a change the server refuses (saved elsewhere since) is the conflict, as a whole save is', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = changeField(store, 'notes', 'One')
    store.change('notes', 'One two')
    const leaving = store.saveAll({ leaving: true })
    notes.calls[0].reject(CONFLICT)
    expect(await leaving).toBe(false)
    expect(store.state('notes')).toMatchObject({ conflict: true, draft: 'One two' })
  })

  it('without saveChange, leaving waits behind the save in flight, as before (negative control)', async () => {
    const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
    const notes = field(store, 'notes', { value: 'Notes', alwaysEditable: true })
    store.change('notes', 'Notes first')
    void store.saveNow('notes')
    store.change('notes', 'Notes first then more')
    const leaving = store.saveAll({ leaving: true })
    expect(notes.calls).toHaveLength(1)
    notes.calls[0].resolve()
    await vi.waitFor(() => expect(notes.calls).toHaveLength(2))
    expect(notes.calls[1].value).toBe('Notes first then more')
    notes.calls[1].resolve()
    expect(await leaving).toBe(true)
  })
})

describe('cancel on an autosaving field', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('saves what is left rather than dropping it: nothing reverts', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: 1000 })
    const notes = field(store, 'notes', { value: 'One', autosave: true })
    await store.start('notes')
    store.change('notes', 'One two')
    store.cancel('notes')
    expect(notes.calls[0]?.value).toBe('One two')
    notes.calls[0].resolve()
    await vi.advanceTimersByTimeAsync(0)
    expect(store.state('notes').status).toBe('closed')
    expect(store.dirty).toBe(false)
  })

  it('discard still drops it, sending nothing', async () => {
    vi.useFakeTimers()
    const store = new EditInPlaceStore({ autosaveDelay: 1000 })
    const notes = field(store, 'notes', { value: 'One', autosave: true })
    await store.start('notes')
    store.change('notes', 'One two')
    store.discard()
    await vi.advanceTimersByTimeAsync(2000)
    expect(notes.save).not.toHaveBeenCalled()
    expect(store.state('notes').status).toBe('closed')
  })
})

describe('a value changing under a field that does not save itself', () => {
  it('is left alone: no reload, no conflict (a control that saves each pick itself)', async () => {
    const store = new EditInPlaceStore()
    let value: string[] = ['a']
    store.register('labels', () => ({ value, kind: 'multi', save: () => Promise.resolve() }) as EditFieldConfig)
    await store.start('labels')
    value = ['a', 'b']
    expect(store.refresh('labels')).toBe(false)
    expect(store.state('labels')).not.toHaveProperty('conflict')
    expect(store.state('labels')).not.toHaveProperty('revision')
  })
})
