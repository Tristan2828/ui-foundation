import { useCallback, useState, useSyncExternalStore } from 'react'
import type { FoldHeading } from '@/lib/markdown-fold'

// The headings folded in a text (src/lib/markdown-fold.ts), remembered on
// this device under the text's `foldKey` (localStorage, a JSON list of
// heading ids). <Markdown>, the rich-text editor and NotesOutline given
// the same key share it: fold a section in one and it folds in the
// others, in another tab too. Where storage is blocked (a private window,
// a sandboxed iframe) it still works for the page's life, kept in memory.
//
// createFoldStore takes the storage, so the rules are unit tested against
// a fake one (tests/fold-store.test.ts).

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export type FoldStore = {
  /** The ids folded under `key`: the same set until it changes. */
  get: (key: string) => ReadonlySet<string>
  set: (key: string, folded: ReadonlySet<string>) => void
  subscribe: (key: string, listener: () => void) => () => void
  /** Another tab changed `key` (a `storage` event): re-read it. */
  changedElsewhere: (key: string) => void
}

const NONE: ReadonlySet<string> = new Set()

function parse(stored: string | null | undefined): ReadonlySet<string> {
  if (!stored) return NONE
  try {
    const ids: unknown = JSON.parse(stored)
    return Array.isArray(ids) ? new Set(ids.filter((id): id is string => typeof id === 'string')) : NONE
  } catch {
    return NONE
  }
}

export function createFoldStore(getStorage: () => StorageLike | undefined): FoldStore {
  // Each key's set as last read or set: one object per state, so React
  // sees a change only when there is one.
  const current = new Map<string, ReadonlySet<string>>()
  const listeners = new Map<string, Set<() => void>>()

  const notify = (key: string) => {
    for (const listener of listeners.get(key) ?? []) listener()
  }

  return {
    get(key) {
      let folded = current.get(key)
      if (!folded) {
        try {
          folded = parse(getStorage()?.getItem(key))
        } catch {
          folded = NONE
        }
        current.set(key, folded)
      }
      return folded
    },
    set(key, folded) {
      const next = new Set(folded)
      current.set(key, next)
      try {
        if (next.size === 0) getStorage()?.removeItem(key)
        else getStorage()?.setItem(key, JSON.stringify([...next]))
      } catch {
        // Storage blocked or full: remembered in memory for this page only.
      }
      notify(key)
    },
    subscribe(key, listener) {
      let set = listeners.get(key)
      if (!set) listeners.set(key, (set = new Set()))
      set.add(listener)
      return () => set.delete(listener)
    },
    changedElsewhere(key) {
      if (!current.has(key)) return
      current.delete(key)
      notify(key)
    },
  }
}

export const foldStore = createFoldStore(() => (typeof window === 'undefined' ? undefined : window.localStorage))
let listeningForOtherTabs = false

export function listenForOtherTabs() {
  if (listeningForOtherTabs || typeof window === 'undefined') return
  listeningForOtherTabs = true
  window.addEventListener('storage', (event) => {
    if (event.key !== null) foldStore.changedElsewhere(event.key)
  })
}

/**
 * `[folded, setFolded]`: the heading ids folded under `foldKey`, shared
 * with everything else given that key. Without a key it's plain state,
 * forgotten with the page.
 */
export function useFolds(foldKey: string | undefined): readonly [ReadonlySet<string>, (folded: ReadonlySet<string>) => void] {
  const [local, setLocal] = useState<ReadonlySet<string>>(NONE)
  const subscribe = useCallback(
    (listener: () => void) => {
      if (foldKey === undefined) return () => {}
      listenForOtherTabs()
      return foldStore.subscribe(foldKey, listener)
    },
    [foldKey],
  )
  const stored = useSyncExternalStore(
    subscribe,
    () => (foldKey === undefined ? NONE : foldStore.get(foldKey)),
    () => NONE,
  )
  const set = useCallback(
    (folded: ReadonlySet<string>) => (foldKey === undefined ? setLocal(folded) : foldStore.set(foldKey, folded)),
    [foldKey],
  )
  return [foldKey === undefined ? local : stored, set] as const
}

// The headings of the text a RichTextEditor shows under a `foldKey`, as
// its fold plugin last built them (rich-text-fold.ts), so NotesOutline
// beside it lists them without parsing the Markdown again. Only the page's
// own editors publish here, never storage. Two editors on one key: the one
// that published last is listed, and its headings stay until it goes (or
// another publishes).
//
// An editor that can take the caret to one of its headings (an editable
// one) offers that too, so NotesOutline's jump lands in the text, where
// typing goes on, rather than on a button: the caret of the editor whose
// headings are listed.

/** An editor's way to put its caret at one of its headings, offered under its headings' owner. */
export type HeadingCaret = {
  /** Whether the caret can go to the heading `id` now: the editor is editable and has it. */
  takes: (id: string) => boolean
  /** The caret to the end of the heading `id`'s line, the text focused (not scrolled). */
  put: (id: string) => void
}

export type HeadingStore = {
  /** The headings published under `key`: the same array until they change, `null` with no editor there. */
  get: (key: string) => readonly FoldHeading[] | null
  /** `owner` (an editor) has these headings under `key`. */
  publish: (key: string, owner: object, headings: readonly FoldHeading[]) => void
  /** `owner` is gone: its headings go, if they are the ones published. */
  withdraw: (key: string, owner: object) => void
  subscribe: (key: string, listener: () => void) => () => void
  /** `owner` (an editor) can put its caret at its headings, or no longer can (`null`). */
  offerCaret: (owner: object, caret: HeadingCaret | null) => void
  /** The caret of the editor whose headings are published under `key`, if it offered one. */
  caret: (key: string) => HeadingCaret | null
}

export function createHeadingStore(): HeadingStore {
  const current = new Map<string, { owner: object; headings: readonly FoldHeading[] }>()
  const listeners = new Map<string, Set<() => void>>()
  const carets = new WeakMap<object, HeadingCaret>()
  const notify = (key: string) => {
    for (const listener of listeners.get(key) ?? []) listener()
  }
  return {
    offerCaret(owner, caret) {
      if (caret) carets.set(owner, caret)
      else carets.delete(owner)
    },
    caret(key) {
      const owner = current.get(key)?.owner
      return (owner && carets.get(owner)) ?? null
    },
    get: (key) => current.get(key)?.headings ?? null,
    publish(key, owner, headings) {
      current.set(key, { owner, headings })
      notify(key)
    },
    withdraw(key, owner) {
      if (current.get(key)?.owner !== owner) return
      current.delete(key)
      notify(key)
    },
    subscribe(key, listener) {
      let set = listeners.get(key)
      if (!set) listeners.set(key, (set = new Set()))
      set.add(listener)
      return () => set.delete(listener)
    },
  }
}

export const headingStore = createHeadingStore()

/**
 * The headings of the RichTextEditor showing the text under `foldKey`,
 * as folding sees them, kept current as it's edited (a frame after a
 * heading changes; typing in a paragraph changes nothing). `null` while no
 * editor with that key is mounted.
 */
export function useFoldHeadings(foldKey: string): readonly FoldHeading[] | null {
  const subscribe = useCallback((listener: () => void) => headingStore.subscribe(foldKey, listener), [foldKey])
  const get = () => headingStore.get(foldKey)
  // No editor publishes before hydration, so the server's is the same.
  return useSyncExternalStore(subscribe, get, get)
}
