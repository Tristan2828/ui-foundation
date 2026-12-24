// The rules of editing in place on a record's view, without React (so
// they're tested on their own, tests/edit-in-place-store.test.ts). One
// store per EntityView; each editable value is a field in it, and
// EditableValue is the React side.
//
// The rule behind every one: nothing typed is ever lost.
// - One field open at a time. Opening another saves the open one first;
//   if that save fails, it stays open and the other doesn't open.
// - Saving: an unchanged draft closes with no request. A draft the form's
//   schema rejects stays open with the schema's message, unsent. Otherwise
//   it's sent; the field stays open (read-only, "Saving…") until the
//   server agrees, then closes. Not optimistic.
// - A failed save keeps the field open with exactly the draft, and the
//   reason under it. Nothing reverts on its own; saving again retries.
// - Cancel (Esc) closes and puts the saved value back. Not while saving.
//
// A field marked `autosave` (long text, Notion-style) saves on its own:
// - About a second after typing stops (debounced), and at once on leaving
//   it. It stays open and editable while a save is in flight ("Saving…",
//   then "Saved"); the next save waits behind that one and always sends
//   the latest draft, so quick edits never cross or lose each other.
// - A failed save keeps the draft and the reason, as above; typing again
//   retries after the pause.
// - What's been saved stays saved: closing it (leaving, Esc) saves what's
//   left first. Nothing reverts.
// - A problem the control reports (rich text that can't round-trip) means
//   nothing is saved; it counts as unsaved at once (leaving asks), and its
//   message shows after the pause.
// - A field leaving the view (unmounted) still sends what it holds
//   unsaved: at once, or once a save in flight lands, from its last draft
//   and config (`register`'s cleanup). If that can't save (refused, a
//   problem, a conflict), nothing is left on screen to say so: the store's
//   `onLost` gets the draft and the reason, so the person hears of it and
//   can keep what they typed.
// - The saved value changing elsewhere (another tab, a phone, an AI chat)
//   shows at once in a field with nothing of its own unsaved, even with the
//   caret in it (`refresh`). Under unsaved typing it's a conflict: nothing
//   saves until the person picks theirs or the saved one (`keepMine`,
//   `takeSaved`). The server echoing a save back, even normalised
//   (trimmed), is not a change, and nor is an earlier save's echo landing
//   late. Once a save's echo has been seen, the ones before it are done
//   with: one of those texts turning up again was put back on purpose (an
//   earlier version restored, an Undo, another device), and is a change
//   like any other.
// - The server refusing a save because the record changed since the
//   version it was built on (a 409, AppError kind `conflict`: a writer this
//   tab hadn't heard from yet) is the same conflict: nothing was written,
//   and the record's query refetches (useRecordUpdate) so the latest value
//   arrives. Never a plain failure that saving again would push through.
// - "Keep mine" keeps both where it can: with a `rebase` (long text's is
//   block by block, rebaseMarkdown), what was typed is laid onto the latest
//   saved value, and the control shows the result as it saves. When both
//   changed the same part, it says so, and only a second "keep mine"
//   replaces the other one.
// - Leaving the page (`saveAll({ leaving: true })`, LeaveGuard), a field
//   that gives `saveChange` (long text) sends the change since the text the
//   server has, not the whole text, so it fits the browser's `keepalive`
//   budget and is finished after the page is gone. It goes at once, never
//   behind a save in flight (whose answer a page that's gone never hears),
//   and holds the change against each text the server may have: the last
//   one it confirmed and the one in flight. The server makes the one that
//   matches (`foundation_backend.versions.apply_text_change`). The save it
//   overtook, refused when it lands later (its version is old), isn't a
//   conflict: the change held its words. The change covers whole lines, as
//   a server that refuses it may keep its words alone; when the lines are
//   too long to go so (LINES_MAX_BYTES), it's the smallest change. One over
//   the cap even then goes whole, in turn. Every other save sends the whole
//   value.
// A field marked `alwaysEditable` is also open from the moment it joins:
// it's the value itself, never "the open field", so it never closes and
// opening another field leaves it alone.
import { messageOf } from '@/lib/refusal'
import { flushPendingEdits } from '@/lib/pending-edits'
import { KEEPALIVE_MAX_BYTES, LINES_MAX_BYTES } from '@/lib/page-leaving'
import { textChange, textChangeByLine, type TextChange } from '@/lib/text-change'

type SafeParse = (
  value: unknown,
) => { success: true; data: unknown } | { success: false; error: { issues: readonly { message: string }[] } }

