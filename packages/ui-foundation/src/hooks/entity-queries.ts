// The query hooks for an entity of the standard shape
// (docs/foundation/add-an-entity.md step 6): its list and one record, and
// a mutation hook for each write its gateway has. Each hook is the one an
// app's hooks file used to write by hand, with the same query keys and
// the same cache handling. The gateway's functions are passed in, so this
// module makes no request and imports nothing from the gateway entry; the
// app's hooks file calls it with its own gateway module's functions and
// exports each hook under the name its routes already import.
//
// The record, create and update types are read from the gateway's
// functions, and a mutation hook exists only when its function is given:
// a read-only entity has no `useCreate` to call by mistake.
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseMutationOptions,
  type UseMutationResult,
  type UseQueryOptions,
  type UseQueryResult,
} from '@tanstack/react-query'
import type { AppError, Page, QuerySpec } from '@/api/contracts'
import { useRecordUpdate, type RecordUpdateOptions } from '@/hooks/use-record-update'

type RecordId = string | number
type AnyRecord = { id: RecordId }

/**
 * The gateway functions `entityQueries` takes. `list` and `get` are
 * required; each write is optional, and its hook exists only when it is
 * given. The template's `entityGateway` result fits as it is.
 */
export type EntityQueriesGateway = {
  list(query: QuerySpec): Promise<Page<AnyRecord>>
  get(id: never): Promise<AnyRecord>
  create?(input: never): Promise<AnyRecord>
  update?(id: never, input: never): Promise<AnyRecord>
  remove?(id: never): Promise<void>
  restore?(id: never): Promise<AnyRecord>
}

/** The record type a gateway's `get` resolves with. */
export type EntityRecordOf<G> = G extends { get(id: never): Promise<infer R extends AnyRecord> } ? R : never
/** The type of a list's rows: what a gateway's `list` pages, the record or a summary of it. */
export type EntityRowOf<G> = G extends { list(query: QuerySpec): Promise<Page<infer R extends AnyRecord>> } ? R : never
type IdOf<G> = EntityRecordOf<G> extends { id: infer I } ? I : never
type CreateOf<G> = G extends { create(input: infer C): Promise<unknown> } ? C : never
type UpdateOf<G> = G extends { update(id: never, input: infer U): Promise<unknown> } ? U : never

/** The entity's query keys. Every key starts with `all`, so invalidating `all` refreshes them all. */
export type EntityQueryKeys<TId> = {
  /** `[key]`: every query of the entity. */
  all: readonly [string]
  /** `[key, 'list', query]`: one list page. */
  list(query: QuerySpec): readonly [string, 'list', QuerySpec]
  /** `[key, 'detail', id]`: one record, the query its view reads. */
  detail(id: TId): readonly [string, 'detail', TId]
}

// Every field a summary shares with the record holds the record's value, so
// a save can put the saved record's in a row.
type SharesFields<TSummary, TRecord> =
  Pick<TRecord, keyof TRecord & keyof TSummary> extends Pick<TSummary, keyof TRecord & keyof TSummary> ? true : never

/** The options `entityQueries` takes. */
export type EntityQueriesOptions<G extends EntityQueriesGateway> = EntityQueriesBaseOptions<G> &
  ([EntityRowOf<G>] extends [EntityRecordOf<G>]
    ? { summaryRows?: boolean }
    : {
        /**
         * The list pages a summary of the record, not the record: required
         * when `list` and `get` differ, and a field both have must be the
         * same type in both. `useList` is typed by the row. A save from a
         * row sends the row's version, and puts in a list's rows only the
         * fields a row has (docs/foundation/add-an-entity.md "A list of
         * summaries").
         */
        summaryRows: SharesFields<EntityRowOf<G>, EntityRecordOf<G>>
      })

