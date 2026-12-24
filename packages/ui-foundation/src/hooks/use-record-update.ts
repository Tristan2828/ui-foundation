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
// - **Another field changed elsewhere stops no edit in place.** The version
//   is the whole record's, so a record renamed on a phone refuses the next
//   save of its text here. With `optimistic: false`, a 409 fetches the
//   record first: when the fields this save sends are still what they were
//   on the record it was built on, it's sent again on the newer version, a
//   few times at most (`CONFLICT_RETRIES`), each judged on a new read. A
//   field that did change, a read that fails, or a 409 with the version
//   unchanged (another reason) is the conflict as above. A `sendNow` save
//   is never sent again, nor one that a `sendNow` save has gone past.
//   A save waiting its turn meanwhile goes on the newer version too when
//   nobody changed its fields, else on the one it was made on.
// - **A save stays with its record.** Each record's saves have their own
//   mutation key, so a screen that changes record (the same route, a new
//   id) leaves a save in flight or waiting with the record it was made on:
//   it is sent there, and its answer or refusal lands there.
// - **The saved record isn't overwritten by an older read.** A refetch of
//   the detail that started while the save was out is cancelled before the
//   saved record is written. Its first load isn't cancelled as a save goes
//   out (there is nothing on screen to overwrite, and a cancelled first
//   load would never show); once the save answers, the saved record is what
//   it was loading.
// - **A list's rows can be a summary of the record** (`summaryRows`: a
//   name, a date and a matching line, without the long text). A save made
//   from a row still sends the row's version. A row takes the fields it has
//   from the saved record and keeps the rest, and a row is never taken for
//   the record: it isn't written into the detail, and a function change,
//   which is built from the record, needs the detail.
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

export type RecordUpdateOptions<
  TRecord extends { id: RecordId },
  TUpdate extends Partial<TRecord>,
  TSummary extends { id: RecordId } = TRecord,