/** What a field needs to edit in place, read fresh on every use. */
export type EditFieldConfig = {
  /** The saved value, as the control holds it (the form's value for the field). */
  value: unknown
  /** The form's zod schema for the field: a value it rejects never leaves the browser. */
  schema?: { safeParse: SafeParse }
  /** Sends the value (the schema's output). Resolves once saved; rejects with an AppError. */
  save: (value: unknown) => Promise<unknown>
  /** Whether the draft is still the saved value. Defaults to comparing as JSON. */
  isEqual?: (a: unknown, b: unknown) => boolean
  /** Saves on its own a pause after each change, staying editable while it saves. */
  autosave?: boolean
  /** Always open: the control is the value, with no click to open. Autosaves. */
  alwaysEditable?: boolean
  /**
   * Which of the value's own fields a refusal is about: given the schema's
   * error (`{ issues }`) or the save's rejection (the AppError), the
   * message for each field it names, keyed by the field's path inside the
   * value (`text`, `effort`). `null` or `{}` when it names none.
   */
  fieldErrors?: (cause: unknown) => Record<string, string> | null
  /**
   * "Keep mine" after a conflict: `mine` (what's typed, started from
   * `base`) laid onto `theirs` (the value saved elsewhere since), or null
   * when both changed the same part. Without it, "keep mine" saves what's
   * typed over theirs. Long text's default is `rebaseMarkdown`.
   */
  rebase?: ((base: unknown, mine: unknown, theirs: unknown) => unknown) | false
  /** The field's name as the person knows it ("Notes"), for `onLost`'s words. */
  label?: string
  /**
   * For long text (a string): sends a change in place of the whole text,
   * used only for the save sent as the page goes. Given one change against
   * each text the server may have (`TextChange`, all ending at the draft);
   * the server makes the one that matches or refuses with a 409. Resolves
   * once saved; rejects with an AppError.
   */
  saveChange?: (changes: readonly TextChange[]) => Promise<unknown>
}

/** A field that left the view holding something that couldn't be saved (`onLost`). */
export type LostEdit = {
  /** The field's label, or "your changes" when its config gives none. */
  label: string
  /** What was typed: the draft that didn't save, as the control held it (long text's markdown). */
  value: unknown
  /** Why it didn't save: the server's or the schema's words, a problem, or the conflict. */
  reason: string
}

export type EditFieldState = { status: 'closed' } | OpenFieldState

export type OpenFieldState = {
  status: 'open' | 'saving'
  /** What the control shows: exactly what was typed. */
  draft: unknown
  /** The saved value when the field opened. */
  initial: unknown
  /** Why it can't save (the schema's or the server's words), shown under it. */
  error: string | null
  /** A problem the control reports itself (rich text that can't save as it stands). */
  problem: string | null
  /** The refusal's messages for the value's own fields (`fieldErrors`), shown on those fields. */
  fieldErrors?: Record<string, string> | null
  /**
   * An autosaving field's save: in flight (the control stays editable),
   * or done with nothing typed since. Absent otherwise.
   */
  autosave?: 'saving' | 'saved'
  /** Counts the times an always-editable field started over from a value saved elsewhere (`refresh`). */
  revision?: number
  /**
   * The saved value changed elsewhere while this held unsaved typing:
   * nothing saves until `keepMine` (save over it) or `takeSaved` (show it).
   * A save the server refused with a 409 (AppError kind `conflict`) sets
   * it too.
   */
  conflict?: boolean
  /**
   * "Keep mine" couldn't lay what's typed onto the value saved elsewhere:
   * both changed the same part. Another "keep mine" replaces theirs.
   */
  overlap?: boolean
}

/** How long typing has to stop before an autosaving field saves. */
export const AUTOSAVE_DELAY_MS = 1000

export type EditInPlaceStoreOptions = {
  /** The pause before an autosave, in ms. Defaults to AUTOSAVE_DELAY_MS. */
  autosaveDelay?: number
  /**
   * A field left the view (unmounted) holding something unsaved that then
   * couldn't be saved: nothing on screen says so any more, so this does.
   */
  onLost?: (lost: LostEdit) => void
}

const CLOSED: EditFieldState = { status: 'closed' }

/** What a field shows when the saved value changed under unsaved typing. */
export const CONFLICT_MESSAGE =
  'This changed elsewhere (another tab, device or chat) since you started typing. Saving now replaces that.'

/** The conflict's message for a field that can keep both (a `rebase`): Keep Mine adds what's typed to it. */
export const CONFLICT_REBASE_MESSAGE =
  'This changed elsewhere (another tab, device or chat) since you started typing. Keep Mine adds your changes to it.'

/** "Keep mine" found both sides changed the same part. */
export const OVERLAP_MESSAGE =
  "Your changes and the ones saved elsewhere are in the same place, so both can't be kept. Keep Mine again replaces theirs; Show Saved drops yours."

function conflictMessage(config: EditFieldConfig | undefined) {
  return config?.rebase ? CONFLICT_REBASE_MESSAGE : CONFLICT_MESSAGE
}

