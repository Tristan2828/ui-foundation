// The optimistic single-record save behind quick actions
// (src/hooks/use-record-update.ts), run against a real QueryClient with a
// fake server whose answers the test releases one at a time. No React:
// each "control" is a MutationObserver, which is what useMutation wraps.
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppError, Page } from '../src/api/contracts'
import {
  afterRecordSaves,
  recordUpdateMutationOptions,
  refusalReason,
  type RecordChange,
  type RecordUpdateOptions,
} from '../src/hooks/use-record-update'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
const { toast } = await import('sonner')

type Item = { text: string; done: boolean }
type Task = {
  id: number
  name: string
  status: 'todo' | 'doing' | 'done'
  flagged: boolean
  checklist: Item[]
  // Computed by the server on every write, never sent.
  progress: 'none' | 'open' | 'complete'
}
type TaskUpdate = Partial<Pick<Task, 'status' | 'flagged' | 'checklist'>>

const detailKey = ['tasks', 'detail', 1] as const
const listsKey = ['tasks', 'list'] as const
const listKey = [...listsKey, { page: 1 }] as const

function progressOf(checklist: Item[]): Task['progress'] {
  if (checklist.length === 0) return 'none'
  return checklist.every((item) => item.done) ? 'complete' : 'open'
}

// A PATCH endpoint that holds every request until the test answers it,
// with the app's side effects: leaving "doing" clears the flag, and
// progress is recomputed from the checklist.
function fakeServer(initial: Task) {
  let record = structuredClone(initial)
  const requests: { body: TaskUpdate; answer: () => void; refuse: (error: AppError) => void }[] = []
  return {
    get record() {
      return record
    },
    requests,
    update: (_id: number, body: TaskUpdate) =>
      new Promise<Task>((resolve, reject) => {
        requests.push({
          body: structuredClone(body),
          answer: () => {
            record = { ...record, ...structuredClone(body) }
            if (body.status && body.status !== 'doing') record.flagged = false
            record.progress = progressOf(record.checklist)
            resolve(structuredClone(record))
          },
          refuse: reject,
        })
      }),
  }
}

const TASK: Task = {
  id: 1,
  name: 'Write the report',
  status: 'doing',
  flagged: true,
  checklist: [
    { text: 'Outline', done: false },
    { text: 'Draft', done: false },
  ],
  progress: 'open',
}
const OTHER: Task = { ...TASK, id: 2, name: 'Another task', checklist: [], progress: 'none' }

function setup(
  extra: Pick<RecordUpdateOptions<Task, TaskUpdate>, 'optimistic' | 'toastOnError' | 'onSuccess' | 'onError' | 'onSettled'> = {},
) {
  const client = new QueryClient()
  const server = fakeServer(TASK)
  client.setQueryData(detailKey, structuredClone(TASK))
  client.setQueryData<Page<Task>>(listKey, {
    items: [structuredClone(TASK), structuredClone(OTHER)],
    total: 2,
    page: 1,
    pageSize: 10,
  })
  const options = recordUpdateMutationOptions<Task, TaskUpdate>(client, {
    id: 1,
    detailKey,
    listsKey,
    update: server.update,
    name: (task) => task.name,
    ...extra,
  })
  // One control's save, the way a component's useMutation runs it.
  const save = (change: RecordChange<Task, TaskUpdate>) =>
    new MutationObserver(client, options).mutate(change).catch(() => undefined)
  const detail = () => client.getQueryData<Task>(detailKey)
  const listed = () => client.getQueryData<Page<Task>>(listKey)?.items.find((task) => task.id === 1)
  return { client, server, save, detail, listed }
}

const tick = (index: number, done: boolean) => (task: Task) => ({
  checklist: task.checklist.map((item, i) => (i === index ? { ...item, done } : item)),
})

beforeEach(() => {
  vi.mocked(toast.error).mockClear()
})

