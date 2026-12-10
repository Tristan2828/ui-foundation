// One form field, bound to the form by its name: the label (with the
// required mark), the control, a hint and the error under it, in one
// line of JSX. It's the Field + FieldLabel + Controller + FieldDescription
// + FieldError block, with the form standard's rules built in:
//
// - The control's id is tied to its label (`id`, given to the render
//   function), so a click on the label reaches it and a screen reader
//   names it.
// - `required` draws FieldLabel's mark (and `aria-required` on the
//   control); nothing on an optional field.
// - Invalid, the Field is marked `data-invalid` (EntityForm's "N to fix"
//   and its move to the first problem read it), and `aria` gives the
//   control `aria-invalid` and `aria-describedby` (the hint and the
//   error). The package's own controls take `invalid` instead.
// - The error is under the control, in the field's own words from the
//   schema.
//
// The form is found by `control`, else from the EntityForm or FormDialog
// given `form={form}`, else from react-hook-form's FormProvider.
import { useId, type ReactNode } from 'react'
import {
  useController,
  useFormContext,
  type Control,
  type ControllerFieldState,
  type ControllerRenderProps,
  type FieldPath,
  type FieldValues,
  type UseControllerProps,
  type UseFormReturn,
} from 'react-hook-form'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import type { FieldKind, FieldSize } from '@/lib/field-rows'
import { useChromeControl } from './form-source'

export type FormFieldRenderProps<TValues extends FieldValues, TName extends FieldPath<TValues>> = {
  /** react-hook-form's field: `value`, `onChange`, `onBlur`, `name`, `ref`. */
  field: ControllerRenderProps<TValues, TName>
  fieldState: ControllerFieldState
  /** The control's id, the one the label names. */
  id: string
  /** The field has an error: the package's controls take it as `invalid`. */
  invalid: boolean
  /** For a plain input or a control of your own: `aria-invalid` and `aria-describedby`. */
  aria: { 'aria-invalid'?: true; 'aria-describedby'?: string }
}

export type FormFieldProps<TValues extends FieldValues, TName extends FieldPath<TValues>> = {
  /** The field's name in the form's values. */
  name: TName
  /** "Due Date": Title Case, above the control. */
  label: ReactNode
  /** One short line, only where the label can't say it. */
  hint?: ReactNode
  /** The required mark on the label, and `aria-required` on the control. */
  required?: boolean
  /** How much it holds, as on Field: `s`, `m`, `l`, or `full` (the default). */
  size?: FieldSize
  /** Keep this short field on a row of its own. */
  solo?: boolean
  /** A date, a number or a choice, as on Field, for a control that doesn't mark itself. */
  kind?: FieldKind
  /** The form's control. Leave it out inside an EntityForm or FormDialog given `form`, or a FormProvider. */
  control?: Control<TValues>
  /** Rules for a form with no schema (react-hook-form's `rules`); with a schema, leave it out. */
  rules?: UseControllerProps<TValues, TName>['rules']
  /** The control's id. Defaults to one made for this field. */
  id?: string
  /** Draws the control: spread `field` (and `aria` on a plain input), give it `id`. */
  children: (props: FormFieldRenderProps<TValues, TName>) => ReactNode
  className?: string
}

export function FormField<TValues extends FieldValues = FieldValues, TName extends FieldPath<TValues> = FieldPath<TValues>>({
  name,
  label,
  hint,
  required = false,
  size,
  solo,
  kind,
  control: given,
  rules,
  id: givenId,
  children,
  className,
}: FormFieldProps<TValues, TName>) {
  const fromChrome = useChromeControl() as Control<TValues> | null
  // Null outside a FormProvider, whatever its type says.
  const fromProvider = useFormContext<TValues>() as UseFormReturn<TValues> | null
  const control = given ?? fromChrome ?? fromProvider?.control
  if (!control) throw new Error(`FormField "${name}": no form. Give it \`control\`, or put it in an EntityForm or FormDialog given \`form\`, or a FormProvider.`)
  const { field, fieldState } = useController<TValues, TName>({ name, control, rules })
  const made = useId()
  const id = givenId ?? `${made}-${name.replace(/\W/g, '-')}`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const invalid = fieldState.invalid
  const describedBy = [hint ? hintId : null, invalid ? errorId : null].filter(Boolean).join(' ') || undefined
  return (
    <Field size={size} solo={solo} kind={kind} data-invalid={invalid || undefined} className={className}>
      <FieldLabel htmlFor={id} required={required}>
        {label}
      </FieldLabel>
      {children({ field, fieldState, id, invalid, aria: { 'aria-invalid': invalid || undefined, 'aria-describedby': describedBy } })}
      {hint && <FieldDescription id={hintId}>{hint}</FieldDescription>}
      <FieldError id={errorId} errors={[fieldState.error]} />
    </Field>
  )
}
