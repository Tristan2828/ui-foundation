// entityQueries (src/hooks/entity-queries.ts) against a real QueryClient.
// No React: useQuery and useMutation hand back the options they were
// given, and each test runs those through a QueryObserver or a
// MutationObserver, which is what the hooks wrap. useRecordUpdate is
// replaced by a spy, so the field saves are checked by the options they
// pass it.
import { MutationObserver, QueryClient, QueryObserver, type QueryKey } from '@tanstack/react-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Page, QuerySpec } from '../src/api/contracts'
import type { RecordUpdateOptions } from '../src/hooks/use-record-update'

let client: QueryClient

vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQuery: (options: unknown) => options,
  useMutation: (options: unknown) => options,
  useQueryClient: () => client,
}))
vi.mock('../src/hooks/use-record-update', () => ({ useRecordUpdate: vi.fn((options: unknown) => options) }))

const { keepPreviousData } = await import('@tanstack/react-query')
const { useRecordUpdate } = await import('../src/hooks/use-record-update')
const { entityQueries } = await import('../src/hooks/entity-queries')

// With useQuery mocked, a read hook returns the options it was given.
type ReadOptions = { queryKey: QueryKey; placeholderData?: unknown; enabled?: boolean }
const optionsOf = (result: unknown) => result as ReadOptions

type Thing = { id: number; name: string; updatedAt: string }
type ThingCreate = { name: string }
type ThingUpdate = { name?: string; baseUpdatedAt?: string }

const QUERY: QuerySpec = { page: 1, pageSize: 20 }
const ONE: Thing = { id: 1, name: 'Desk lamp', updatedAt: '2026-12-01T00:00:00Z' }
const NEW: Thing = { id: 7, name: 'Bookshelf', updatedAt: '2026-12-02T00:00:00Z' }

function makeGateway() {
  return {
    list: vi.fn(async (query: QuerySpec): Promise<Page<Thing>> => ({ items: [ONE], total: 1, page: query.page, pageSize: query.pageSize })),
    get: vi.fn(async (id: number): Promise<Thing> => ({ ...ONE, id })),
    create: vi.fn(async (input: ThingCreate): Promise<Thing> => ({ ...NEW, ...input })),
    update: vi.fn(async (id: number, input: ThingUpdate): Promise<Thing> => ({ ...ONE, id, ...input })),
    remove: vi.fn(async (): Promise<void> => {}),
    restore: vi.fn(async (id: number): Promise<Thing> => ({ ...ONE, id })),
  }
}

const withVersion = (update: ThingUpdate, thing: Thing): ThingUpdate => ({ ...update, baseUpdatedAt: thing.updatedAt })

function makeThings(gateway = makeGateway()) {
  return { gateway, things: entityQueries({ key: 'things', gateway, name: (thing) => thing.name, withVersion }) }
}

// A query the cache holds, so a test can see it invalidated or removed.
function seed(key: QueryKey, data: unknown) {
  client.setQueryData(key, data)
}
// The options the field save handed useRecordUpdate.
const savedWith = () => vi.mocked(useRecordUpdate).mock.calls[0]![0] as unknown as RecordUpdateOptions<Thing, ThingUpdate>
const isInvalidated = (key: QueryKey) => client.getQueryState(key)?.isInvalidated ?? false

async function run<TData, TVariables>(options: unknown, variables: TVariables): Promise<TData> {
  const observer = new MutationObserver<TData, Error, TVariables>(client, options as never)
  return observer.mutate(variables)
}

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  vi.mocked(useRecordUpdate).mockClear()
})

describe('entityQueries keys', () => {
  it('are [key], [key, list, query] and [key, detail, id]', () => {
    const { things } = makeThings()
    expect(things.keys.all).toEqual(['things'])
    expect(things.keys.list(QUERY)).toEqual(['things', 'list', QUERY])
    expect(things.keys.detail(3)).toEqual(['things', 'detail', 3])
  })

  it('are what useList and useOne query', () => {
    const { things } = makeThings()
    expect(optionsOf(things.useList(QUERY)).queryKey).toEqual(['things', 'list', QUERY])
    expect(optionsOf(things.useOne(3)).queryKey).toEqual(['things', 'detail', 3])
  })
})

