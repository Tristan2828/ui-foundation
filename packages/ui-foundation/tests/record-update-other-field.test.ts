// Another field of the record saved elsewhere (a rename on a phone) while
// this one is edited in place: the version is the whole record's, so the
// save is refused with a 409, and it goes again by itself on the newer
// version when nobody changed the field it sends. Through the real pieces:
// EditInPlaceStore fields saving with useRecordUpdate's options, against a
// server that checks the version.
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AppError } from '../src/api/contracts'
import { EditInPlaceStore } from '../src/components/app/edit-in-place-store'
import { recordUpdateMutationOptions, type RecordChange } from '../src/hooks/use-record-update'
import { applyTextChange, type TextChange } from '../src/lib/text-change'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

type Guide = { id: number; name: string; body: string; updatedAt: string }
type GuideUpdate = { name?: string; body?: string; bodyChange?: readonly TextChange[]; baseUpdatedAt?: string }

const CONFLICT: AppError = { kind: 'conflict', message: 'This guide changed since you opened it.' }
const OFFLINE: AppError = { kind: 'network', message: 'No connection.' }
const detailKey = ['guides', 'detail', 1] as const

let cleanUp = () => {}
afterEach(() => cleanUp())

function setup({ optimistic = false }: { optimistic?: boolean } = {}) {
  let record: Guide = { id: 1, name: 'Bread', body: 'Flour', updatedAt: 'v0' }
  let version = 0
  const sent: GuideUpdate[] = []
  // Run as each PATCH arrives, before it's judged: another writer, a lost connection.
  const arriving: ((body: GuideUpdate) => unknown)[] = []
  const server = {
    sent,
    arriving,
    readFails: false,
    get record() {
      return record
    },
    elsewhere(change: Partial<Guide>) {
      record = { ...record, ...change, updatedAt: `v${++version}` }
    },
  }
  const update = async (_id: number, { baseUpdatedAt, bodyChange, ...fields }: GuideUpdate): Promise<Guide> => {
    const body = { ...fields, ...(bodyChange && { bodyChange }), ...(baseUpdatedAt && { baseUpdatedAt }) }
    sent.push(body)
    await arriving.shift()?.(body)
    if (bodyChange) {
      const next = applyTextChange(record.body, bodyChange)
      if (next === null) throw CONFLICT
      record = { ...record, body: next, updatedAt: `v${++version}` }
      return { ...record }
    }
    if (baseUpdatedAt !== record.updatedAt) throw CONFLICT
    record = { ...record, ...fields, updatedAt: `v${++version}` }
    return { ...record }
  }

  const read = async (): Promise<Guide> => {
    if (server.readFails) throw OFFLINE
    return { ...record }
  }

  const client = new QueryClient()
  client.setQueryData(detailKey, { ...record })
  const view = new QueryObserver<Guide>(client, {
    queryKey: detailKey,
    queryFn: read,
    staleTime: Infinity,
    retry: false,
  })
  const shown = () => client.getQueryData<Guide>(detailKey)!

  const options = {
    id: 1,
    detailKey,
    listsKey: ['guides', 'list'],
    update,
    name: (guide: { id: number }) => `guide ${guide.id}`,
    optimistic,
    toastOnError: false,
    withVersion: (change: GuideUpdate, guide: Guide | { updatedAt: string }) =>
      'bodyChange' in change ? change : { ...change, baseUpdatedAt: guide.updatedAt },
  }
  const save = (change: RecordChange<Guide, GuideUpdate>) =>
    new MutationObserver(client, recordUpdateMutationOptions<Guide, GuideUpdate>(client, options)).mutate(change)
  const sendNow = (change: GuideUpdate) =>
    new MutationObserver(
      client,
      recordUpdateMutationOptions<Guide, GuideUpdate>(client, options, { atOnce: true }),
    ).mutate(change)

  const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
  store.register('name', () => ({
    value: shown().name,
    alwaysEditable: true,
    save: (name) => save({ name: name as string }),
  }))
  store.register('body', () => ({
    value: shown().body,
    alwaysEditable: true,
    save: (body) => save({ body: body as string }),
    saveChange: (bodyChange) => sendNow({ bodyChange }),
  }))
  // As a screen does: each field hears of a saved value that changed.
  const unsubscribe = view.subscribe(() => {
    store.refresh('name')
    store.refresh('body')
  })
  cleanUp = unsubscribe
  return { client, server, store, save, shown }
}