type EntityQueriesBaseOptions<G extends EntityQueriesGateway> = {
  /** The query keys' root: 'widgets'. Keys are `[key, 'list', query]` and `[key, 'detail', id]`. */
  key: string
  /**
   * The gateway's functions, from the app's gateway module: `list` and
   * `get`, and `create`, `update`, `remove` and `restore` when the entity
   * has them. The record type is `get`'s; `list` pages the same type, or
   * a summary of it (`summaryRows`).
   */
  gateway: G
  /** What `useSaveField`'s refusal toast calls the record: "Couldn't update <name>: <reason>". */
  name: (record: EntityRecordOf<G> | EntityRowOf<G>) => string
  /**
   * Saves that don't overwrite: adds the version the change was built on
   * (`(update, widget) => ({ ...update, baseUpdatedAt: widget.updatedAt })`).
   * Leave it out for an entity without a version
   * (docs/foundation/add-an-entity.md "Saves that don't overwrite").
   */
  withVersion?: (update: UpdateOf<G>, record: EntityRecordOf<G> | EntityRowOf<G>) => UpdateOf<G>
  /**
   * Other queries a write changes: a hub's `['hub', 'widgets']`, or a
   * related list that shows these records. Each is invalidated (a prefix,
   * as `invalidateQueries` matches) after every accepted create, delete,
   * restore and field save, besides the entity's own keys.
   */
  alsoInvalidates?: readonly QueryKey[]
}

type ReadHooks<G> = {
  keys: EntityQueryKeys<IdOf<G>>
  /**
   * One list page. The previous page's rows stay on screen while a new
   * page, sort or filter loads, so the skeleton shows only on the first
   * load.
   */
  useList(query: QuerySpec): UseQueryResult<Page<EntityRowOf<G>>, AppError>
  /** One record, by id. `enabled: false` holds the request (a route that has no id yet). */
  useOne(id: IdOf<G>, options?: { enabled?: boolean }): UseQueryResult<EntityRecordOf<G>, AppError>
}

type CreateHook<G> = {
  /** Creates a record. The saved record goes into its detail cache, and every query of the entity refetches. */
  useCreate(): UseMutationResult<EntityRecordOf<G>, AppError, CreateOf<G>>
}

type DeleteHook<G> = {
  /** Deletes a record. Its detail query is dropped, not refetched, and every other query refetches. */
  useDelete(): UseMutationResult<void, AppError, IdOf<G>>
}

type RestoreHook<G> = {
  /** Restores a deleted record (an undo). It goes back into its detail cache, and every query refetches. */
  useRestore(): UseMutationResult<EntityRecordOf<G>, AppError, IdOf<G>>
}

type SaveHooks<G> = {
  /**
   * One record's fields saved without the form (a quick action, a switch
   * in a row): `useRecordUpdate`, optimistic in the detail and every list
   * page, with a toast when it's refused. Call it once per control.
   */
  useSaveField(id: IdOf<G>): ReturnType<typeof useRecordUpdate<EntityRecordOf<G>, UpdateOf<G> & Partial<EntityRecordOf<G>>>>
  /**
   * One field edited in place: the same save, not optimistic and with no
   * toast, so a refusal comes back to the field (`mutateAsync` rejects).
   */
  useEditField(id: IdOf<G>): ReturnType<typeof useRecordUpdate<EntityRecordOf<G>, UpdateOf<G> & Partial<EntityRecordOf<G>>>>
}

/** What `entityQueries` returns: the keys, the two read hooks, and a hook for each write the gateway has. */
export type EntityQueries<G extends EntityQueriesGateway> = ReadHooks<G> &
  (G extends { create(input: never): Promise<unknown> } ? CreateHook<G> : unknown) &
  (G extends { remove(id: never): Promise<void> } ? DeleteHook<G> : unknown) &
  (G extends { restore(id: never): Promise<unknown> } ? RestoreHook<G> : unknown) &
  (G extends { update(id: never, input: never): Promise<unknown> } ? SaveHooks<G> : unknown)