describe('useRecordUpdate', () => {
  it('applies the change to the detail and every cached list page before the server answers', async () => {
    const { server, save, detail, listed, client } = setup()
    void save({ status: 'todo' })

    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(detail()?.status).toBe('todo')
    expect(listed()?.status).toBe('todo')
    // Other records in the list are untouched.
    expect(client.getQueryData<Page<Task>>(listKey)?.items[1]).toEqual(OTHER)
    expect(server.requests[0].body).toEqual({ status: 'todo' })
  })

  it('replaces the record with the one the server returns, side effects included', async () => {
    const { server, save, detail, listed } = setup()
    const saved = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    // Optimistic: only what was sent. The flag is still on.
    expect(detail()).toMatchObject({ status: 'done', flagged: true })

    server.requests[0].answer()
    await saved
    // The server cleared the flag when the status left "doing".
    expect(detail()).toEqual(server.record)
    expect(detail()?.flagged).toBe(false)
    expect(listed()?.flagged).toBe(false)
  })

  it('rolls back on a refusal and toasts the server reason', async () => {
    const { server, save, detail, listed } = setup()
    const saved = save({ flagged: false })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(detail()?.flagged).toBe(false)

    server.requests[0].refuse({
      kind: 'validation',
      message: 'Validation failed',
      fieldErrors: { flagged: ['A flagged task must stay flagged until it is done'] },
    })
    await saved
    expect(detail()?.flagged).toBe(true)
    expect(listed()?.flagged).toBe(true)
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't update Write the report: A flagged task must stay flagged until it is done",
    )
  })

  it('keeps two rapid edits to the same list: the second request builds on the first', async () => {
    const { server, save, detail, listed } = setup()
    const first = save(tick(0, true))
    const second = save(tick(1, true))

    // Both ticks show at once, before either is answered.
    await vi.waitFor(() => expect(detail()?.checklist.map((item) => item.done)).toEqual([true, true]))
    expect(listed()?.checklist.map((item) => item.done)).toEqual([true, true])
    // One request at a time per record.
    expect(server.requests).toHaveLength(1)
    expect(server.requests[0].body.checklist?.map((item) => item.done)).toEqual([true, false])

    server.requests[0].answer()
    await first
    // The first answer doesn't undo the second tick on screen.
    expect(detail()?.checklist.map((item) => item.done)).toEqual([true, true])
    await vi.waitFor(() => expect(server.requests).toHaveLength(2))
    expect(server.requests[1].body.checklist?.map((item) => item.done)).toEqual([true, true])

    server.requests[1].answer()
    await second
    expect(server.record.checklist.map((item) => item.done)).toEqual([true, true])
    expect(detail()).toEqual(server.record)
    expect(detail()?.progress).toBe('complete')
  })

  it('rolls back only the refused change and keeps the one still waiting', async () => {
    const { server, save, detail } = setup()
    const first = save(tick(0, true))
    const second = save(tick(1, true))
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    server.requests[0].refuse({ kind: 'server', message: 'Database is down' })
    await first
    expect(detail()?.checklist.map((item) => item.done)).toEqual([false, true])
    expect(toast.error).toHaveBeenCalledWith("Couldn't update Write the report: Database is down")

    await vi.waitFor(() => expect(server.requests).toHaveLength(2))
    expect(server.requests[1].body.checklist?.map((item) => item.done)).toEqual([false, true])
    server.requests[1].answer()
    await second
    expect(server.record.checklist.map((item) => item.done)).toEqual([false, true])
    expect(detail()).toEqual(server.record)
  })

  it('refetches the lists once, after the last save settles', async () => {
    const { client, server, save } = setup()
    const first = save({ status: 'todo' })
    const second = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    server.requests[0].answer()
    await first
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(false)

    await vi.waitFor(() => expect(server.requests).toHaveLength(2))
    server.requests[1].answer()
    await second
    expect(client.getQueryState(listKey)?.isInvalidated).toBe(true)
    // The detail already holds the server's record; it isn't refetched.
    expect(client.getQueryState(detailKey)?.isInvalidated).toBe(false)
  })

  it('updates the list copy when the detail was never loaded (a table row)', async () => {
    const { client, server, save, listed } = setup()
    client.removeQueries({ queryKey: detailKey })
    const saved = save({ flagged: false })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(listed()?.flagged).toBe(false)
    expect(client.getQueryData(detailKey)).toBeUndefined()

    server.requests[0].answer()
    await saved
    expect(listed()).toEqual(server.record)
    expect(client.getQueryData(detailKey)).toBeUndefined()
  })
})