/** Whether a save's rejection is the server's "changed since" (a 409, AppError kind `conflict`). */
export function isConflict(error: unknown): boolean {
  return Boolean(error && typeof error === 'object' && (error as { kind?: unknown }).kind === 'conflict')
}

// Line endings, trailing spaces on a line and blank lines at either end:
// what a backend commonly normalises in text it's sent.
function normalisedText(value: string) {
  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim()
}

// How many of a field's last sent values still count as its own echo.
const ECHOES = 4

const sameAsJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

// A save in flight: what it sent (the draft, and the schema's output of
// it), and why it failed once it has.
type InFlight = { promise: Promise<boolean>; draft: unknown; data: unknown; leaving?: boolean; failure?: string }

// The refusal's messages for the value's own fields, or null for none.
function fieldErrorsOf(config: EditFieldConfig | undefined, cause: unknown): Record<string, string> | undefined {
  const found = config?.fieldErrors?.(cause)
  return found && Object.keys(found).length > 0 ? found : undefined
}

// Re-exported for the components that word a refusal beside the store's.
export { messageOf }

export class EditInPlaceStore {
  private configs = new Map<string, () => EditFieldConfig>()
  private states = new Map<string, EditFieldState>()
  private saving = new Map<string, Promise<boolean>>()
  private openKey: string | null = null
  private listeners = new Set<() => void>()
  // Autosaving fields: the pause before each save, the save in flight,
  // the one waiting behind it, and the fields that are always open.
  private readonly autosaveDelay: number
  private timers = new Map<string, ReturnType<typeof setTimeout>>()
  private autosaving = new Map<string, InFlight>()
  private queued = new Map<string, Promise<boolean>>()
  private always = new Set<string>()
  // Leaving the page, waiting for its saves: the leave prompt stays.
  private holds = 0
  // The saved value each field last saw (`refresh` tells a change from it),
  // and the values it last sent (their echo isn't a change elsewhere).
  private seen = new Map<string, unknown>()
  private sent = new Map<string, unknown[]>()
  // Saves of fields that left the view mid-save, still to send or land.
  private detached = new Set<Promise<boolean>>()
  // The page is hidden: an autosave doesn't wait for the pause.
  private hurried = false
  private lostListeners = new Set<(lost: LostEdit) => void>()
  // What each field's last save that landed sent (the schema's output):
  // a text the server has, for a change sent as the page goes.
  private confirmed = new Map<string, unknown>()
  // Saves a leaving save overtook: their answer changes nothing on screen.
  private overtaken = new WeakSet<InFlight>()

  constructor(options: EditInPlaceStoreOptions = {}) {
    this.autosaveDelay = options.autosaveDelay ?? AUTOSAVE_DELAY_MS
    if (options.onLost) this.lostListeners.add(options.onLost)
  }