// The untyped view the implementation works with: the types above say
// which of these exist for a given gateway.
type Rec = AnyRecord
type LooseGateway = {
  list(query: QuerySpec): Promise<Page<Rec>>
  get(id: RecordId): Promise<Rec>
  create?(input: unknown): Promise<Rec>
  update?(id: RecordId, input: Partial<Rec>): Promise<Rec>
  remove?(id: RecordId): Promise<void>
  restore?(id: RecordId): Promise<Rec>
}

// The query and mutation options behind each hook.
function entityQueryParts(options: {
  key: string
  gateway: LooseGateway
  name: (record: Rec) => string
  withVersion?: (update: Partial<Rec>, record: Rec) => Partial<Rec>
  alsoInvalidates?: readonly QueryKey[]
  summaryRows?: boolean
}) {
  const { key, gateway, name, withVersion, alsoInvalidates = [], summaryRows } = options
  const all = [key] as const
  const keys = {
    all,
    list: (query: QuerySpec) => [key, 'list', query] as const,
    detail: (id: RecordId) => [key, 'detail', id] as const,
  }
  const listsKey = [key, 'list'] as const

  // The other queries an accepted write changes, as the app named them.
  const invalidateOthers = (queryClient: QueryClient) => {
    for (const queryKey of alsoInvalidates) void queryClient.invalidateQueries({ queryKey })
  }
  const invalidateAll = (queryClient: QueryClient) => {
    void queryClient.invalidateQueries({ queryKey: all })
    invalidateOthers(queryClient)
  }

  const list = (query: QuerySpec): UseQueryOptions<Page<Rec>, AppError> => ({
    queryKey: keys.list(query),
    queryFn: () => gateway.list(query),
    // Keeps the previous page's rows on screen while a new page, sort or
    // filter loads, instead of flashing the skeleton on every change: the
    // skeleton is for the true first load.
    placeholderData: keepPreviousData,
  })

  const one = (id: RecordId, enabled = true): UseQueryOptions<Rec, AppError> => ({
    queryKey: keys.detail(id),
    queryFn: () => gateway.get(id),
    enabled,
  })

  // Create and restore both land on the record's view, so the saved record
  // goes straight into its detail cache: the view shows what was saved at
  // once, rather than an older copy until a refetch lands.
  const seedDetail = (queryClient: QueryClient, record: Rec) => {
    queryClient.setQueryData(keys.detail(record.id), record)
    invalidateAll(queryClient)
  }

  const create = (queryClient: QueryClient, write: (input: unknown) => Promise<Rec>): UseMutationOptions<Rec, AppError, unknown> => ({
    mutationFn: (input) => write(input),
    onSuccess: (record) => seedDetail(queryClient, record),
  })

  const remove = (queryClient: QueryClient, write: (id: RecordId) => Promise<void>): UseMutationOptions<void, AppError, RecordId> => ({
    mutationFn: (id) => write(id),
    onSuccess: (_result, id) => {
      // Dropped, not refetched: the view still on screen would otherwise
      // fetch the deleted record and flash "Not found" while it leaves.
      queryClient.removeQueries({ queryKey: keys.detail(id) })
      invalidateAll(queryClient)
    },
  })

  const restore = (queryClient: QueryClient, write: (id: RecordId) => Promise<Rec>): UseMutationOptions<Rec, AppError, RecordId> => ({
    mutationFn: (id) => write(id),
    onSuccess: (record) => seedDetail(queryClient, record),
  })

  const save = (
    queryClient: QueryClient,
    id: RecordId,
    update: (id: RecordId, input: Partial<Rec>) => Promise<Rec>,
    editInPlace: boolean,
  ): RecordUpdateOptions<Rec, Partial<Rec>> => ({
    id,
    detailKey: keys.detail(id),
    listsKey,
    ...(summaryRows ? { summaryRows } : {}),
    update,
    name,
    withVersion,
    // useRecordUpdate refreshes the detail and the lists itself.
    ...(alsoInvalidates.length > 0 ? { onSuccess: () => invalidateOthers(queryClient) } : {}),
    // Editing in place: the value changes only once the server agrees, and
    // a refusal comes back to the field instead of a toast.
    ...(editInPlace ? { optimistic: false, toastOnError: false } : {}),
  })

  return { keys, list, one, create, remove, restore, save }
}

