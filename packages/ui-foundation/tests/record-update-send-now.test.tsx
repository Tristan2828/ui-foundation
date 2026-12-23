// The save a page sends as it goes, end to end through the real pieces: an
// EditInPlaceStore field whose `save` and `saveChange` are an
// `entityQueries` record's `useEditField` (useRecordUpdate), its
// `mutateAsync` and its `sendNow`, against a fake server that holds each
// request until the test answers it. The hook is rendered once (no DOM
// here) and its functions kept: what a screen's field calls.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AppError, Page } from '../src/api/contracts'
import { EditInPlaceStore } from '../src/components/app/edit-in-place-store'
import { entityQueries } from '../src/hooks/entity-queries'
import { afterRecordSaves } from '../src/hooks/use-record-update'
import { applyTextChange, type TextChange } from '../src/lib/text-change'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

type Note = { id: number; body: string; updatedAt: string }
type NoteUpdate = { body?: string; bodyChange?: readonly TextChange[]; baseUpdatedAt?: string }

const CONFLICT: AppError = { kind: 'conflict', message: 'This changed since you opened it.' }

// A note's PATCH, as a backend with versions does it: a whole body sent on
// an old version is refused; a change is made against the text it has.
function fakeServer(initial: Note) {
  let record = { ...initial }
  let version = 1
  const requests: { body: NoteUpdate; answer: () => void; answerWith: (note: Note) => void }[] = []
  const update = (_id: number, body: NoteUpdate) =>
    new Promise<Note>((resolve, reject) => {
      requests.push({
        body,
        answerWith: (note) => resolve(note),
        answer: () => {
          if (body.bodyChange) {
            const next = applyTextChange(record.body, body.bodyChange)
            if (next === null) return reject(CONFLICT)
            if (next !== record.body) record = { ...record, body: next, updatedAt: `v${++version}` }
          } else {
            if (body.baseUpdatedAt !== undefined && body.baseUpdatedAt !== record.updatedAt) return reject(CONFLICT)
            record = { ...record, body: body.body ?? record.body, updatedAt: `v${++version}` }
          }
          resolve({ ...record })
        },
      })
    })
  return {
    requests,
    update,
    get record() {
      return record
    },
  }
}

const detailKey = ['notes', 'detail', 1] as const

function setUp(wiring: 'sendNow' | 'mutateAsync' = 'sendNow') {
  const server = fakeServer({ id: 1, body: 'Notes', updatedAt: 'v1' })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  queryClient.setQueryData(detailKey, { id: 1, body: 'Notes', updatedAt: 'v1' })
  const empty: Page<Note> = { items: [], page: 1, pageSize: 25, total: 0 }
  const notes = entityQueries({
    key: 'notes',
    gateway: {
      list: async () => empty,
      get: async () => ({ ...server.record }),
      update: server.update,
    },
    name: () => 'Note',
    withVersion: (update: NoteUpdate, note: Note) => ({ ...update, baseUpdatedAt: note.updatedAt }),
  })
  let edit: ReturnType<typeof notes.useEditField> | undefined
  function Field() {
    edit = notes.useEditField(1)
    return null
  }
  renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <Field />
    </QueryClientProvider>,
  )
  const hook = edit!
  const store = new EditInPlaceStore({ autosaveDelay: 60_000 })
  const shown = () => queryClient.getQueryData<Note>(detailKey)!
  store.register('body', () => ({
    value: shown().body,
    alwaysEditable: true,
    save: (text) => hook.mutateAsync({ body: text as string }),
    // 6.66.0's documented wiring was `mutateAsync`: it waits its turn.
    saveChange: (changes) =>
      wiring === 'sendNow' ? hook.sendNow({ bodyChange: changes }) : hook.mutateAsync({ bodyChange: changes }),
  }))
  return { server, queryClient, store, shown }
}

// TanStack runs a mutation's request after its onMutate settles.
const sent = async (server: ReturnType<typeof fakeServer>, count: number) =>
  vi.waitFor(() => expect(server.requests).toHaveLength(count), { timeout: 500 })