describe('entityQueries reads', () => {
  it('useList pages through the gateway and keeps the previous page while the next loads', async () => {
    const { gateway, things } = makeThings()
    const options = optionsOf(things.useList(QUERY))
    expect(options.placeholderData).toBe(keepPreviousData)
    const observer = new QueryObserver<Page<Thing>>(client, options as never)
    const unsubscribe = observer.subscribe(() => {})
    await vi.waitFor(() => expect(observer.getCurrentResult().data).toEqual({ items: [ONE], total: 1, page: 1, pageSize: 20 }))
    expect(gateway.list).toHaveBeenCalledWith(QUERY)

    // The next page: while it loads, the first page's rows are still the data.
    let release: () => void = () => {}
    gateway.list.mockImplementationOnce(
      (query) => new Promise((resolve) => (release = () => resolve({ items: [NEW], total: 2, page: query.page, pageSize: query.pageSize }))),
    )
    observer.setOptions(things.useList({ page: 2, pageSize: 20 }) as never)
    const pending = observer.getCurrentResult()
    expect(pending.isPlaceholderData).toBe(true)
    expect(pending.data?.items).toEqual([ONE])
    release()
    await vi.waitFor(() => expect(observer.getCurrentResult().data?.items).toEqual([NEW]))
    unsubscribe()
  })

  it('useOne gets one record, and enabled: false holds the request', async () => {
    const { gateway, things } = makeThings()
    expect(optionsOf(things.useOne(4, { enabled: false })).enabled).toBe(false)
    const options = optionsOf(things.useOne(4))
    expect(options.enabled).toBe(true)
    const data = await client.fetchQuery(options as never)
    expect(gateway.get).toHaveBeenCalledWith(4)
    expect(data).toEqual({ ...ONE, id: 4 })
  })
})

describe('entityQueries mutations', () => {
  it('create seeds the new record into its detail and invalidates every query of the entity', async () => {
    const { gateway, things } = makeThings()
    seed(['things', 'list', QUERY], { items: [ONE], total: 1 })
    seed(['things', 'detail', 1], ONE)
    seed(['others', 'list', QUERY], { items: [], total: 0 })
    const saved = await run<Thing, ThingCreate>(things.useCreate(), { name: 'Bookshelf' })
    expect(gateway.create).toHaveBeenCalledWith({ name: 'Bookshelf' })
    expect(client.getQueryData(['things', 'detail', 7])).toEqual(saved)
    expect(isInvalidated(['things', 'list', QUERY])).toBe(true)
    expect(isInvalidated(['things', 'detail', 1])).toBe(true)
    expect(isInvalidated(['others', 'list', QUERY])).toBe(false)
  })

  it('restore seeds the restored record into its detail and invalidates every query of the entity', async () => {
    const { gateway, things } = makeThings()
    seed(['things', 'list', QUERY], { items: [], total: 0 })
    await run<Thing, number>(things.useRestore(), 1)
    expect(gateway.restore).toHaveBeenCalledWith(1)
    expect(client.getQueryData(['things', 'detail', 1])).toEqual(ONE)
    expect(isInvalidated(['things', 'list', QUERY])).toBe(true)
  })

  it('delete drops the record\'s detail rather than refetching it, and invalidates the rest', async () => {
    const { gateway, things } = makeThings()
    seed(['things', 'list', QUERY], { items: [ONE], total: 1 })
    seed(['things', 'detail', 1], ONE)
    seed(['things', 'detail', 2], { ...ONE, id: 2 })
    await run<void, number>(things.useDelete(), 1)
    expect(gateway.remove).toHaveBeenCalledWith(1)
    expect(client.getQueryState(['things', 'detail', 1])).toBeUndefined()
    expect(isInvalidated(['things', 'list', QUERY])).toBe(true)
    expect(isInvalidated(['things', 'detail', 2])).toBe(true)
  })

  it('a refused write changes no cache', async () => {
    const { gateway, things } = makeThings()
    seed(['things', 'list', QUERY], { items: [ONE], total: 1 })
    gateway.create.mockRejectedValueOnce({ kind: 'validation', message: 'Name is required.' })
    await expect(run<Thing, ThingCreate>(things.useCreate(), { name: '' })).rejects.toMatchObject({ kind: 'validation' })
    expect(isInvalidated(['things', 'list', QUERY])).toBe(false)
  })
})