describe('a save refused because another field changed elsewhere', () => {
  it('goes again on the newer version, asking nothing', async () => {
    const { server, store, shown } = setup()
    store.change('body', 'Flour, water')
    server.elsewhere({ name: 'Sourdough' })
    expect(await store.saveNow('body')).toBe(true)
    expect(server.sent).toEqual([
      { body: 'Flour, water', baseUpdatedAt: 'v0' },
      { body: 'Flour, water', baseUpdatedAt: 'v1' },
    ])
    expect(server.record).toMatchObject({ name: 'Sourdough', body: 'Flour, water' })
    expect(shown()).toMatchObject({ name: 'Sourdough', body: 'Flour, water' })
    expect(store.state('body')).toMatchObject({ error: null, autosave: 'saved' })
    expect(store.state('name')).toMatchObject({ draft: 'Sourdough', error: null })
    expect(store.dirty).toBe(false)
  })

  it('asks when the field itself changed, and writes nothing (negative control)', async () => {
    const { server, store, shown } = setup()
    store.change('body', 'Flour, water')
    server.elsewhere({ name: 'Sourdough', body: 'Rye' })
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(1)
    expect(server.record.body).toBe('Rye')
    expect(shown().body).toBe('Rye')
    expect(store.state('body')).toMatchObject({ conflict: true, draft: 'Flour, water' })
  })

  it('two fields edited at once: both land over a third change', async () => {
    const { server, store } = setup()
    store.change('name', 'Rye bread')
    store.change('body', 'Rye flour')
    server.elsewhere({})
    expect(await store.saveAll()).toBe(true)
    expect(server.record).toMatchObject({ name: 'Rye bread', body: 'Rye flour' })
    // The second is built on the first's answer: refused once in all.
    expect(server.sent).toHaveLength(3)
  })

  it('two fields edited at once, one of them changed elsewhere: that one asks, the other lands', async () => {
    for (const mine of ['name', 'body'] as const) {
      const theirs = mine === 'name' ? 'body' : 'name'
      const { server, store } = setup()
      store.change('name', 'Mine')
      store.change('body', 'Mine')
      server.elsewhere({ [theirs]: 'Theirs' })
      expect(await store.saveAll()).toBe(false)
      expect(server.record).toMatchObject({ [mine]: 'Mine', [theirs]: 'Theirs' })
      expect(store.state(mine)).toMatchObject({ error: null, initial: 'Mine' })
      expect(store.state(theirs)).toMatchObject({ conflict: true, draft: 'Mine' })
      cleanUp()
    }
  })

  it('a second refusal is judged again: asks when the field has changed by then', async () => {
    const { server, store } = setup()
    server.arriving.push(
      () => server.elsewhere({ name: 'Sourdough' }),
      () => server.elsewhere({ body: 'Rye' }),
    )
    store.change('body', 'Flour, water')
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(2)
    expect(server.record.body).toBe('Rye')
    expect(store.state('body')).toMatchObject({ conflict: true })
  })

  it('stops after a few, the record read once more, when it changes under every save', async () => {
    const { server, store, shown } = setup()
    for (let n = 0; n < 20; n++) server.arriving.push(() => server.elsewhere({ name: `Name ${n}` }))
    store.change('body', 'Flour, water')
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(4)
    expect(server.record.body).toBe('Flour')
    // The newest version is here, so Keep Mine saves on it.
    expect(shown().updatedAt).toBe(server.record.updatedAt)
    server.arriving.length = 0
    expect(await store.keepMine('body')).toBe(true)
    expect(server.record.body).toBe('Flour, water')
  })

  it('a refusal with the version unchanged is another reason: never sent again', async () => {
    const { server, store } = setup()
    server.arriving.push(() => Promise.reject(CONFLICT))
    store.change('body', 'Flour, water')
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(1)
  })

  it('the connection lost as it goes again: that is what it says, the words kept, and the next save lands', async () => {
    const { server, store } = setup()
    server.elsewhere({ name: 'Sourdough' })
    server.arriving.push(
      () => undefined,
      () => Promise.reject(OFFLINE),
    )
    store.change('body', 'Flour, water')
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(2)
    const state = store.state('body')
    expect(state).toMatchObject({ draft: 'Flour, water', error: expect.any(String) as string })
    expect(state).not.toMatchObject({ conflict: true })
    expect(store.dirty).toBe(true)
    expect(await store.saveNow('body')).toBe(true)
    expect(server.sent[2]).toEqual({ body: 'Flour, water', baseUpdatedAt: 'v1' })
    expect(server.record).toMatchObject({ name: 'Sourdough', body: 'Flour, water' })
  })

  it('the connection lost before the record is read: nothing is sent blind, and the words are kept', async () => {
    const { server, store } = setup()
    server.elsewhere({ name: 'Sourdough' })
    server.readFails = true
    store.change('body', 'Flour, water')
    expect(await store.saveNow('body')).toBe(false)
    expect(server.sent).toHaveLength(1)
    expect(store.state('body')).toMatchObject({ conflict: true, draft: 'Flour, water' })
  })

  it('the page going meanwhile: the leaving change lands, and the refused save never goes again over it', async () => {
    const { server, store } = setup()
    let answer = () => {}
    server.arriving.push(() => new Promise<void>((resolve) => (answer = resolve)))
    server.elsewhere({ name: 'Sourdough' })
    store.change('body', 'Flour, water')
    void store.saveNow('body')
    await vi.waitFor(() => expect(server.sent).toHaveLength(1))
    store.change('body', 'Flour, water, salt')
    const leaving = store.saveAll({ leaving: true })
    await vi.waitFor(() => expect(server.sent).toHaveLength(2))
    answer()
    expect(await leaving).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(server.sent).toHaveLength(2)
    expect(server.record).toMatchObject({ name: 'Sourdough', body: 'Flour, water, salt' })
    expect(store.dirty).toBe(false)
  })

  it('words typed and taken out again before the page goes are not put back by the save they went in', async () => {
    for (const answered of ['before', 'after'] as const) {
      const { server, store } = setup()
      let answer = () => {}
      let answerLeaving = () => {}
      server.arriving.push(
        () => new Promise<void>((resolve) => (answer = resolve)),
        () => new Promise<void>((resolve) => (answerLeaving = resolve)),
      )
      server.elsewhere({ name: 'Sourdough' })
      store.change('body', 'Flour, water')
      void store.saveNow('body')
      await vi.waitFor(() => expect(server.sent).toHaveLength(1))
      store.change('body', 'Flour')
      const leaving = store.saveAll({ leaving: true })
      await vi.waitFor(() => expect(server.sent).toHaveLength(2))
      // The refused save hears its answer before or after the leaving one's.
      if (answered === 'after') answerLeaving()
      if (answered === 'after') await leaving
      answer()
      await new Promise((resolve) => setTimeout(resolve, 20))
      answerLeaving()
      expect(await leaving).toBe(true)
      expect(server.sent).toHaveLength(2)
      expect(server.record).toMatchObject({ name: 'Sourdough', body: 'Flour' })
      cleanUp()
    }
  })

  it('the page going while it is sent again: both land in either order, the newest words last', async () => {
    for (const first of ['again', 'leaving'] as const) {
      const { server, store } = setup()
      let answer = () => {}
      server.elsewhere({ name: 'Sourdough' })
      server.arriving.push(
        () => undefined,
        () => new Promise<void>((resolve) => (answer = resolve)),
      )
      store.change('body', 'Flour, water')
      void store.saveNow('body')
      await vi.waitFor(() => expect(server.sent).toHaveLength(2))
      if (first === 'again') server.arriving.push(async () => {
        answer()
        await new Promise((resolve) => setTimeout(resolve, 5))
      })
      store.change('body', 'Flour, water, salt')
      const leaving = store.saveAll({ leaving: true })
      await vi.waitFor(() => expect(server.sent).toHaveLength(3))
      await leaving
      answer()
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(server.sent).toHaveLength(3)
      expect(server.record.body).toBe('Flour, water, salt')
      expect(store.state('body')).not.toMatchObject({ conflict: true })
      cleanUp()
    }
  })

  it('a field that left the view still lands', async () => {
    const { server, store } = setup()
    const lost = vi.fn()
    store.subscribeLost(lost)
    let answer = () => {}
    server.elsewhere({ name: 'Sourdough' })
    server.arriving.push(() => new Promise<void>((resolve) => (answer = resolve)))
    store.change('body', 'Flour, water')
    void store.saveNow('body')
    await vi.waitFor(() => expect(server.sent).toHaveLength(1))
    // Nothing shows the record any more.
    cleanUp()
    answer()
    await vi.waitFor(() => expect(server.record.body).toBe('Flour, water'))
    expect(lost).not.toHaveBeenCalled()
  })

  it('a quick action is refused as it was: it says so and rolls back', async () => {
    const { server, save, shown } = setup({ optimistic: true })
    server.elsewhere({ name: 'Sourdough' })
    await expect(save({ body: 'Rye' })).rejects.toMatchObject({ kind: 'conflict' })
    expect(server.sent).toHaveLength(1)
    expect(shown()).toMatchObject({ name: 'Sourdough', body: 'Flour' })
  })
})