  /** Called as `onLost` is, besides it, until the returned function is. */
  subscribeLost = (listener: (lost: LostEdit) => void) => {
    this.lostListeners.add(listener)
    return () => {
      this.lostListeners.delete(listener)
    }
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  private emit() {
    for (const listener of this.listeners) listener()
  }

  private set(key: string, state: EditFieldState) {
    this.states.set(key, state)
    if (state.status === 'closed' && this.openKey === key) this.openKey = null
    this.emit()
  }

  /** A field joins the view. `config` is read fresh each time it's needed. */
  register(key: string, config: () => EditFieldConfig) {
    this.configs.set(key, config)
    const { alwaysEditable, value } = config()
    this.seen.set(key, value)
    if (alwaysEditable) {
      this.always.add(key)
      this.set(key, { status: 'open', draft: value, initial: value, error: null, problem: null })
    }
    return () => {
      // A rich-text editor reports its typing a pause after it stops
      // (src/lib/pending-edits.ts): asked for now, before this reads it.
      flushPendingEdits()
      const inFlight = this.autosaving.get(key)
      const state = this.state(key)
      const last = this.configs.get(key)?.()
      // An autosaving field is leaving, not giving up what was typed: what
      // it holds unsaved goes now, or once the save in flight lands, from
      // this draft and config (the field is gone by then).
      this.clearTimer(key)
      if (state.status === 'open' && last && this.autosaves(key)) this.sendDetached(state, last, inFlight)
      this.configs.delete(key)
      this.states.delete(key)
      this.seen.delete(key)
      this.sent.delete(key)
      this.confirmed.delete(key)
      if (this.openKey === key) this.openKey = null
      if (this.always.delete(key)) this.emit()
    }
  }

  // A field that left the view: what it holds unsaved is sent now, or,
  // with a save in flight, once that settles if it's newer than what that
  // save held. Whatever can't be saved goes to `onLost` with the reason:
  // the field isn't there to show it.
  private sendDetached(state: OpenFieldState, config: EditFieldConfig, inFlight?: InFlight) {
    const isEqual = config.isEqual ?? sameAsJson
    const lose = (reason: string) => {
      const lost = { label: config.label ?? 'your changes', value: state.draft, reason }
      for (const listener of this.lostListeners) listener(lost)
      return false
    }
    const send = (): Promise<boolean> | boolean => {
      if (state.problem) return lose(state.problem)
      if (state.conflict) return lose(conflictMessage(config))
      const parsed = config.schema ? config.schema.safeParse(state.draft) : { success: true as const, data: state.draft }
      if (!parsed.success) return lose(parsed.error.issues[0]?.message ?? 'Check this value.')
      return config.save(parsed.data).then(
        () => true,
        (error: unknown) => lose(isConflict(error) ? conflictMessage(config) : messageOf(error)),
      )
    }
    let pending: Promise<boolean>
    if (inFlight) {
      pending = inFlight.promise.then((saved) => {
        if (!state.problem && isEqual(state.draft, inFlight.draft)) return saved || lose(inFlight.failure ?? 'The save failed.')
        return send()
      })
    } else {
      // Nothing unsaved: nothing to send.
      if (!state.problem && isEqual(state.draft, state.initial)) return
      pending = Promise.resolve(send())
    }
    const run = pending.finally(() => {
      this.detached.delete(run)
      this.emit()
    })
    this.detached.add(run)
    this.emit()
  }

  state(key: string): EditFieldState {
    return this.states.get(key) ?? CLOSED
  }

  /** The field that's open, if any. An always-editable one never counts. */
  get open(): string | null {
    return this.openKey
  }

  /**
   * Whether anything is being edited: a field open, one that always is, or
   * a move off the page waiting for its saves (`hold`).
   */
  get editing(): boolean {
    return this.openKey !== null || this.always.size > 0 || this.holds > 0 || this.detached.size > 0
  }

  /**
   * Keeps `editing` true until released: the leave prompt, saving on the
   * way out, stays mounted (and its blocked move with it) even when that
   * save closes the field.
   */
  hold(): () => void {
    this.holds += 1
    let released = false
    return () => {
      if (released) return
      released = true
      this.holds -= 1
      this.emit()
    }
  }

  /** Whether leaving the page now would lose something: a draft that isn't saved. */
  get dirty(): boolean {
    return this.unsaved().length > 0 || this.detached.size > 0
  }

  /**
   * Whether everything unsaved saves on its own, so leaving can save it
   * first rather than ask: an autosaving field, or a field whose save is
   * already in flight (leaving waits for it). A problem or a conflict
   * can't: leaving asks at once.
   */
  get savesOnLeave(): boolean {
    return this.unsaved().every((key) => {
      const state = this.state(key)
      if (state.status === 'saving') return true
      return this.autosaves(key) && !(state.status !== 'closed' && (state.problem || state.conflict))
    })
  }

  private unsaved(): string[] {
    const keys = new Set(this.always)
    if (this.openKey !== null) keys.add(this.openKey)
    return [...keys].filter((key) => {
      const state = this.state(key)
      if (state.status === 'closed') return false
      if (state.status === 'saving' || this.autosaving.has(key) || state.error !== null) return true
      // A reported problem is unsaved at once, not only after the pause.
      if (state.problem !== null || state.conflict) return true
      return !this.isEqual(key)(state.draft, state.initial)
    })
  }

  private isEqual(key: string) {
    return this.configs.get(key)?.().isEqual ?? sameAsJson
  }

  private autosaves(key: string): boolean {
    const config = this.configs.get(key)?.()
    return Boolean(config?.autosave || config?.alwaysEditable)
  }

  /**
   * Opens a field. The open one, if another, is saved first: if that
   * fails it stays open and this one doesn't, and this returns false.
   * An always-editable field is already open.
   */
  async start(key: string): Promise<boolean> {
    if (this.openKey === key || this.always.has(key)) return true
    if (this.openKey !== null) {
      const closed = await this.commit(this.openKey)
      if (!closed) return false
      // Another field may have opened while that save was in flight.
      if (this.openKey !== null && this.openKey !== key) return false
    }
    const config = this.configs.get(key)?.()
    if (!config) return false
    this.openKey = key
    this.seen.set(key, config.value)
    this.set(key, { status: 'open', draft: config.value, initial: config.value, error: null, problem: null })
    return true
  }

  /**
   * The control's value changed. Ignored while saving: the field is
   * read-only then. An autosaving field takes it even mid-save, and saves
   * once typing pauses.
   */
  change(key: string, draft: unknown) {
    const state = this.state(key)
    if (state.status !== 'open') return
    if (!this.autosaves(key)) {
      this.set(key, { ...state, draft })
      return
    }
    this.set(key, { ...state, draft, autosave: this.autosaving.has(key) ? 'saving' : undefined })
    this.schedule(key)
  }

  /** The control can't produce a value to save as it stands (`null` once it can). */
  report(key: string, problem: string | null) {
    const state = this.state(key)
    if (state.status === 'closed' || state.problem === problem) return
    this.set(key, { ...state, problem })
    // Autosaving: after the pause, the problem shows (nothing is saved),
    // or, once it's gone, the latest draft saves.
    if (state.status === 'open' && this.autosaves(key)) this.schedule(key)
  }

  /**
   * Saves the field (leaving it, Enter, a choice picked). Resolves true
   * once it's closed (saved, or unchanged), false if it stays open (the
   * schema refused it, or the save failed). `draft`, when given, is the
   * value to save (a choice saves the moment it's picked). An autosaving
   * field saves what's left at once; an always-editable one stays open,
   * and resolves true once what's on screen is saved.
   */
  commit(key: string, draft?: unknown): Promise<boolean> {
    flushPendingEdits()
    if (this.autosaves(key)) return this.commitAutosaved(key, draft)
    const inFlight = this.saving.get(key)
    if (inFlight) return inFlight
    let state = this.state(key)
    if (state.status === 'closed') return Promise.resolve(true)
    if (draft !== undefined && state.status === 'open') {
      state = { ...state, draft }
      this.set(key, state)
    }
    const open: OpenFieldState = state
    const config = this.configs.get(key)?.()
    if (!config) return Promise.resolve(false)

    if (open.problem || open.conflict) {
      this.set(key, { ...open, error: open.problem ?? open.error ?? conflictMessage(config) })
      return Promise.resolve(false)
    }
    const isEqual = config.isEqual ?? sameAsJson
    if (isEqual(open.draft, open.initial)) {
      this.set(key, CLOSED)
      return Promise.resolve(true)
    }
    const parsed = config.schema ? config.schema.safeParse(open.draft) : { success: true as const, data: open.draft }
    if (!parsed.success) {
      const fieldErrors = fieldErrorsOf(config, parsed.error)
      this.set(key, { ...open, error: parsed.error.issues[0]?.message ?? 'Check this value.', fieldErrors })
      return Promise.resolve(false)
    }

    this.set(key, { ...open, status: 'saving', error: null, fieldErrors: undefined })
    this.remember(key, open.draft)
    if (parsed.data !== open.draft) this.remember(key, parsed.data)
    const save = config
      .save(parsed.data)
      .then(
        () => {
          this.set(key, CLOSED)
          return true
        },
        (error: unknown) => {
          // Another writer saved since (a 409): nothing was written, and
          // nothing saves until the person picks.
          if (isConflict(error)) this.set(key, { ...open, status: 'open', conflict: true, error: conflictMessage(config) })
          else this.set(key, { ...open, status: 'open', error: messageOf(error), fieldErrors: fieldErrorsOf(config, error) })
          return false
        },
      )
      .finally(() => this.saving.delete(key))
    this.saving.set(key, save)
    return save
  }

  private async commitAutosaved(key: string, draft?: unknown): Promise<boolean> {
    if (this.state(key).status === 'closed') return true
    if (draft !== undefined) this.change(key, draft)
    const saved = await this.flush(key)
    const now = this.state(key)
    if (now.status === 'closed') return true
    // Typed again while that save was in flight: its own save follows.
    if (!saved || !this.isEqual(key)(now.draft, now.initial)) return false
    if (!this.always.has(key)) this.set(key, CLOSED)
    return true
  }

  private schedule(key: string) {
    this.clearTimer(key)
    this.timers.set(
      key,
      setTimeout(
        () => {
          this.timers.delete(key)
          void this.flush(key)
        },
        this.hurried ? 0 : this.autosaveDelay,
      ),
    )
  }

  /**
   * The page is hidden (another tab, a phone's home screen): while it
   * is, an autosave goes without the pause, and one waiting goes now.
   */
  hurry(hidden: boolean) {
    this.hurried = hidden
    if (hidden) for (const key of [...this.timers.keys()]) void this.flush(key)
  }

  // A value this field sent: its echo from the server isn't a change elsewhere.
  private remember(key: string, value: unknown) {
    this.sent.set(key, [...(this.sent.get(key) ?? []), value].slice(-ECHOES))
  }

  // The latest value this field sent that `value` is, as sent or as the
  // server normalised it: its place in `sent`, or -1.
  private sentAt(key: string, value: unknown, isEqual: (a: unknown, b: unknown) => boolean) {
    return (this.sent.get(key) ?? [])
      .map(
        (sent) =>
          isEqual(value, sent) ||
          (typeof value === 'string' && typeof sent === 'string' && normalisedText(value) === normalisedText(sent)),
      )
      .lastIndexOf(true)
  }

  // Whether `value` is one of this field's saves coming back. The ones sent
  // before it are done with: saves are answered in turn, so any of those
  // texts seen after this isn't an echo. This one is kept, as it can come
  // back twice (as sent, then normalised).
  private cameBack(key: string, value: unknown, isEqual: (a: unknown, b: unknown) => boolean) {
    const at = this.sentAt(key, value, isEqual)
    if (at === -1) return false
    this.sent.set(key, (this.sent.get(key) ?? []).slice(at))
    return true
  }

  // The field starts over from a value saved elsewhere: what it sent before
  // is no longer what the server has, so none of it is an echo to come.
  // With a save in flight, its own still is.
  private forgetSent(key: string) {
    if (!this.autosaving.has(key)) this.sent.delete(key)
  }

  private clearTimer(key: string) {
    clearTimeout(this.timers.get(key))
    this.timers.delete(key)
  }

  /**
   * Saves an autosaving field's latest draft now. With a save in flight,
   * it waits behind it (one save queued, however many changes), then
   * sends whatever the draft is by then. Resolves true once the draft it
   * sent is saved (or there was nothing to send).
   */
  private flush(key: string): Promise<boolean> {
    // Typing an editor holds back is reported first.
    flushPendingEdits()
    this.clearTimer(key)
    const inFlight = this.autosaving.get(key)
    if (inFlight) {
      let next = this.queued.get(key)
      if (!next) {
        next = inFlight.promise.then((saved) => {
          this.queued.delete(key)
          // A failed save isn't sent again as it was: only something new is.
          const now = this.state(key)
          if (!saved && now.status !== 'closed' && this.isEqual(key)(now.draft, inFlight.draft)) return false
          return this.flush(key)
        })
        this.queued.set(key, next)
      }
      return next
    }

    const state = this.state(key)
    if (state.status !== 'open') return Promise.resolve(state.status === 'closed')
    const config = this.configs.get(key)?.()
    if (!config) return Promise.resolve(false)
    if (state.problem || state.conflict) {
      this.set(key, { ...state, error: state.problem ?? state.error ?? conflictMessage(config) })
      return Promise.resolve(false)
    }
    const isEqual = config.isEqual ?? sameAsJson
    if (isEqual(state.draft, state.initial)) {
      if (state.error !== null) {
        // Typed back to what's saved after a save failed: that save's text
        // isn't on screen any more, so the server having it after all is a change.
        this.sent.set(key, (this.sent.get(key) ?? []).slice(0, this.sentAt(key, state.initial, isEqual) + 1))
        this.set(key, { ...state, error: null })
      }
      return Promise.resolve(true)
    }
    const parsed = config.schema ? config.schema.safeParse(state.draft) : { success: true as const, data: state.draft }
    if (!parsed.success) {
      const fieldErrors = fieldErrorsOf(config, parsed.error)
      this.set(key, { ...state, error: parsed.error.issues[0]?.message ?? 'Check this value.', fieldErrors })
      return Promise.resolve(false)
    }

    return this.startFlight(key, state, config, parsed.data, () => config.save(parsed.data))
  }

  // Sends an autosaving field's draft (`data`, the schema's output of it)
  // with `send`, as the field's save in flight. A save it overtakes (a
  // leaving save sent at once) is marked, so its answer changes nothing.
  private startFlight(
    key: string,
    state: OpenFieldState,
    config: EditFieldConfig,
    data: unknown,
    send: () => Promise<unknown>,
    leaving = false,
  ): Promise<boolean> {
    const isEqual = config.isEqual ?? sameAsJson
    const sent = state.draft
    this.remember(key, sent)
    if (data !== sent) this.remember(key, data)
    this.set(key, { ...state, error: null, fieldErrors: undefined, autosave: 'saving' })
    const before = this.autosaving.get(key)
    if (before) this.overtaken.add(before)
    const flight: InFlight = { promise: Promise.resolve(true), draft: sent, data, leaving }
    flight.promise = send()
      .then(
        () => {
          this.confirmed.set(key, data)
          if (this.overtaken.has(flight)) return true
          const now = this.state(key)
          if (now.status === 'open') {
            const status = isEqual(now.draft, sent) ? 'saved' : this.queued.has(key) ? 'saving' : undefined
            this.set(key, { ...now, initial: sent, error: null, fieldErrors: undefined, autosave: status })
          }
          return true
        },
        (error: unknown) => {
          flight.failure = isConflict(error) ? conflictMessage(config) : messageOf(error)
          // Overtaken by a leaving save, which holds these words too: its
          // own answer says whether they're saved.
          if (this.overtaken.has(flight)) return false
          const now = this.state(key)
          if (now.status !== 'open') return false
          // Another writer saved since (a 409): nothing was written, and
          // nothing saves until the person picks.
          if (isConflict(error)) {
            this.clearTimer(key)
            this.set(key, { ...now, conflict: true, overlap: false, error: conflictMessage(config), fieldErrors: undefined, autosave: undefined })
          } else this.set(key, { ...now, error: messageOf(error), fieldErrors: fieldErrorsOf(config, error), autosave: undefined })
          return false
        },
      )
      .finally(() => {
        if (this.autosaving.get(key) === flight) this.autosaving.delete(key)
      })
    this.autosaving.set(key, flight)
    return flight.promise
  }

  /**
   * The save sent as the page goes, for a field that gives `saveChange`:
   * the change since each text the server may have, sent at once, even
   * with a save in flight. Anything else (no `saveChange`, not text, a
   * change over the keepalive cap, a problem or a conflict) saves as
   * `flush` does.
   */
  private flushLeaving(key: string): Promise<boolean> {
    flushPendingEdits()
    this.clearTimer(key)
    const state = this.state(key)
    const config = this.configs.get(key)?.()
    if (state.status !== 'open' || !config?.saveChange || state.problem || state.conflict) return this.flush(key)
    const { saveChange } = config
    const parsed = config.schema ? config.schema.safeParse(state.draft) : { success: true as const, data: state.draft }
    if (!parsed.success || typeof parsed.data !== 'string') return this.flush(key)
    const inFlight = this.autosaving.get(key)
    const isEqual = config.isEqual ?? sameAsJson
    if (!inFlight && isEqual(state.draft, state.initial)) return this.flush(key)
    // Already sent as the page goes (`beforeunload`, then `pagehide`).
    if (inFlight?.leaving && isEqual(state.draft, inFlight.draft)) return inFlight.promise
    const after = parsed.data
    // The texts the server may have: as last read, as last confirmed, and
    // the one in flight (its answer may never be heard).
    const befores = [config.value, this.confirmed.get(key), inFlight?.data].filter(
      (text, at, all): text is string => typeof text === 'string' && all.indexOf(text) === at,
    )
    if (befores.length === 0) return this.flush(key)
    const bytesOf = (changes: TextChange[]) => new TextEncoder().encode(JSON.stringify(changes)).length
    let changes = befores.map((before) => textChangeByLine(before, after))
    if (bytesOf(changes) > LINES_MAX_BYTES) {
      changes = befores.map((before) => textChange(before, after))
      // Past the cap the change can't be kept alive either: whole, in turn.
      if (bytesOf(changes) > KEEPALIVE_MAX_BYTES) return this.flush(key)
    }
    return this.startFlight(key, state, config, after, () => saveChange(changes), true)
  }

  /**
   * Saves an autosaving field's draft now, without waiting for the pause
   * (Ctrl/Cmd+S), and leaves it open. Resolves true once it's saved, or
   * there was nothing to save.
   */
  saveNow(key: string): Promise<boolean> {
    if (!this.autosaves(key)) return Promise.resolve(false)
    return this.flush(key)
  }

  /**
   * Saves every autosaving field that holds something unsaved, now
   * (leaving the page), and waits for any other field's save in flight.
   * Resolves true once nothing unsaved is left. `leaving`: the page is
   * going (closing, reloading, hidden), so a field with `saveChange` sends
   * its change at once, even with a save in flight.
   */
  async saveAll(options: { leaving?: boolean } = {}): Promise<boolean> {
    flushPendingEdits()
    const keys = this.unsaved().filter((key) => this.autosaves(key))
    const save = (key: string) => (options.leaving ? this.flushLeaving(key) : this.flush(key))
    const results = await Promise.all([...keys.map(save), ...this.saving.values(), ...this.detached])
    return results.every(Boolean) && !this.dirty
  }

  /**
   * The field's saved value (its config's `value`) may have changed
   * elsewhere: another tab, a phone, an AI chat, the form. Call it whenever
   * the value changes. An open autosaving field with nothing of its own unsaved or
   * saving shows it, starting its control over (`revision`): true when it
   * did, so the caret can be put back. One with unsaved typing gets a
   * conflict (`conflict`, its message), and nothing saves until the person
   * picks. The field's own save coming back, as sent or as the server
   * normalised it (trimmed), is no change: the control keeps its text and
   * its undo. A text it sent before its last save, saved again elsewhere
   * once that save has come back, is a change.
   */
  refresh(key: string): boolean {
    // Typing an editor holds back counts as unsaved (a conflict, not a reload).
    flushPendingEdits()
    const state = this.state(key)
    const config = this.configs.get(key)?.()
    // Only a field that saves itself (notes): a field opened by a click
    // holds its draft until it's saved, and a control that saves each
    // pick itself (MultiPick) changes the value it shows while open.
    if (state.status === 'closed' || !config || !this.autosaves(key)) return false
    const isEqual = config.isEqual ?? sameAsJson
    const seen = this.seen.has(key) ? this.seen.get(key) : state.initial
    // With nothing in flight, the value seen last has answered every save
    // it can: typed away and back, the last save changed nothing to see.
    if (!this.autosaving.has(key)) this.cameBack(key, seen, isEqual)
    if (isEqual(config.value, seen)) return false
    this.seen.set(key, config.value)
    if (this.cameBack(key, config.value, isEqual) || isEqual(config.value, state.initial)) return false
    const busy = this.timers.has(key) || this.autosaving.has(key) || this.queued.has(key) || state.status === 'saving'
    const clean = !busy && state.error === null && state.problem === null && isEqual(state.draft, state.initial)
    if (!clean) {
      // Already a conflict ("keep mine" found an overlap): the new value is
      // what it's now against, and the person picks again.
      this.set(key, { ...state, conflict: true, overlap: false, error: conflictMessage(config) })
      return false
    }
    this.forgetSent(key)
    const revision = (state.revision ?? 0) + 1
    this.set(key, { status: 'open', draft: config.value, initial: config.value, error: null, problem: null, revision })
    return true
  }

  /**
   * The saved value changed under this field's unsaved typing, as a
   * server's conflict answer says. A save refused with a 409 (AppError
   * kind `conflict`) does this itself. Nothing saves until the person picks.
   */
  markConflict(key: string) {
    const state = this.state(key)
    if (state.status === 'closed') return
    this.clearTimer(key)
    this.set(key, { ...state, status: 'open', conflict: true, error: conflictMessage(this.configs.get(key)?.()), autosave: undefined })
  }

  /**
   * A conflict, answered "keep mine". With a `rebase`, what's typed is laid
   * onto the value saved elsewhere and the control starts over showing
   * both (`revision`) as it saves; if both changed the same part it stays
   * a conflict (`overlap`), and keeping mine again saves what's typed over
   * theirs. Without a `rebase`, what's typed saves over it. The save
   * carries the record's latest version, so a writer that saved again
   * meanwhile is another conflict, not an overwrite.
   */
  keepMine(key: string): Promise<boolean> {
    const state = this.state(key)
    const config = this.configs.get(key)?.()
    if (state.status !== 'open' || !state.conflict || !config) return Promise.resolve(false)
    let draft = state.draft
    let revision = state.revision
    if (config.rebase && !state.overlap) {
      const merged = config.rebase(state.initial, state.draft, config.value)
      if (merged === null || merged === undefined) {
        this.set(key, { ...state, overlap: true, error: OVERLAP_MESSAGE })
        return Promise.resolve(false)
      }
      if (!(config.isEqual ?? sameAsJson)(merged, state.draft)) {
        draft = merged
        revision = (state.revision ?? 0) + 1
      }
    }
    this.seen.set(key, config.value)
    this.forgetSent(key)
    this.set(key, { ...state, draft, revision, conflict: false, overlap: false, error: null, initial: config.value })
    return this.autosaves(key) ? this.flush(key) : this.commit(key)
  }

  /** A conflict, answered "show the saved one": what's typed goes, and the control starts over from the saved value. */
  takeSaved(key: string) {
    const state = this.state(key)
    const config = this.configs.get(key)?.()
    if (state.status !== 'open' || !state.conflict || !config) return
    this.clearTimer(key)
    this.forgetSent(key)
    const revision = (state.revision ?? 0) + 1
    this.set(key, { status: 'open', draft: config.value, initial: config.value, error: null, problem: null, revision })
  }

  /**
   * Esc: closes and shows the saved value again. Not while a save is in
   * flight, and never for an always-editable field. An autosaving field
   * never reverts: what it holds unsaved is saved, and it closes once
   * saved (`commit`).
   */
  cancel(key: string) {
    flushPendingEdits()
    const state = this.state(key)
    if (state.status !== 'open' || this.always.has(key)) return
    if (this.autosaves(key)) {
      void this.commit(key)
      return
    }
    this.clearTimer(key)
    this.set(key, CLOSED)
  }

  /** Leaving the page anyway: whatever is open is dropped, and nothing waiting to autosave is sent. */
  discard() {
    // Reported now, so nothing held back lands after it's dropped.
    flushPendingEdits()
    for (const key of [...this.timers.keys()]) this.clearTimer(key)
    if (this.openKey !== null && this.state(this.openKey).status === 'open') this.set(this.openKey, CLOSED)
    for (const key of this.always) {
      const state = this.state(key)
      if (state.status === 'open') this.set(key, { ...state, draft: state.initial, error: null, problem: null, conflict: false, overlap: false, autosave: undefined })
    }
  }
}
