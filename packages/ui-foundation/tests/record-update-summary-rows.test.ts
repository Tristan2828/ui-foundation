// useRecordUpdate where a list's rows are a summary of the record
// (`summaryRows`): a note with its text, listed by name with the line that
// matched. Run against a real QueryClient with a fake server whose answers
// the test releases, as tests/use-record-update.test.ts.
import { MutationObserver, QueryClient, QueryObserver } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { AppError, Page } from '../src/api/contracts'
import { recordUpdateMutationOptions, type RecordChange, type RecordUpdateOptions } from '../src/hooks/use-record-update'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))
const { toast } = await import('sonner')

type Note = { id: number; name: string; title: string; body: string; updatedAt: string }
type NoteRow = Omit<Note, 'body'> & { matchedLine: string | null }
type NoteUpdate = Partial<Pick<Note, 'name' | 'body'>> & { baseUpdatedAt?: string }

const detailKey = ['notes', 'detail', 1] as const
const listsKey = ['notes', 'list'] as const
const listKey = [...listsKey, { page: 1 }] as const
const NOTE: Note = { id: 1, name: '', title: 'Harbor walk', body: 'Harbor walk\nTake the ferry', updatedAt: 'v1' }
const ROW: NoteRow = { id: 1, name: '', title: 'Harbor walk', updatedAt: 'v1', matchedLine: 'Take the ferry' }
const OTHER: NoteRow = { id: 2, name: '', title: 'Bird list', updatedAt: 'v7', matchedLine: null }
const CONFLICT: AppError = { kind: 'conflict', message: 'Changed since' }

function setup({ detail = false, ...extra }: { detail?: boolean } & Partial<RecordUpdateOptions<Note, NoteUpdate, NoteRow>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  const requests: { body: NoteUpdate; answer: (note: Partial<Note>) => void; refuse: (error: AppError) => void }[] = []
  if (detail) client.setQueryData<Note>(detailKey, { ...NOTE })
  client.setQueryData<Page<NoteRow>>(listKey, { items: [{ ...ROW }, { ...OTHER }], total: 2, page: 1, pageSize: 25 })
  const options = recordUpdateMutationOptions<Note, NoteUpdate, NoteRow>(client, {
    id: 1,
    detailKey,
    listsKey,
    summaryRows: true,
    update: (_id, body) =>
      new Promise<Note>((resolve, reject) => {
        requests.push({ body, answer: (note) => resolve({ ...NOTE, ...note }), refuse: reject })
      }),
    name: (note) => note.title,
    withVersion: (update, note) => ({ ...update, baseUpdatedAt: note.updatedAt }),
    ...extra,
  })
  const save = (change: RecordChange<Note, NoteUpdate>) => new MutationObserver(client, options).mutate(change).catch((error: unknown) => error)
  const sent = (count: number) => vi.waitFor(() => expect(requests).toHaveLength(count))
  const row = () => client.getQueryData<Page<NoteRow>>(listKey)?.items[0]
  const shown = () => client.getQueryData<Note>(detailKey)
  // The note's own page, whose read answers only when the test says.
  const reads: ((note: Note) => void)[] = []
  const openNote = () => {
    const observer = new QueryObserver<Note>(client, { queryKey: detailKey, queryFn: () => new Promise<Note>((resolve) => reads.push(resolve)) })
    observer.subscribe(() => undefined)
    return observer
  }
  return { client, requests, save, sent, row, shown, reads, openNote }
}

beforeEach(() => {
  vi.mocked(toast.error).mockClear()
})

