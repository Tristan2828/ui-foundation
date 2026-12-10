/**
 * How many problems react-hook-form's `formState.errors` hold: one per
 * field, one per list's own (`root`), however deep (EntityForm's
 * "N to fix").
 */
export function countFormErrors(errors: unknown): number {
  if (!errors || typeof errors !== 'object') return 0
  const entry = errors as Record<string, unknown>
  if (typeof entry.type === 'string' || typeof entry.message === 'string') return 1
  let count = 0
  for (const [key, value] of Object.entries(entry)) {
    if (key === 'ref') continue
    count += countFormErrors(value)
  }
  return count
}

/**
 * A 422's `fieldErrors` put on the form's own fields (`fields`: the form's
 * default values, or any object keyed by its field names), each field's
 * first message. True when something is left that no field shows: a
 * sentence with no field errors at all (the server refusing a rule), or a
 * field the form doesn't have. The caller then shows the error's message
 * for the whole form.
 */
export function placeFieldErrors(
  fieldErrors: Record<string, string[]>,
  fields: object,
  setError: (field: string, message: string) => void,
): boolean {
  const entries = Object.entries(fieldErrors)
  let leftOver = entries.length === 0
  for (const [field, messages] of entries) {
    if (field in fields && messages.length > 0) setError(field, messages[0])
    else leftOver = true
  }
  return leftOver
}