/**
 * The query hooks for one entity of the standard shape, from its gateway
 * functions. An app's hooks file calls it and exports each hook under the
 * name its routes already import:
 *
 * ```ts
 * const widgets = entityQueries({
 *   key: 'widgets',
 *   gateway: { list: listWidgets, get: getWidget, create: createWidget, update: updateWidget, remove: deleteWidget, restore: restoreWidget },
 *   name: (widget) => widget.name,
 *   withVersion,
 * })
 * export const useWidgetsQuery = widgets.useList
 * export const useCreateWidgetMutation = widgets.useCreate
 * ```
 *
 * Keys are `[key, 'list', query]` and `[key, 'detail', id]`; `RelatedTable`,
 * `useRecordUpdate` and an app's own invalidations rely on that shape.
 * `useList` keeps the previous page while the next loads. Create and
 * restore put the returned record in its detail cache, delete drops it,
 * and every mutation invalidates `[key]`, and each of `alsoInvalidates`
 * once it is accepted (field saves too). `useSaveField` and
 * `useEditField` are `useRecordUpdate` (optimistic with a toast, and in
 * place without either), with `name` for the toast and `withVersion` for
 * the version check.
 *
 * The types come from the gateway: the record from `get`, the create and
 * update bodies from `create` and `update`. A list whose rows are a
 * summary of the record says so with `summaryRows: true`, and `useList` is
 * typed by the row. A mutation hook exists only
 * when its function is given (`useCreate` with `create`, `useDelete` with
 * `remove`, `useRestore` with `restore`, the two field saves with
 * `update`). A request that isn't one of these (a search, a by-ids lookup)
 * keeps a hand-written hook beside the call, using `keys` so its
 * invalidations match. An entity that doesn't fit (records not keyed by
 * `id`, a list that isn't a `Page`) keeps a hand-written hooks file.
 */
export function entityQueries<G extends EntityQueriesGateway>(options: EntityQueriesOptions<G>): EntityQueries<G> {
  // The public types are checked at the call; inside, one loose shape.
  const gateway = options.gateway as unknown as LooseGateway
  const parts = entityQueryParts({
    key: options.key,
    gateway,
    name: options.name as (record: Rec) => string,
    withVersion: options.withVersion as ((update: Partial<Rec>, record: Rec) => Partial<Rec>) | undefined,
    alsoInvalidates: options.alsoInvalidates,
    summaryRows: options.summaryRows,
  })

  function useList(query: QuerySpec) {
    return useQuery(parts.list(query))
  }
  function useOne(id: RecordId, queryOptions?: { enabled?: boolean }) {
    return useQuery(parts.one(id, queryOptions?.enabled ?? true))
  }
  const hooks: Record<string, unknown> = { keys: parts.keys, useList, useOne }

  const { create, update, remove, restore } = gateway
  if (create) {
    hooks.useCreate = function useCreate() {
      return useMutation(parts.create(useQueryClient(), create))
    }
  }
  if (remove) {
    hooks.useDelete = function useDelete() {
      return useMutation(parts.remove(useQueryClient(), remove))
    }
  }
  if (restore) {
    hooks.useRestore = function useRestore() {
      return useMutation(parts.restore(useQueryClient(), restore))
    }
  }
  if (update) {
    hooks.useSaveField = function useSaveField(id: RecordId) {
      return useRecordUpdate(parts.save(useQueryClient(), id, update, false))
    }
    hooks.useEditField = function useEditField(id: RecordId) {
      return useRecordUpdate(parts.save(useQueryClient(), id, update, true))
    }
  }
  // The conditional return type can't be narrowed from which functions
  // were given; each hook is present exactly when its type says so.
  return hooks as EntityQueries<G>
}