describe('useRecordUpdate with the record in neither cache (#153)', () => {
  // The screen holds the record in a query of its own, not under these keys.
  function uncached(extra: { toastOnError?: boolean } = {}) {
    const harness = setup(extra)
    harness.client.removeQueries({ queryKey: detailKey })
    harness.client.removeQueries({ queryKey: listsKey })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    return { ...harness, warn }
  }

  it('still sends an object change, and warns naming the keys searched', async () => {
    const { server, save, warn } = uncached()
    const saved = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(server.requests[0].body).toEqual({ status: 'done' })
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('["tasks","detail",1]'))
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('["tasks","list"]'))

    server.requests[0].answer()
    await saved
    expect(server.record.status).toBe('done')
    expect(toast.error).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('toasts a refused object change with the field error on what was sent', async () => {
    const { server, save, warn } = uncached()
    const saved = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    server.requests[0].refuse({
      kind: 'validation',
      message: 'Validation failed',
      fieldErrors: { name: ['Too long'], status: ['Not before the review'] },
    })
    await saved
    expect(toast.error).toHaveBeenCalledWith("Couldn't update this record: Not before the review")
    warn.mockRestore()
  })

  it('rejects a function change with an AppError, toasted, and sends nothing', async () => {
    const { server, save, warn } = uncached()
    await save(tick(0, true))
    expect(server.requests).toHaveLength(0)
    expect(toast.error).toHaveBeenCalledWith(
      "Couldn't update this record: It isn't loaded on this page. Reload and try again",
    )
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("can't be sent"))
    warn.mockRestore()
  })

  it('hands the function change\'s AppError back when editing in place', async () => {
    const { client, server, warn } = uncached({ toastOnError: false })
    const options = recordUpdateMutationOptions<Task, TaskUpdate>(client, {
      id: 1,
      detailKey,
      listsKey,
      update: server.update,
      name: (task) => task.name,
      optimistic: false,
      toastOnError: false,
    })
    await expect(new MutationObserver(client, options).mutate(tick(0, true))).rejects.toMatchObject({
      kind: 'server',
      message: "It isn't loaded on this page. Reload and try again",
    })
    expect(toast.error).not.toHaveBeenCalled()
    warn.mockRestore()
  })
})