describe('entityQueries alsoInvalidates', () => {
  const HUB = ['hub', 'things'] as const
  const GROUPS = ['groups', 'list'] as const
  function makeLinked(gateway = makeGateway()) {
    return { gateway, things: entityQueries({ key: 'things', gateway, name: (thing) => thing.name, alsoInvalidates: [HUB, GROUPS] }) }
  }
  function seedOthers() {
    seed([...HUB, 'summary'], { count: 1 })
    seed([...GROUPS, QUERY], { items: [], total: 0 })
    seed(['unrelated'], 1)
  }
  const othersInvalidated = () => [isInvalidated([...HUB, 'summary']), isInvalidated([...GROUPS, QUERY]), isInvalidated(['unrelated'])]

  it.each([
    ['create', (things: ReturnType<typeof makeLinked>['things']) => run(things.useCreate(), { name: 'Bookshelf' })],
    ['delete', (things: ReturnType<typeof makeLinked>['things']) => run(things.useDelete(), 1)],
    ['restore', (things: ReturnType<typeof makeLinked>['things']) => run(things.useRestore(), 1)],
  ])('%s invalidates each extra key as well as the entity\'s', async (_name, write) => {
    const { things } = makeLinked()
    seed(['things', 'list', QUERY], { items: [ONE], total: 1 })
    seedOthers()
    await write(things)
    expect(isInvalidated(['things', 'list', QUERY])).toBe(true)
    expect(othersInvalidated()).toEqual([true, true, false])
  })

  it('a refused write invalidates none of them', async () => {
    const { gateway, things } = makeLinked()
    seedOthers()
    gateway.create.mockRejectedValueOnce({ kind: 'validation', message: 'Name is required.' })
    await expect(run(things.useCreate(), { name: '' })).rejects.toMatchObject({ kind: 'validation' })
    expect(othersInvalidated()).toEqual([false, false, false])
  })

  it.each([['useSaveField'], ['useEditField']] as const)('%s invalidates each extra key once the save is accepted', async (hook) => {
    const { things } = makeLinked()
    seedOthers()
    things[hook](1)
    const options = savedWith()
    expect(othersInvalidated()).toEqual([false, false, false])
    await options.onSuccess!(ONE, { name: 'x' })
    expect(othersInvalidated()).toEqual([true, true, false])
  })

  it('without it, a field save passes no onSuccess', () => {
    const { things } = makeThings()
    things.useSaveField(1)
    expect(savedWith()).not.toHaveProperty('onSuccess')
  })
})

describe('entityQueries field saves', () => {
  it('useSaveField is useRecordUpdate, optimistic with a toast, on the entity\'s keys', async () => {
    const { gateway, things } = makeThings()
    things.useSaveField(1)
    const options = savedWith()
    expect(options).toMatchObject({ id: 1, detailKey: ['things', 'detail', 1], listsKey: ['things', 'list'] })
    expect(options).not.toHaveProperty('optimistic')
    expect(options).not.toHaveProperty('toastOnError')
    expect(options.name(ONE)).toBe('Desk lamp')
    expect(options.withVersion!({ name: 'x' }, ONE)).toEqual({ name: 'x', baseUpdatedAt: ONE.updatedAt })
    await options.update(1, { name: 'x' })
    expect(gateway.update).toHaveBeenCalledWith(1, { name: 'x' })
  })

  it('useEditField is the same save, not optimistic and with no toast', () => {
    const { things } = makeThings()
    things.useEditField(2)
    const options = savedWith()
    expect(options).toMatchObject({
      id: 2,
      detailKey: ['things', 'detail', 2],
      listsKey: ['things', 'list'],
      optimistic: false,
      toastOnError: false,
    })
    expect(options.withVersion).toBe(withVersion)
  })

  it('summaryRows reaches the save, and is absent without it', () => {
    const gateway = makeGateway()
    entityQueries({ key: 'things', gateway, summaryRows: true, name: (thing) => thing.name }).useSaveField(1)
    expect(savedWith().summaryRows).toBe(true)
    vi.mocked(useRecordUpdate).mockClear()
    makeThings().things.useSaveField(1)
    expect(savedWith()).not.toHaveProperty('summaryRows')
  })

  it('without withVersion, no version is added', () => {
    const gateway = makeGateway()
    const things = entityQueries({ key: 'things', gateway, name: (thing) => thing.name })
    things.useSaveField(1)
    expect(savedWith().withVersion).toBeUndefined()
  })
})

describe('entityQueries hooks follow the gateway', () => {
  it('a read-only gateway gives only the keys and the two read hooks', () => {
    const { list, get } = makeGateway()
    const things = entityQueries({ key: 'things', gateway: { list, get }, name: (thing) => thing.name })
    expect(Object.keys(things).sort()).toEqual(['keys', 'useList', 'useOne'])
  })

  it('each write adds its own hooks', () => {
    const { list, get, create, update, remove, restore } = makeGateway()
    const keysFor = (gateway: object) =>
      Object.keys(entityQueries({ key: 'things', gateway: { list, get, ...gateway }, name: () => '' })).filter(
        (name) => !['keys', 'useList', 'useOne'].includes(name),
      )
    expect(keysFor({ create })).toEqual(['useCreate'])
    expect(keysFor({ remove })).toEqual(['useDelete'])
    expect(keysFor({ restore })).toEqual(['useRestore'])
    expect(keysFor({ update })).toEqual(['useSaveField', 'useEditField'])
  })
})