> = {
  /** The record's id: list items with this id are the ones updated. */
  id: TRecord['id']
  /** The record's detail query key, the one its view reads. */
  detailKey: QueryKey
  /** The prefix every list query of the entity starts with; each holds a `Page<TRecord>` (`Page<TSummary>` with `summaryRows`). */
  listsKey: QueryKey
  /**
   * The lists' rows are a summary of the record (`TSummary`), not the
   * record: a save patches the fields a row has and leaves its others, and
   * a row is used only for its version and its name. A field both have
   * holds the same value in both. `withVersion` and `name` may then be
   * given a row.
   */
  summaryRows?: boolean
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
  withVersion?: (update: TUpdate, record: TRecord | TSummary) => TUpdate
  /** What a refusal's toast calls the record: "Couldn't update <name>: <reason>". */
  name: (record: TRecord | TSummary) => string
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

// The server's latest copy this tab knows: the record, or (`whole: false`,
// with `summaryRows`) only a list's row of it.
type Known<TRecord, TSummary> = { whole: true; record: TRecord } | { whole: false; record: TSummary }

// Not optimistic: waits its turn and is sent the same way, but isn't shown.
// `base`: the record a change waiting when another save of the record hit
// a conflict is sent on, the version it was made on rather than the newer
// one, so it can't overwrite the other writer unseen.
// `atOnce`: sent with `sendNow`, not waiting its turn. `sent`: its request
// has gone. `overtaken`: sent before a `sendNow` save the server has since
// accepted, so its own answer, landing later, is of an older record and
// changes nothing. `reread`: the detail has been read since its last 409.
type Entry<TRecord, TUpdate, TSummary> = {
  change: RecordChange<TRecord, TUpdate>
  optimistic: boolean
  base?: Known<TRecord, TSummary>
  atOnce?: boolean
  sent?: boolean
  overtaken?: boolean
  reread?: boolean
}

// Per record (by detail key) while any of its saves is in flight: the
// server's latest record, and the changes not yet answered, oldest first.
// The cache always shows `confirmed` with every pending change applied.
type RecordState<TRecord, TUpdate, TSummary> = {
  confirmed: Known<TRecord, TSummary> | undefined
  pending: Entry<TRecord, TUpdate, TSummary>[]
}

const states = new WeakMap<QueryClient, Map<string, RecordState<unknown, unknown, unknown>>>()

function recordStates(queryClient: QueryClient) {
  let map = states.get(queryClient)
  if (!map) states.set(queryClient, (map = new Map()))
  return map
}

// A function change with no record cached to build it from.
const notLoaded: AppError = {
  kind: 'server',
  message: "It isn't loaded on this page. Reload and try again",
}

// What a change sends, built on what's known; undefined for a function
// change with no whole record to build it from.
function resolve<TRecord, TUpdate>(
  change: RecordChange<TRecord, TUpdate>,
  known: Known<TRecord, unknown> | undefined,
): TUpdate | undefined {
  if (typeof change !== 'function') return change
  return known?.whole ? (change as (record: TRecord) => TUpdate)(known.record) : undefined
}

/** How many times a save refused only for its version is sent again. */
const CONFLICT_RETRIES = 3

// Whether every field `update` sends holds the same value in both copies of
// the record: nobody changed it in between. A field the record doesn't have
// (a text's change, a summary row's missing text) can't be told.
function untouched(update: object | undefined, before: { record: unknown }, now: { record: unknown }): boolean {
  if (!update) return false
  const then = before.record as Record<string, unknown>
  const latest = now.record as Record<string, unknown>
  return Object.keys(update).every(
    (field) => field in then && field in latest && JSON.stringify(then[field]) === JSON.stringify(latest[field]),
  )
}

// A summary row with the fields it has taken from `record`, its others kept.
function patchRow<TRow extends object>(row: TRow, record: object): TRow {
  const taken = Object.entries(record).filter(([field]) => field in row)
  return { ...row, ...Object.fromEntries(taken) }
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
export function recordUpdateMutationOptions<
  TRecord extends { id: RecordId },
  TUpdate extends Partial<TRecord>,
  TSummary extends { id: RecordId } = TRecord,
>(
  queryClient: QueryClient,
  options: RecordUpdateOptions<TRecord, TUpdate, TSummary>,
  { atOnce = false }: { atOnce?: boolean } = {},
): MutationOptions<TRecord, AppError, RecordChange<TRecord, TUpdate>, { entry: Entry<TRecord, TUpdate, TSummary> }> {
  const {
    id,
    detailKey,
    listsKey,
    summaryRows = false,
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
  const map = recordStates(queryClient) as Map<string, RecordState<TRecord, TUpdate, TSummary>>
  type State = RecordState<TRecord, TUpdate, TSummary>

  // The record's row on a list page, if it's there.
  function rowOn(page: Page<TRecord | TSummary> | undefined): Known<TRecord, TSummary> | undefined {
    const row = page?.items.find((record) => record.id === id)
    if (!row) return undefined
    return summaryRows ? { whole: false, record: row as TSummary } : { whole: true, record: row as TRecord }
  }

  // The record as the caches hold it now: the detail, else a list's copy.
  function cached(): Known<TRecord, TSummary> | undefined {
    const detail = queryClient.getQueryData<TRecord>(detailKey)
    if (detail) return { whole: true, record: detail }
    for (const [, page] of queryClient.getQueriesData<Page<TRecord | TSummary>>(lists)) {
      const row = rowOn(page)
      if (row) return row
    }
    return undefined
  }

  // The record as a refetch that just landed left it: the detail, else a
  // list's copy, from a query not still waiting for its refetch.
  // A summary row is no stand-in for a detail whose refetch failed.
  function refetched(): Known<TRecord, TSummary> | undefined {
    const detail = queryClient.getQueryState<TRecord>(detailKey)
    if (detail?.data && !detail.isInvalidated) return { whole: true, record: detail.data }
    if (detail?.data && summaryRows) return undefined
    for (const query of queryClient.getQueryCache().findAll(lists)) {
      if (query.state.isInvalidated) continue
      const row = rowOn(query.state.data as Page<TRecord | TSummary> | undefined)
      if (row) return row
    }
    return undefined
  }

  // Writes confirmed + pending changes to the detail (when it's cached)
  // and to every list page holding the record.
  function render(state: State) {
    // Only a row was known, and the record has been read since: a row is
    // never written over it.
    if (state.confirmed?.whole === false) {
      const detail = queryClient.getQueryData<TRecord>(detailKey)
      if (detail) state.confirmed = { whole: true, record: detail }
    }
    if (!state.confirmed) return
    const known = state.pending.reduce<Known<TRecord, TSummary>>(
      (latest, entry) =>
        entry.optimistic
          ? ({ ...latest, record: { ...latest.record, ...resolve(entry.change, latest) } } as Known<TRecord, TSummary>)
          : latest,
      state.confirmed,
    )
    const shown = known.record
    if (known.whole) queryClient.setQueryData<TRecord>(detailKey, (detail) => detail && known.record)
    queryClient.setQueriesData<Page<TRecord | TSummary>>(lists, (page) =>
      page && {
        ...page,
        items: page.items.map((row) => (row.id === id ? (summaryRows ? patchRow(row, shown) : shown) : row)),
      },
    )
  }

  // A save has settled: drop its change and show what's left on top of
  // the server's latest record. After the last one, refetch the lists.
  function settle(state: State, entry: Entry<TRecord, TUpdate, TSummary>) {
    state.pending = state.pending.filter((pending) => pending !== entry)
    render(state)
    if (state.pending.length === 0) {
      map.delete(key)
      void queryClient.invalidateQueries(lists)
    }
  }

  // The record as the server has it now. The detail is read even with
  // nothing showing it: a field that left the view still has its words to save.
  async function readAgain(entry: Entry<TRecord, TUpdate, TSummary>): Promise<Known<TRecord, TSummary> | undefined> {
    entry.reread = false
    if (queryClient.getQueryData(detailKey) === undefined) await queryClient.invalidateQueries(lists)
    else await queryClient.invalidateQueries({ queryKey: detailKey, refetchType: 'all' })
    const latest = refetched()
    entry.reread = latest?.whole
    return latest
  }

  // A `sendNow` save gone past this one, answered or not: it holds this
  // one's words, and sending these again could put them back over its own.
  const passed = (state: State, entry: Entry<TRecord, TUpdate, TSummary>) =>
    entry.overtaken || state.pending.slice(state.pending.indexOf(entry) + 1).some((later) => later.atOnce)

  // A save refused with `error`, built on `made`: sent again on the newer
  // version for as long as only the version stood in its way.
  async function sendAgain(
    state: State,
    entry: Entry<TRecord, TUpdate, TSummary>,
    made: Known<TRecord, TSummary>,
    error: AppError,
  ): Promise<TRecord> {
    let refusal = error
    let sentOn = made
    for (let tries = 0; tries < CONFLICT_RETRIES && refusal.kind === 'conflict'; tries++) {
      if (passed(state, entry)) break
      const latest = await readAgain(entry)
      if (!latest || passed(state, entry)) break
      const before = state.confirmed ?? made
      for (const waiting of state.pending) {
        if (waiting === entry || waiting.sent || waiting.base) continue
        if (!untouched(resolve(waiting.change, before), before, latest)) waiting.base = before
      }
      state.confirmed = latest
      render(state)
      const built = resolve(entry.change, latest)
      if (!withVersion || built === undefined || !untouched(built, made, latest)) break
      const request = withVersion(built, latest.record)
      // The version it was refused on: it's refused for another reason.
      if (JSON.stringify(request) === JSON.stringify(withVersion(built, sentOn.record))) break
      sentOn = latest
      try {
        return await update(id, request)
      } catch (again) {
        refusal = again as AppError
        entry.reread = false
      }
    }
    throw refusal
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
      const known = entry?.base ?? state?.confirmed ?? cached()
      const built = resolve(change, known)
      if (known && built !== undefined) {
        const saved = update(id, withVersion ? withVersion(built, known.record) : built)
        if (!withVersion || optimistic || atOnce || !state || !entry) return saved
        return saved.catch((error: AppError) => sendAgain(state, entry, known, error))
      }
      // The screen holds the record somewhere these keys don't reach (a
      // query gathering a related list's records, say). An object change
      // needs no current record, so it's still sent; a function change
      // can't be built, and says so rather than doing nothing (a list's
      // summary row isn't enough to build it on either). Warned in every
      // build: the package has no dev flag every app's bundler sets.
      console.warn(
        known
          ? `useRecordUpdate: record ${String(id)} is cached only as a list's summary row, not under ` +
              `${JSON.stringify(detailKey)}, so a change built from the record can't be sent`
          : `useRecordUpdate: record ${String(id)} isn't cached under ${JSON.stringify(detailKey)} ` +
              `or any list under ${JSON.stringify(listsKey)}, so the change isn't shown until the server answers` +
              (typeof change === 'function' ? ', and a change built from the record can\'t be sent' : ''),
      )
      if (typeof change === 'function') return Promise.reject(notLoaded)
      return update(id, change)
    },
    onMutate: async (change) => {
      let state = map.get(key)
      if (!state) map.set(key, (state = { confirmed: undefined, pending: [] }))
      const entry: Entry<TRecord, TUpdate, TSummary> = { change, optimistic, ...(atOnce ? { atOnce } : {}) }
      state.pending.push(entry)
      // A refetch landing now would overwrite the change on screen. The
      // detail's first load overwrites nothing, and stays.
      await Promise.all([
        queryClient.getQueryData(detailKey) === undefined ? undefined : queryClient.cancelQueries({ queryKey: detailKey }),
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
        const known = context.entry.base ?? state.confirmed
        const sent = resolve(change, known)
        settle(state, context.entry)
        if (toastOnError && !isLeftBehind(error)) toast.error(`Couldn't update ${known ? name(known.record) : 'this record'}: ${refusalReason(error, sent)}`)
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
            context.entry.reread ? undefined : queryClient.invalidateQueries({ queryKey: detailKey }, { cancelRefetch: false }),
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
        // the record from before it, over the saved one. A first load is
        // cancelled too, and has the saved record instead.
        const detail = queryClient.getQueryState(detailKey)
        const isFirstLoad = detail?.data === undefined && detail !== undefined && detail.fetchStatus !== 'idle'
        await queryClient.cancelQueries({ queryKey: detailKey })
        // Overtaken: the record it saved is older than the one the cache
        // has from the `sendNow` save that went past it.
        if (!context.entry.overtaken) state.confirmed = { whole: true, record: saved }
        if (isFirstLoad && state.confirmed?.whole) queryClient.setQueryData(detailKey, state.confirmed.record)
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
export function useRecordUpdate<
  TRecord extends { id: RecordId },
  TUpdate extends Partial<TRecord>,
  TSummary extends { id: RecordId } = TRecord,
>(options: RecordUpdateOptions<TRecord, TUpdate, TSummary>) {
  const queryClient = useQueryClient()
  const inTurn = useMutation(recordUpdateMutationOptions(queryClient, options))
  const atOnce = useMutation(recordUpdateMutationOptions(queryClient, options, { atOnce: true }))
  return { ...inTurn, sendNow: atOnce.mutateAsync }
}
