// One record's fields saved on their own, straight from the screen showing
// them (a quick action on the view, a switch in a table row), instead of
// through the form. A PATCH of what changed, optimistic everywhere the
// record is cached: its detail query (what the view shows) and every list
// page holding it. The piece any save-without-the-form reuses.
//
// - **Shown at once.** The change is applied to the cached record before
//   the request goes out, so the screen moves when the user does.
// - **The server's record wins.** When the save answers, the cache takes
//   the record the server returned, not the one sent, so a server-side
//   effect (a computed field, a flag one change clears) shows at once.
// - **Rapid changes don't lose each other.** Saves of one record run one
//   at a time (a TanStack mutation scope per record), and each request is
//   built when it is sent, from the server's latest record. Ticking two
//   checklist items quickly sends the whole list twice, and the second
//   request already holds the first tick. A change can be a function of
//   the record for exactly this: `(record) => ({ checklist: ... })`.
// - **A refusal rolls back only itself.** The cache goes back to the
//   server's latest record with every change still waiting re-applied on
//   top, and a toast gives the server's reason (the field's 422 message,
//   or the AppError's).
// - **The lists refetch once the last save settles**, so a filter on the
//   field drops the row once the server agrees.
// - **A record in neither cache** (the screen holds it in a query of its
//   own) still saves an object change, shown once that query refetches; a
//   function change has nothing to build on and is refused like any other
//   refusal. Both warn in the console, naming the keys searched.
//
// - **A version check, when the record has one** (`withVersion`). Each
//   request carries the version of the record it was built on (its
//   `updatedAt`), and the server answers 409 when another writer saved
//   since: nothing is written, the record is fetched again so the screen
//   shows what the other writer saved, and once it's cached the save
//   rejects with an AppError of kind `conflict`. A "Keep Mine" pressed the
//   moment the conflict shows is built on that newer version, even with
//   other saves of the record still waiting: those were made on the version
//   refused, so they are sent on it and the server decides. Without
//   `withVersion` nothing is sent and nothing is checked.
// - **A save stays with its record.** Each record's saves have their own
//   mutation key, so a screen that changes record (the same route, a new
//   id) leaves a save in flight or waiting with the record it was made on:
//   it is sent there, and its answer or refusal lands there.
// - **The saved record isn't overwritten by an older read.** A refetch of
//   the detail that started while the save was out is cancelled before the
//   saved record is written.
//
// Editing in place uses the same save with `optimistic: false` and
// `toastOnError: false`: nothing changes on screen until the server
// agrees, and a refusal comes back to the field (`mutateAsync` rejects)
// instead of a toast.
//
// A follow-up the save needs once the server answers (refetching a
// summary or a related list) goes in the hook's own `onSuccess`,
// `onError` or `onSettled`, not `mutate(change, { onSuccess })`: TanStack
// runs a `mutate()` callback only while the calling component is still
// mounted, so a popover closed mid-save would skip it. These run on the
// mutation, after the package's own cache work, either way.
import {
  hashKey,
  useMutation,
  useQueryClient,
  type MutationOptions,
  type QueryClient,
  type QueryKey,
} from '@tanstack/react-query'
import { toast } from 'sonner'
import type { AppError, Page } from '@/api/contracts'
import { refusalReason } from '@/lib/refusal'
import { isLeftBehind } from '@/lib/sign-in-hold'

type RecordId = string | number

/**
 * What one save changes: the fields to send (`{ status: 'done' }`), or a
 * function building them from the record (`(task) => ({ checklist: ... })`).
 * Use the function when the new value depends on the current one, like a
 * whole list with one item changed: it is applied to the record on screen
 * at once, and again to the server's latest record when the request is
 * sent, so a change made while another is saving builds on it.
 */
export type RecordChange<TRecord, TUpdate> = TUpdate | ((record: TRecord) => TUpdate)

