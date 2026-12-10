// What EntityForm and FormDialog read from an app's form (`form={form}`):
// react-hook-form's `useForm()` result fits it as it is. Stated here,
// structurally, so the package names what it reads and nothing more:
// whether something was typed (the leave guard), the errors (the bar's
// "N to fix") and whether it's saving. With `control` too, the fields
// inside (FormField) find the form without a FormProvider.
import { createContext, useContext } from 'react'
import type { Control, FieldValues } from 'react-hook-form'

export type FormSource = {
  formState: { isDirty: boolean; errors: object; isSubmitting: boolean }
  /** react-hook-form's `control`, handed to the FormFields inside (any form's, so not typed here). */
  control?: object
}

const FormControlContext = createContext<Control<FieldValues> | null>(null)

export const FormControlProvider = FormControlContext.Provider

/** The control a FormSource carries, for FormControlProvider. */
export function controlOf(source: FormSource | undefined): Control<FieldValues> | null {
  return (source?.control as Control<FieldValues> | undefined) ?? null
}

/** The control of the form EntityForm or FormDialog was given, if any. */
export function useChromeControl(): Control<FieldValues> | null {
  return useContext(FormControlContext)
}
