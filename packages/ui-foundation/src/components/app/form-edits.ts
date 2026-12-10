// A record's edits in place, built from its form (add-an-entity.md "The
// record view"): the form's values, its schema, its conversion to what
// it sends, and the record's update. Each field edited in place is then
// checked by the form's own rule for it, in its words, and saves the way
// the form would: the record's form values with that one field swapped
// in, converted with `toWire`, and only the wire keys that came out
// different are sent. A form field that writes two wire keys, or a wire
// key named differently, needs nothing of its own; `together` names wire
// keys that must travel as a pair whichever of them changed.
//
// `edit(name, { kind, control })` is a field with the form's own control;
// `preset(name, inPlace.select({ … }))` an `inPlace` preset (its control
// and how it reads at rest) with the form's value, rule and save. A
// preset's draft for "none" is `null`, a form's is `''`: the preset's
// draft goes through the form's rule as `''`. `save(name)` is a field's
// save on its own, for a control saved another way (a switch).
import type { EditInPlace, EditInPlaceOptions, EditKind } from './edit-in-place'

type Rule = NonNullable<EditInPlace['schema']>

export type FormEditsOptions<V extends Record<string, unknown>> = {
  /** The record as the form holds it (`widgetToFormValues(widget)`). */
  values: V
  /** The form's schema: its `shape` holds each field's rule. */
  schema: { shape: object; safeParse: (value: unknown) => { success: boolean; data?: unknown } }
  /** The form's conversion of its checked values to the update it sends (`formValuesToWidgetUpdate`). */
  toWire: (values: V) => object
  /** Sends an update of only the keys that changed: the record's update (`mutateAsync`). Rejects with the AppError. */
  save: (update: Record<string, unknown>) => Promise<unknown>
  /** Wire keys sent together, whichever of them changed (`[['startsOn', 'endsOn']]`). */
  together?: readonly (readonly string[])[]
}

/** A field with the form's own control: what `editInPlace` takes, less the value, rule and save the form gives. */
export type FormEditSetup<TDraft> = Omit<EditInPlaceOptions<TDraft, unknown>, 'value' | 'schema' | 'save' | 'kind'> & {
  kind: EditKind
}

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

export function formEdits<V extends Record<string, unknown>>({ values, schema, toWire, save, together = [] }: FormEditsOptions<V>) {
  // The record as the form would send it. A value the form would refuse
  // today (an old import) still converts: only the edited field's rule
  // decides its save.
  const parsed = schema.safeParse(values)
  const base = (parsed.success ? parsed.data : values) as V
  const current = toWire(base) as Record<string, unknown>
  const rules = schema.shape as Partial<Record<keyof V, Rule>>

  const saveField =
    <K extends keyof V>(name: K) =>
    (value: unknown): Promise<unknown> => {
      const next = toWire({ ...base, [name]: value }) as Record<string, unknown>
      const differ = Object.keys(next).filter((key) => !same(next[key], current[key]))
      const send = new Set(differ)
      // A group joins only for a key that really changed, so groups sharing a key don't chain.
      for (const group of together) {
        if (group.some((key) => differ.includes(key))) for (const key of group) if (key in next) send.add(key)
      }
      if (send.size === 0) return Promise.resolve()
      return save(Object.fromEntries([...send].map((key) => [key, next[key]])))
    }

  return {
    /** The field's value as the form holds it, its rule and its save. */
    field: <K extends keyof V>(name: K) => ({ value: values[name], schema: rules[name], save: saveField(name) }),
    /** The field edited with the form's own control (`WidgetNameInput`), checked by the form's rule. */
    edit: <K extends keyof V>(name: K, setup: FormEditSetup<V[K]>): EditInPlace =>
      ({ ...setup, value: values[name], schema: rules[name], save: saveField(name) }) as EditInPlace,
    /**
     * An `inPlace` preset, made with the field's value and any `save`
     * (it's replaced), with the form's rule and save: its control and how
     * it reads at rest stay the preset's. Its "none" (`null`) reaches the
     * rule as the form's `''`.
     */
    preset: <K extends keyof V>(name: K, preset: EditInPlace): EditInPlace => {
      const rule = rules[name]
      const toForm = (draft: unknown) => draft ?? ''
      return {
        ...preset,
        schema: { safeParse: (draft) => (rule ? rule.safeParse(toForm(draft)) : { success: true, data: toForm(draft) }) },
        save: saveField(name),
      }
    },
    /** The field's save on its own (`save('inStock')(true)`), for a control saved some other way. */
    save: saveField,
  }
}

/** A record's edits, given its form's values. */
export type FormEdits<V extends Record<string, unknown>> = ReturnType<typeof formEdits<V>>
