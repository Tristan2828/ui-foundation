// A signed-in person changing their own password (POST /auth/password, an
// optional path an app includes with the backend's `password_router`).
// Built like register.tsx, on FieldGroup/Field directly rather than
// EntityForm: there is no record and nowhere to cancel back to.
//
// - ChangePasswordForm is the card: Current Password, New Password and
//   Confirm New Password. The two new ones are compared here; the server's
//   field errors (a wrong current password, a too-short new one) land on
//   their fields, anything else (too many attempts, the server down) shows
//   under them. On success the fields clear and a toast says so.
// - ChangePasswordRoute is the page around it, for an app that routes to
//   it inside AppShell (the template mounts it at /account/password). An
//   app with a settings page puts the form in a group of its own instead.
import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { cn } from 'cn'
import type { AppError } from '@/api/contracts'
import { useAuth } from '@/auth/use-auth'
import { ErrorState } from '@/components/app/error-state'
import { notify } from '@/components/app/notify'
import { PasswordInput } from '@/components/app/password-input'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import {
  CHANGE_PASSWORD_FORM_DEFAULTS,
  changePasswordFormSchema,
  type ChangePasswordFormValues,
} from './change-password-schema'

export type ChangePasswordFormProps = {
  /** After the password has changed (the toast has already said so). */
  onChanged?: () => void
  className?: string
}

/** The Change Password card. Needs `AuthProvider` (inside `FoundationProviders`). */
export function ChangePasswordForm({ onChanged, className }: ChangePasswordFormProps) {
  const { changePassword, user } = useAuth()
  const id = useId()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<AppError | null>(null)

  const form = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: CHANGE_PASSWORD_FORM_DEFAULTS,
  })
  const { errors } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    if (!changePassword) throw new Error('ChangePasswordForm works inside AuthProvider.')
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      await changePassword(values.currentPassword, values.newPassword)
      form.reset(CHANGE_PASSWORD_FORM_DEFAULTS)
      notify.done('Changed', 'your password')
      onChanged?.()
    } catch (err) {
      const error = err as AppError
      const onFields = error.kind === 'validation' ? Object.entries(error.fieldErrors ?? {}) : []
      const known = onFields.filter(([field]) => field === 'currentPassword' || field === 'newPassword')
      for (const [field, messages] of known) {
        form.setError(field as 'currentPassword' | 'newPassword', { message: messages[0] }, { shouldFocus: true })
      }
      if (known.length === 0 || known.length < onFields.length) setSubmitError(error)
    } finally {
      setIsSubmitting(false)
    }
  })

  return (
    <Card className={cn('w-full max-w-sm', className)}>
      <CardHeader>
        <CardTitle>Change Password</CardTitle>
        <CardDescription>You'll stay signed in here, and be signed out everywhere else.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
          {/* For password managers: the account the new password is for.
              Never shown, never focused. */}
          <Input type="email" autoComplete="username" value={user?.email ?? ''} readOnly hidden tabIndex={-1} />
          <FieldGroup>
            <Field data-invalid={!!errors.currentPassword}>
              <FieldLabel htmlFor={`${id}-current`}>Current Password</FieldLabel>
              <PasswordInput
                id={`${id}-current`}
                autoComplete="current-password"
                aria-invalid={!!errors.currentPassword}
                {...form.register('currentPassword')}
              />
              <FieldError errors={[errors.currentPassword]} />
            </Field>

            <Field data-invalid={!!errors.newPassword}>
              <FieldLabel htmlFor={`${id}-new`}>New Password</FieldLabel>
              <PasswordInput
                id={`${id}-new`}
                autoComplete="new-password"
                aria-invalid={!!errors.newPassword}
                {...form.register('newPassword')}
              />
              <FieldError errors={[errors.newPassword]} />
            </Field>

            <Field data-invalid={!!errors.confirmNewPassword}>
              <FieldLabel htmlFor={`${id}-confirm`}>Confirm New Password</FieldLabel>
              <PasswordInput
                id={`${id}-confirm`}
                autoComplete="new-password"
                aria-invalid={!!errors.confirmNewPassword}
                {...form.register('confirmNewPassword')}
              />
              <FieldError errors={[errors.confirmNewPassword]} />
            </Field>
          </FieldGroup>

          {submitError && <ErrorState error={submitError} />}

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting && <Spinner className="size-4" />}
            Change Password
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

/** The page: a heading and the form, for a route inside `AppShell` (`/account/password`). */
export function ChangePasswordRoute() {
  return (
    <>
      <h1 className="sr-only">Change Password</h1>
      <ChangePasswordForm />
    </>
  )
}