export type RecordUpdateOptions<TRecord extends { id: RecordId }, TUpdate extends Partial<TRecord>> = {
  /** The record's id: list items with this id are the ones updated. */
  id: TRecord['id']
  /** The record's detail query key, the one its view reads. */
  detailKey: QueryKey
  /** The prefix every list query of the entity starts with; each holds a `Page<TRecord>`. */
  listsKey: QueryKey
  /** The gateway's PATCH: sends `update`, resolves with the saved record, rejects with an `AppError`. */
  update: (id: TRecord['id'], update: TUpdate) => Promise<TRecord>
  /**
   * Adds the version the change was built on to what's sent, when the
   * record has one: `(update, widget) => ({ ...update, baseUpdatedAt:
   * widget.updatedAt })`. `record` is the server's latest record this tab
   * knows (in a burst of saves, the one the previous save returned), so a
   * save never conflicts with this tab's own. The server answers 409 when
   * the record's version is no longer that one (AppError kind `conflict`):
   * the record is refetched, and nothing was written. Leave it out and no
   * version is sent (docs/foundation/add-an-entity.md "Saves that don't
   * overwrite").
   */
  withVersion?: (update: TUpdate, record: TRecord) => TUpdate
  /** What a refusal's toast calls the record: "Couldn't update <name>: <reason>". */
  name: (record: TRecord) => string
  /**
   * Show the change before the server answers (default `true`, a quick
   * action). `false` for editing in place: the value shows as saved only
   * once it is, and until then the field holds it.
   */
  optimistic?: boolean
  /**
   * Toast a refusal (default `true`). `false` when the control shows the
   * reason itself (editing in place): `mutateAsync` rejects with the
   * `AppError`, and `refusalReason` words it.
   */
  toastOnError?: boolean
  /**
   * After a save the server accepted, once the caches hold its record:
   * a refresh the save always needs (another query it changes). Runs
   * even when the calling component has unmounted, unlike a `mutate()`
   * callback; keep per-call effects (navigate, a toast) on `mutate()`.
   */
  onSuccess?: (saved: TRecord, change: RecordChange<TRecord, TUpdate>) => unknown
  /** After a refused save, once it has rolled back (and toasted, unless `toastOnError: false`). */
  onError?: (error: AppError, change: RecordChange<TRecord, TUpdate>) => unknown
  /** After every save, accepted or refused, following `onSuccess` or `onError`. */
  onSettled?: (saved: TRecord | undefined, error: AppError | null, change: RecordChange<TRecord, TUpdate>) => unknown
}

// Not optimistic: waits its turn and is sent the same way, but isn't shown.
// `base`: the record a change waiting when another save of the record hit
// a conflict is sent on, the version it was made on rather than the newer
// one, so it can't overwrite the other writer unseen.
// `atOnce`: sent with `sendNow`, not waiting its turn. `sent`: its request
// has gone. `overtaken`: sent before a `sendNow` save the server has since
// accepted, so its own answer, landing later, is of an older record and
// changes nothing.
type Entry<TRecord, TUpdate> = {
  change: RecordChange<TRecord, TUpdate>
  optimistic: boolean
  base?: TRecord
  atOnce?: boolean
  sent?: boolean
  overtaken?: boolean
}

// Per record (by detail key) while any of its saves is in flight: the
// server's latest record, and the changes not yet answered, oldest first.
// The cache always shows `confirmed` with every pending change applied.
type RecordState<TRecord, TUpdate> = { confirmed: TRecord | undefined; pending: Entry<TRecord, TUpdate>[] }

const states = new WeakMap<QueryClient, Map<string, RecordState<unknown, unknown>>>()

function recordStates(queryClient: QueryClient) {
  let map = states.get(queryClient)
  if (!map) states.set(queryClient, (map = new Map()))
  return map
}

// A function change with no record in either cache to build it from.
const notLoaded: AppError = {
  kind: 'server',
  message: "It isn't loaded on this page. Reload and try again",
}

function resolve<TRecord, TUpdate>(change: RecordChange<TRecord, TUpdate>, record: TRecord): TUpdate {
  return typeof change === 'function' ? (change as (record: TRecord) => TUpdate)(record) : change
}

export { refusalReason }

// The mutation key every save of one record carries, by its detail key:
// what afterRecordSaves waits on.
function recordSavesKey(detailKey: QueryKey): QueryKey {
  return ['record-update', detailKey]
}

/**
 * Resolves once no save of the record (`useRecordUpdate` with this
 * `detailKey`) is in flight or waiting its turn; at once when there's
 * none. A refused save counts as settled: it resolves either way, as the
 * refusal is the save's own to show. A save held offline is waited for
 * until it's sent and answered.
 *
 * For a follow-up that must come after the record's last save and isn't
 * part of any one save: erasing a record closed empty only once the server
 * has the text that was typed, so the server judges what it holds.
 * Another record's saves aren't waited for.
 */
export function afterRecordSaves(queryClient: QueryClient, detailKey: QueryKey): Promise<void> {
  const saves = { mutationKey: recordSavesKey(detailKey), exact: true }
  return new Promise((resolve) => {
    if (queryClient.isMutating(saves) === 0) return resolve()
    const unsubscribe = queryClient.getMutationCache().subscribe(() => {
      if (queryClient.isMutating(saves) > 0) return
      unsubscribe()
      resolve()
    })
  })
}

/**
 * The mutation options behind `useRecordUpdate`, for a given QueryClient.
 * Exported for tests and for code outside React; screens use the hook.
 */
