// Where an autosaving field's routine save status shows when the app puts
// it somewhere of its own (a note's top line) rather than under the field.
// The field publishes "saving" and "saved" here (EditableValue's
// `saveStatusPlace`); <SaveStatus> (save-status.tsx) draws them. Only the
// routine states: a refusal, a failed save and a conflict stay under the
// field, where they're pinned in view, since each needs the person to act.
import { useState } from 'react'

/** What a place shows: a save in flight, or the last one landed (when, for its fade). */
export type SaveStatusState = { status: 'saving' | 'saved' | null; savedAt: number }

/** A place for routine save statuses: from `useSaveStatusPlace()`, given to the field and to `<SaveStatus>`. */
export type SaveStatusPlace = {
  /** The field's state, by the field. */
  set(field: string, status: 'saving' | 'saved' | null): void
  get(): SaveStatusState
  subscribe(listener: () => void): () => void
}

function createSaveStatusPlace(): SaveStatusPlace {
  const fields = new Map<string, 'saving' | 'saved' | null>()
  const listeners = new Set<() => void>()
  let state: SaveStatusState = { status: null, savedAt: 0 }
  return {
    set(field, status) {
      const before = fields.get(field) ?? null
      if (before === status) return
      if (status === null) fields.delete(field)
      else fields.set(field, status)
      // Several fields in one place: saving while any is; else saved.
      const all = [...fields.values()]
      const next = all.includes('saving') ? 'saving' : all.includes('saved') ? 'saved' : null
      const savedAt = status === 'saved' ? performance.now() : state.savedAt
      if (next === state.status && savedAt === state.savedAt) return
      state = { status: next, savedAt }
      for (const listener of listeners) listener()
    },
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

/**
 * A place for an autosaving field's routine "Saving…" and "Saved", made
 * once per component: give it to the field (`<EditableValue
 * saveStatusPlace={place}>`) and render `<SaveStatus place={place} />`
 * where it should show (a note's top line).
 */
export function useSaveStatusPlace(): SaveStatusPlace {
  const [place] = useState(createSaveStatusPlace)
  return place
}
