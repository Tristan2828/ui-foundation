// A dialog that asks for one name: the commonest small form. A list's New
// ("New Topic"), a picker's Create (the typed name filled in), Rename
// (the current name filled in). It's a FormDialog with one required text
// field (FormField), so it keeps the dialogs' standard: the name trimmed
// and required ("Give it a name"), at most `maxLength`, Enter saves, a
// failed save in the dialog with Try Again and what was typed kept, a
// name the server refuses (a 422 on the field) under the field, and
// "Discard your changes?" once something was typed.
//
// Each time it opens it starts again from `defaultName`. On a save that
// resolves it closes itself (`onOpenChange(false)`); `onSave` does the
// rest (opens the new record, picks it in the picker).
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import type { AppError } from '@/api/contracts'
import { Input } from '@/components/ui/input'
import { FormDialog } from './form-dialog'
import { FormField } from './form-field'

export type NameDialogProps = {
  /** "New Topic", "Rename Note": the dialog's name. */
  title: string
  /** "Add Topic", "Save": the submit button's words. */
  submitLabel: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * Saves the name (trimmed). Resolve when it's saved: the dialog closes.
   * Reject with the AppError: a 422 whose `fieldErrors` names `field`
   * shows under the field, anything else in the dialog with Try Again.
   */
  onSave: (name: string) => Promise<unknown> | void
  /** What's in the box when it opens: the typed name from a picker, the current one for Rename. */
  defaultName?: string
  /** The field's label. Defaults to "Name". */
  label?: string
  /** The field's key in a 422's `fieldErrors`. Defaults to `"name"`. */
  field?: string
  /** The longest name the API takes. */
  maxLength?: number
  /** What an empty name says. Defaults to "Give it a name". */
  emptyMessage?: string
  /** One short line under the title, only where the title can't say it. */
  description?: string
}

type Values = { name: string }

function isAppError(value: unknown): value is AppError {
  return typeof value === 'object' && value !== null && 'kind' in value && 'message' in value
}

export function NameDialog({
  title,
  submitLabel,
  open,
  onOpenChange,
  onSave,
  defaultName = '',
  label = 'Name',
  field = 'name',
  maxLength,
  emptyMessage = 'Give it a name',
  description,
}: NameDialogProps) {
  const form = useForm<Values>({ defaultValues: { name: defaultName } })
  const [submitError, setSubmitError] = useState<AppError | null>(null)
  // Each opening starts with no error from the last one…
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setSubmitError(null)
  }
  // …and from `defaultName`.
  useEffect(() => {
    if (open) form.reset({ name: defaultName })
  }, [open, defaultName, form])

  const submit = form.handleSubmit(async ({ name }) => {
    setSubmitError(null)
    try {
      await onSave(name.trim())
      form.reset({ name: name.trim() })
      onOpenChange(false)
    } catch (error) {
      const refused = isAppError(error) && error.kind === 'validation' ? error.fieldErrors?.[field]?.[0] : undefined
      if (refused) form.setError('name', { type: 'server', message: refused }, { shouldFocus: true })
      else setSubmitError(isAppError(error) ? error : { kind: 'server', message: "Couldn't save. Try again." })
    }
  })

  return (
    <FormDialog
      title={title}
      description={description}
      open={open}
      onOpenChange={onOpenChange}
      onSubmit={(event) => void submit(event)}
      form={form}
      submitLabel={submitLabel}
      submitError={submitError}
    >
      <FormField<Values, 'name'>
        name="name"
        label={label}
        required
        rules={{
          validate: (value) => {
            const name = value.trim()
            if (!name) return emptyMessage
            if (maxLength !== undefined && name.length > maxLength) return `Keep it to ${maxLength} characters`
            return true
          },
        }}
      >
        {({ field: input, id, aria }) => (
          <Input id={id} autoComplete="off" maxLength={maxLength} {...aria} {...input} />
        )}
      </FormField>
    </FormDialog>
  )
}