export function recordUpdateMutationOptions<TRecord extends { id: RecordId }, TUpdate extends Partial<TRecord>>(
  queryClient: QueryClient,
  options: RecordUpdateOptions<TRecord, TUpdate>,
  { atOnce = false }: { atOnce?: boolean } = {},
): MutationOptions<TRecord, AppError, RecordChange<TRecord, TUpdate>, { entry: Entry<TRecord, TUpdate> }> {
  const {
    id,
    detailKey,
    listsKey,
    update,
    name,
    withVersion,
    optimistic = true,
    toastOnError = true,
    onSuccess,
    onError,
    onSettled,
  } = options
  const key = hashKey(detailKey)
  const lists = { queryKey: listsKey }
  const map = recordStates(queryClient) as Map<string, RecordState<TRecord, TUpdate>>

  // The record as the caches hold it now: the detail, else a list's copy.
  function cached(): TRecord | undefined {
    const detail = queryClient.getQueryData<TRecord>(detailKey)
    if (detail) return detail
    for (const [, page] of queryClient.getQueriesData<Page<TRecord>>(lists)) {
      const item = page?.items.find((record) => record.id === id)
      if (item) return item
    }
    return undefined
  }

  // The record as a refetch that just landed left it: the detail, else a
  // list's copy, from a query not still waiting for its refetch.
  function refetched(): TRecord | undefined {
    const detail = queryClient.getQueryState<TRecord>(detailKey)
    if (detail?.data && !detail.isInvalidated) return detail.data
    for (const query of queryClient.getQueryCache().findAll(lists)) {
      if (query.state.isInvalidated) continue
      const item = (query.state.data as Page<TRecord> | undefined)?.items.find((record) => record.id === id)
      if (item) return item
    }
    return undefined
  }

  // Writes confirmed + pending changes to the detail (when it's cached)
  // and to every list page holding the record.
  function render(state: RecordState<TRecord, TUpdate>) {
    if (!state.confirmed) return
    const shown = state.pending.reduce<TRecord>(
      (record, entry) => (entry.optimistic ? { ...record, ...resolve(entry.change, record) } : record),
      state.confirmed,
    )
    queryClient.setQueryData<TRecord>(detailKey, (detail) => detail && shown)
    queryClient.setQueriesData<Page<TRecord>>(lists, (page) =>
      page && { ...page, items: page.items.map((record) => (record.id === id ? shown : record)) },
    )
  }

  // A save has settled: drop its change and show what's left on top of
  // the server's latest record. After the last one, refetch the lists.
  function settle(state: RecordState<TRecord, TUpdate>, entry: Entry<TRecord, TUpdate>) {
    state.pending = state.pending.filter((pending) => pending !== entry)
    render(state)
    if (state.pending.length === 0) {
      map.delete(key)
      void queryClient.invalidateQueries(lists)
    }
  }

  return {
    // One save of this record at a time: the next waits for the last
    // one's answer, so its request is built on the server's latest record.
    // A `sendNow` save has no scope: it goes at once, beside one in flight.
    ...(atOnce ? {} : { scope: { id: `record-update:${key}` } }),
    // Per record, so when the hook's id changes (a route that isn't keyed
    // by it) TanStack's observer lets go of a save still pending instead of
    // handing it the new record's options: it finishes with this record's.
    mutationKey: recordSavesKey(detailKey),
    mutationFn: (change) => {
      const state = map.get(key)
      // Saves of a record run in order, so the oldest waiting entry with
      // this change is the one being sent.
      const entry = state?.pending.find((waiting) => waiting.change === change && Boolean(waiting.atOnce) === atOnce)
      if (entry) entry.sent = true
      const confirmed = entry?.base ?? state?.confirmed ?? cached()
      if (confirmed) {
        const built = resolve(change, confirmed)
        return update(id, withVersion ? withVersion(built, confirmed) : built)
      }
      // The screen holds the record somewhere these keys don't reach (a
      // query gathering a related list's records, say). An object change
      // needs no current record, so it's still sent; a function change
      // can't be built, and says so rather than doing nothing. Warned in
      // every build: the package has no dev flag every app's bundler sets.
      console.warn(
        `useRecordUpdate: record ${String(id)} isn't cached under ${JSON.stringify(detailKey)} ` +
          `or any list under ${JSON.stringify(listsKey)}, so the change isn't shown until the server answers` +
          (typeof change === 'function' ? ', and a change built from the record can\'t be sent' : ''),
      )
      if (typeof change === 'function') return Promise.reject(notLoaded)
      return update(id, change)
    },
    onMutate: async (change) => {
      let state = map.get(key)
      if (!state) map.set(key, (state = { confirmed: undefined, pending: [] }))
      const entry: Entry<TRecord, TUpdate> = { change, optimistic, ...(atOnce ? { atOnce } : {}) }
      state.pending.push(entry)
      // A refetch landing now would overwrite the change on screen.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: detailKey }),
        queryClient.cancelQueries(lists),
      ])
      // The first change of a burst: the caches still hold the server's record.
      state.confirmed ??= cached()
      render(state)
      return { entry }
    },
    onError: async (error, change, context) => {
      const state = map.get(key)
      if (state && context?.entry.overtaken) {
        // Overtaken by a `sendNow` save the server took: its refusal (a
        // 409, its version old) isn't news. Nothing shown, nothing fetched.
        settle(state, context.entry)
      } else if (state && context) {
        // What was sent: the change built on the record it was sent against.
        const record = context.entry.base ?? state.confirmed
        const sent = record ? resolve(change, record) : typeof change === 'function' ? undefined : change
        settle(state, context.entry)
        if (toastOnError && !isLeftBehind(error)) toast.error(`Couldn't update ${record ? name(record) : 'this record'}: ${refusalReason(error, sent)}`)
        // Another writer saved since: show what they saved. The save
        // rejects only once the detail and the lists have it, so a Keep
        // Mine pressed the moment the conflict shows is built on the newer
        // version: sent sooner, its onMutate would cancel these refetches
        // and send the old one. cancelRefetch: false joins a refetch
        // already running (settle's, of the lists).
        if (error.kind === 'conflict') {
          // The saves still waiting were made on the version refused.
          for (const waiting of state.pending) waiting.base ??= state.confirmed
          await Promise.all([
            queryClient.invalidateQueries({ queryKey: detailKey }, { cancelRefetch: false }),
            queryClient.invalidateQueries(lists, { cancelRefetch: false }),
          ])
          // With saves still waiting, the newer version is the one a Keep
          // Mine builds on, and the screen shows it under them.
          const latest = map.get(key) === state ? refetched() : undefined
          if (latest) {
            state.confirmed = latest
            render(state)
          }
        }
      }
      return onError?.(error, change)
    },
    onSuccess: async (saved, change, context) => {
      const state = map.get(key)
      if (state && context) {
        // A refetch that started while the save was out would answer with
        // the record from before it, over the saved one.
        await queryClient.cancelQueries({ queryKey: detailKey })
        // Overtaken: the record it saved is older than the one the cache
        // has from the `sendNow` save that went past it.
        if (!context.entry.overtaken) state.confirmed = saved
        // A `sendNow` save the server took: the saves sent before it are
        // answered with older records, which mustn't come back.
        if (context.entry.atOnce) {
          for (const pending of state.pending) {
            if (pending === context.entry) break
            // One still waiting its turn will be built on this save's record.
            if (pending.sent) pending.overtaken = true
          }
        }
        settle(state, context.entry)
      }
      return onSuccess?.(saved, change)
    },
    onSettled: (saved, error, change) => onSettled?.(saved, error, change),
  }
}