describe('useRecordUpdate with summaryRows', () => {
  it("a rename from a row sends the row's version, shows at once, and keeps the row a summary", async () => {
    const { client, requests, save, sent, row, shown } = setup()
    const saved = save({ name: 'Ferry day' })
    await sent(1)
    expect(requests[0].body).toEqual({ name: 'Ferry day', baseUpdatedAt: 'v1' })
    expect(row()).toEqual({ ...ROW, name: 'Ferry day' })

    requests[0].answer({ name: 'Ferry day', title: 'Ferry day', updatedAt: 'v2' })
    await saved
    // The fields a row has, from the saved note; its own line kept, no text.
    expect(row()).toEqual({ id: 1, name: 'Ferry day', title: 'Ferry day', updatedAt: 'v2', matchedLine: 'Take the ferry' })
    expect(client.getQueryData<Page<NoteRow>>(listKey)?.items[1]).toEqual(OTHER)
    // Never loaded, so still not there: a row isn't the note.
    expect(shown()).toBeUndefined()
  })

  it('a save of the text with the note loaded patches its row without the text', async () => {
    const { requests, save, sent, row, shown } = setup({ detail: true })
    const saved = save({ body: 'Boat day' })
    await sent(1)
    expect(shown()?.body).toBe('Boat day')
    expect(row()).toEqual(ROW)
    requests[0].answer({ body: 'Boat day', title: 'Boat day', updatedAt: 'v2' })
    await saved
    expect(shown()).toEqual({ ...NOTE, body: 'Boat day', title: 'Boat day', updatedAt: 'v2' })
    expect(row()).toEqual({ ...ROW, title: 'Boat day', updatedAt: 'v2' })
  })

  it('a burst from a row chains through the versions the server gave', async () => {
    const { requests, save, sent, row } = setup()
    const first = save({ name: 'A' })
    const second = save({ name: 'B' })
    await sent(1)
    requests[0].answer({ name: 'A', title: 'A', updatedAt: 'v2' })
    await first
    await sent(2)
    expect(row()?.name).toBe('B')
    expect(requests[1].body).toEqual({ name: 'B', baseUpdatedAt: 'v2' })
    requests[1].answer({ name: 'B', title: 'B', updatedAt: 'v3' })
    await second
    expect(row()).toEqual({ ...ROW, name: 'B', title: 'B', updatedAt: 'v3' })
  })

  it("a refusal puts the row back, and is named from the row", async () => {
    const { requests, save, sent, row } = setup()
    const saved = save({ name: 'x' })
    await sent(1)
    requests[0].refuse({ kind: 'validation', message: 'Validation failed', fieldErrors: { name: ['Too short'] } })
    await saved
    expect(row()).toEqual(ROW)
    expect(toast.error).toHaveBeenCalledWith("Couldn't update Harbor walk: Too short")
  })

  it('a change built from the record is refused with only a row cached, never built on the row', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { requests, save, row } = setup()
    const change = vi.fn((note: Note) => ({ body: `${note.body}!` }))
    expect(await save(change)).toMatchObject({ kind: 'server' })
    expect(change).not.toHaveBeenCalled()
    expect(requests).toHaveLength(0)
    expect(row()).toEqual(ROW)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('summary row'))
    warn.mockRestore()
  })

  it('a note read while a rename from its row is refused keeps its text', async () => {
    const { requests, save, sent, shown, reads, openNote } = setup()
    const saved = save({ name: 'Ferry day' })
    await sent(1)
    openNote()
    await vi.waitFor(() => expect(reads).toHaveLength(1))
    reads[0]({ ...NOTE })
    await vi.waitFor(() => expect(shown()).toEqual(NOTE))
    requests[0].refuse({ kind: 'server', message: 'Database is down' })
    await saved
    expect(shown()).toEqual(NOTE)
  })

  it('a conflict from a row takes the newer version from the refetched list', async () => {
    const { client, requests, save, sent, row } = setup({ toastOnError: false })
    const list = new QueryObserver<Page<NoteRow>>(client, {
      queryKey: listKey,
      queryFn: () => Promise.resolve({ items: [{ ...ROW, updatedAt: 'v5' }, OTHER], total: 2, page: 1, pageSize: 25 }),
    })
    list.subscribe(() => undefined)
    const saved = save({ name: 'Ferry day' })
    await sent(1)
    requests[0].refuse(CONFLICT)
    expect(await saved).toBe(CONFLICT)
    expect(row()?.updatedAt).toBe('v5')
    void save({ name: 'Ferry day' })
    await sent(2)
    expect(requests[1].body.baseUpdatedAt).toBe('v5')
  })
})

describe("useRecordUpdate during the detail's first load", () => {
  it("isn't cancelled by a save going out, and shows once it lands", async () => {
    const { requests, save, sent, reads, openNote } = setup()
    const view = openNote()
    await vi.waitFor(() => expect(reads).toHaveLength(1))
    const saved = save({ name: 'Ferry day' })
    await sent(1)
    reads[0]({ ...NOTE })
    await vi.waitFor(() => expect(view.getCurrentResult().data?.body).toBe(NOTE.body))
    requests[0].answer({ name: 'Ferry day', title: 'Ferry day', updatedAt: 'v2' })
    await saved
    expect(view.getCurrentResult().data).toEqual({ ...NOTE, name: 'Ferry day', title: 'Ferry day', updatedAt: 'v2' })
  })

  it('a save answered first gives the load its record, and the older read changes nothing', async () => {
    const { requests, save, sent, reads, openNote } = setup()
    const view = openNote()
    await vi.waitFor(() => expect(reads).toHaveLength(1))
    const saved = save({ name: 'Ferry day' })
    await sent(1)
    const answered = { ...NOTE, name: 'Ferry day', title: 'Ferry day', updatedAt: 'v2' }
    requests[0].answer(answered)
    await saved
    expect(view.getCurrentResult()).toMatchObject({ status: 'success', data: answered })
    reads[0]({ ...NOTE })
    await new Promise((done) => setTimeout(done, 0))
    expect(view.getCurrentResult().data).toEqual(answered)
  })
})