describe('the leaving save through useEditField and the store', () => {
  it('goes at once behind a save in flight, as a change, and lands', async () => {
    const { server, store, shown, queryClient } = setUp()
    store.change('body', 'Notes first')
    void store.saveNow('body')
    await sent(server, 1)
    expect(server.requests[0].body).toEqual({ body: 'Notes first', baseUpdatedAt: 'v1' })

    store.change('body', 'Notes first then more')
    const leaving = store.saveAll({ leaving: true })
    // Not held behind the first: the page that's going never hears its answer.
    await sent(server, 2)
    const changes = server.requests[1].body.bodyChange!
    expect(changes).toHaveLength(2)
    expect(server.requests[1].body).not.toHaveProperty('body')

    const settled = vi.fn()
    void afterRecordSaves(queryClient, detailKey).then(settled)
    server.requests[1].answer()
    expect(await leaving).toBe(true)
    expect(server.record.body).toBe('Notes first then more')
    expect(shown().body).toBe('Notes first then more')
    // The first save is still out: a record's saves aren't settled.
    await Promise.resolve()
    expect(settled).not.toHaveBeenCalled()

    // It lands now, on a version that's gone: refused, and that's no conflict.
    server.requests[0].answer()
    await vi.waitFor(() => expect(settled).toHaveBeenCalled())
    expect(store.state('body')).not.toMatchObject({ conflict: true })
    expect(store.dirty).toBe(false)
    expect(shown()).toMatchObject({ body: 'Notes first then more', updatedAt: 'v2' })
    expect(queryClient.getQueryState(detailKey)?.isInvalidated).toBe(false)
  })

  it("an overtaken save's late answer puts no older record back in the caches", async () => {
    const { server, store, shown } = setUp()
    store.change('body', 'Notes first')
    const first = store.saveNow('body')
    await sent(server, 1)
    store.change('body', 'Notes first then more')
    const leaving = store.saveAll({ leaving: true })
    await sent(server, 2)
    server.requests[1].answer()
    expect(await leaving).toBe(true)
    // A server with no version check answers the first with its older record.
    server.requests[0].answerWith({ id: 1, body: 'Notes first', updatedAt: 'v1.5' })
    await first
    await vi.waitFor(() => expect(shown()).toMatchObject({ body: 'Notes first then more', updatedAt: 'v2' }))
    expect(store.state('body')).toMatchObject({ initial: 'Notes first then more' })
  })

  it('a save waiting its turn when the leaving save lands is built on its record', async () => {
    const { server, store, shown } = setUp()
    store.change('body', 'One')
    void store.saveNow('body')
    await sent(server, 1)
    store.change('body', 'One two')
    const leaving = store.saveAll({ leaving: true })
    await sent(server, 2)
    server.requests[1].answer()
    expect(await leaving).toBe(true)
    // The page stayed (it was only hidden): typing on, a save waits its turn.
    store.change('body', 'One two three')
    void store.saveNow('body')
    server.requests[0].answer() // refused: overtaken
    await sent(server, 3)
    expect(server.requests[2].body).toEqual({ body: 'One two three', baseUpdatedAt: 'v2' })
    server.requests[2].answer()
    await vi.waitFor(() => expect(shown()).toMatchObject({ body: 'One two three', updatedAt: 'v3' }))
  })

  it("6.66.0's wiring, saveChange through mutateAsync, waits behind the save in flight (negative control)", async () => {
    const { server, store } = setUp('mutateAsync')
    store.change('body', 'Notes first')
    void store.saveNow('body')
    await sent(server, 1)
    store.change('body', 'Notes first then more')
    void store.saveAll({ leaving: true })
    await new Promise((resolve) => setTimeout(resolve, 100))
    // Held in the browser until the first answers: with the page gone, never sent.
    expect(server.requests).toHaveLength(1)
  })
})