/**
 * Saves a record's fields on their own, optimistically, wherever the
 * record is cached (see the top of this file). Call it once per control,
 * with the entity's query keys and its gateway PATCH, then
 * `mutate({ field: value })` or `mutate((record) => ({ field: ... }))`.
 * `isPending` is that control's own save in flight. A refusal rolls back
 * and shows a toast by itself. A refresh every save needs goes in the
 * options' `onSuccess`, which runs even if the control has unmounted.
 *
 * `sendNow(change)` is the one save that doesn't wait its turn: it's sent
 * at once, even with another of the record's saves in flight, for a save
 * that can't wait for that one's answer, the one a page sends as it goes
 * (a long text's `saveChange`: `(changes) => edit.sendNow({ bodyChange:
 * changes })`, cell-patterns.md "Leaving the page"). It's built on the
 * server's latest record this tab knows, and goes through the caches as
 * any save does. Once the server takes it, the saves sent before it are
 * overtaken: their answers, landing later, put no older record back, and
 * a refusal of one shows nothing. `afterRecordSaves` waits for it too. It
 * must hold everything the saves it may overtake did: a change made
 * against each text the server may have does.
 */
export function useRecordUpdate<TRecord extends { id: RecordId }, TUpdate extends Partial<TRecord>>(
  options: RecordUpdateOptions<TRecord, TUpdate>,
) {
  const queryClient = useQueryClient()
  const inTurn = useMutation(recordUpdateMutationOptions(queryClient, options))
  const atOnce = useMutation(recordUpdateMutationOptions(queryClient, options, { atOnce: true }))
  return { ...inTurn, sendNow: atOnce.mutateAsync }
}