describe('useRecordUpdate for editing in place (optimistic: false, toastOnError: false)', () => {
  it('shows nothing until the server answers, then the server record', async () => {
    const { server, save, detail, listed } = setup({ optimistic: false, toastOnError: false })
    const saved = save({ status: 'todo' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(detail()?.status).toBe('doing')
    expect(listed()?.status).toBe('doing')

    server.requests[0].answer()
    await saved
    expect(detail()).toEqual(server.record)
    expect(detail()?.status).toBe('todo')
  })

  it('hands a refusal back to the caller, with no toast and nothing to roll back', async () => {
    const { client, server, detail } = setup({ optimistic: false, toastOnError: false })
    const options = recordUpdateMutationOptions<Task, TaskUpdate>(client, {
      id: 1,
      detailKey,
      listsKey,
      update: server.update,
      name: (task) => task.name,
      optimistic: false,
      toastOnError: false,
    })
    const refusal: AppError = { kind: 'validation', message: 'Validation failed', fieldErrors: { status: ['Not now'] } }
    const result = new MutationObserver(client, options).mutate({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    server.requests[0].refuse(refusal)
    await expect(result).rejects.toEqual(refusal)
    expect(toast.error).not.toHaveBeenCalled()
    expect(detail()?.status).toBe('doing')
  })
})

describe("useRecordUpdate's own onSuccess, onError and onSettled (#250)", () => {
  // A MutationObserver nobody subscribes to is a control that has
  // unmounted: TanStack skips its mutate() callbacks, not the mutation's.
  it('runs onSuccess with the cache already holding the saved record, after the caller is gone', async () => {
    const seen: (Task | undefined)[] = []
    const onSuccess = vi.fn()
    const onSettled = vi.fn()
    const { client, server, detail } = setup()
    const perCall = vi.fn()
    const options = recordUpdateMutationOptions<Task, TaskUpdate>(client, {
      id: 1,
      detailKey,
      listsKey,
      update: server.update,
      name: (task) => task.name,
      onSuccess: (saved, change) => {
        seen.push(client.getQueryData<Task>(detailKey))
        onSuccess(saved, change)
      },
      onSettled,
    })
    const result = new MutationObserver(client, options).mutate({ status: 'todo' }, { onSuccess: perCall })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    server.requests[0].answer()
    await result

    expect(onSuccess).toHaveBeenCalledExactlyOnceWith(server.record, { status: 'todo' })
    expect(seen[0]).toEqual(server.record)
    expect(onSettled).toHaveBeenCalledExactlyOnceWith(server.record, null, { status: 'todo' })
    expect(perCall).not.toHaveBeenCalled()
    expect(detail()?.status).toBe('todo')
  })

  it('runs onError after the rollback and the toast, then onSettled', async () => {
    const order: string[] = []
    const onError = vi.fn<(error: AppError, change: unknown) => void>(() => void order.push('onError'))
    const onSettled = vi.fn(() => order.push('onSettled'))
    vi.mocked(toast.error).mockImplementation(() => order.push('toast') as never)
    const { server, save, detail } = setup({
      onError: (error, change) => {
        expect(detail()?.status).toBe('doing')
        onError(error, change)
      },
      onSettled,
    })
    const refusal: AppError = { kind: 'server', message: 'Database is down' }
    const saved = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    server.requests[0].refuse(refusal)
    await saved

    expect(onError).toHaveBeenCalledExactlyOnceWith(refusal, { status: 'done' })
    expect(onSettled).toHaveBeenCalledExactlyOnceWith(undefined, refusal, { status: 'done' })
    expect(order).toEqual(['toast', 'onError', 'onSettled'])
    vi.mocked(toast.error).mockReset()
  })

  it('hands a function change to the callbacks as given', async () => {
    const onSuccess = vi.fn()
    const { server, save } = setup({ onSuccess })
    const change = tick(0, true)
    const saved = save(change)
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    server.requests[0].answer()
    await saved
    expect(onSuccess).toHaveBeenCalledExactlyOnceWith(server.record, change)
  })
})

describe('refusalReason', () => {
  it('prefers the field error on a field the save sent', () => {
    const error: AppError = {
      kind: 'validation',
      message: 'Validation failed',
      fieldErrors: { name: ['Too long'], 'checklist.1.text': ['Required'] },
    }
    expect(refusalReason(error, { checklist: [] })).toBe('Required')
  })

  it('falls back to the first field error, then to the message', () => {
    expect(refusalReason({ kind: 'validation', message: 'Validation failed', fieldErrors: { name: ['Too long'] } }, {})).toBe(
      'Too long',
    )
    expect(refusalReason({ kind: 'validation', message: 'Only 3 at a time', fieldErrors: {} })).toBe('Only 3 at a time')
    expect(refusalReason({ kind: 'server', message: 'Database is down' })).toBe('Database is down')
  })
})

// The template's record route isn't keyed by id: going from one record to
// another re-renders the same hook (the same MutationObserver) with the
// other record's options. A save already out, or waiting its turn, stays
// with the record it was made on.
describe('useRecordUpdate when the screen changes record mid-save', () => {
  const otherKey = ['tasks', 'detail', 2] as const

  function switching() {
    const client = new QueryClient()
    const server = fakeServer(TASK)
    const sentTo: number[] = []
    const update = (id: number, body: TaskUpdate) => {
      sentTo.push(id)
      return server.update(id, body)
    }
    client.setQueryData(detailKey, structuredClone(TASK))
    client.setQueryData(otherKey, structuredClone(OTHER))
    const optionsFor = (id: number, key: readonly unknown[]) =>
      recordUpdateMutationOptions<Task, TaskUpdate>(client, {
        id,
        detailKey: key,
        listsKey,
        update,
        name: (task) => task.name,
      })
    const first = optionsFor(1, detailKey)
    const second = optionsFor(2, otherKey)
    const detail = () => client.getQueryData<Task>(detailKey)
    const other = () => client.getQueryData<Task>(otherKey)
    return { client, server, sentTo, first, second, detail, other }
  }

  it("a refusal that answers after the switch rolls back the first record, and leaves the second alone", async () => {
    const { client, server, first, second, detail, other } = switching()
    const control = new MutationObserver(client, first)
    const saved = control.mutate({ flagged: false }).catch(() => undefined)
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    expect(detail()?.flagged).toBe(false)

    control.setOptions(second)
    server.requests[0].refuse({ kind: 'server', message: 'Database is down' })
    await saved
    expect(detail()?.flagged).toBe(true)
    expect(other()).toEqual(OTHER)
    expect(toast.error).toHaveBeenCalledWith("Couldn't update Write the report: Database is down")
  })

  it("an answer after the switch writes the saved record to the first record's cache", async () => {
    const { client, server, first, second, detail, other } = switching()
    const control = new MutationObserver(client, first)
    const saved = control.mutate({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    control.setOptions(second)
    server.requests[0].answer()
    await saved
    expect(detail()).toEqual(server.record)
    expect(detail()?.flagged).toBe(false)
    expect(other()).toEqual(OTHER)
  })

  it('a save waiting its turn is still sent to the record it was made on', async () => {
    const { client, server, sentTo, first, second, detail, other } = switching()
    const firstSave = new MutationObserver(client, first).mutate(tick(0, true))
    const control = new MutationObserver(client, first)
    const waiting = control.mutate(tick(1, true))
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    control.setOptions(second)
    server.requests[0].answer()
    await firstSave
    await vi.waitFor(() => expect(server.requests).toHaveLength(2))
    expect(sentTo).toEqual([1, 1])
    expect(server.requests[1].body.checklist?.map((item) => item.done)).toEqual([true, true])

    server.requests[1].answer()
    await waiting
    expect(detail()).toEqual(server.record)
    expect(other()).toEqual(OTHER)
  })
})

describe('useRecordUpdate and a refetch of the detail that starts mid-save', () => {
  it("the saved record wins over a read that started before the save answered", async () => {
    const { client, server, save, detail } = setup()
    // The view's query; its read answers only when the test says.
    const reads: { record: Task; answer: () => void }[] = []
    const view = new QueryObserver(client, {
      queryKey: detailKey,
      queryFn: () => {
        const record = structuredClone(server.record)
        return new Promise<Task>((resolve) => reads.push({ record, answer: () => resolve(record) }))
      },
      staleTime: Infinity,
    })
    const unsubscribe = view.subscribe(() => undefined)

    const saved = save({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    // Something refetches the view (a window focus, another screen's
    // invalidation) while the save is out: it reads the record before it.
    void client.refetchQueries({ queryKey: detailKey })
    await vi.waitFor(() => expect(reads).toHaveLength(1))

    server.requests[0].answer()
    await saved
    reads[0].answer()
    await new Promise((done) => setTimeout(done, 0))
    expect(detail()).toEqual(server.record)
    expect(detail()?.status).toBe('done')
    unsubscribe()
  })
})

describe('afterRecordSaves', () => {
  // Resolves to true once settled, so a test can see it hasn't yet.
  function watch(promise: Promise<void>) {
    let landed = false
    void promise.then(() => (landed = true))
    return () => landed
  }
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

  it('resolves at once with no save of the record going', async () => {
    const { client } = setup()
    await expect(afterRecordSaves(client, detailKey)).resolves.toBeUndefined()
  })

  it('waits for the save in flight and every one waiting its turn behind it', async () => {
    const { server, save, client } = setup()
    const first = save({ status: 'todo' })
    const second = save({ flagged: false })
    const landed = watch(afterRecordSaves(client, detailKey))
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    server.requests[0].answer()
    await first
    await settle()
    expect(landed()).toBe(false)

    await vi.waitFor(() => expect(server.requests).toHaveLength(2))
    server.requests[1].answer()
    await second
    await vi.waitFor(() => expect(landed()).toBe(true))
  })

  it('resolves when the last save is refused', async () => {
    const { server, save, client } = setup({ toastOnError: false })
    const saved = save({ flagged: false })
    const landed = watch(afterRecordSaves(client, detailKey))
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    await settle()
    expect(landed()).toBe(false)

    server.requests[0].refuse({ kind: 'server', message: 'Database is down' })
    await saved
    await vi.waitFor(() => expect(landed()).toBe(true))
  })

  it("doesn't wait for another record's saves", async () => {
    const { client } = setup()
    const server = fakeServer(OTHER)
    const otherSave = new MutationObserver(
      client,
      recordUpdateMutationOptions<Task, TaskUpdate>(client, {
        id: 2,
        detailKey: ['tasks', 'detail', 2],
        listsKey,
        update: server.update,
        name: (task) => task.name,
      }),
    ).mutate({ status: 'done' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))

    await expect(afterRecordSaves(client, detailKey)).resolves.toBeUndefined()
    server.requests[0].answer()
    await otherSave
  })

  it("doesn't take a key that only starts like the record's for its own", async () => {
    // ['tasks', 'detail'] isn't record 1's detail key: nothing of its own to wait for.
    const { server, save, client } = setup()
    const saved = save({ status: 'todo' })
    await vi.waitFor(() => expect(server.requests).toHaveLength(1))
    await expect(afterRecordSaves(client, ['tasks', 'detail'])).resolves.toBeUndefined()
    server.requests[0].answer()
    await saved
  })
})
