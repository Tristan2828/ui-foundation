// The two steps of signing in, shared by the login screen (routes/login.tsx)
// and the box that asks again over a page (sign-in-ended-box.tsx).
//
// Two steps when the account has TOTP: the password, then a code
// from an authenticator app or a recovery code. No session exists between
// them; the server keeps a pending sign-in for a few minutes, and when it
// has gone (expired, out of tries) it goes back to the password with the
// reason.
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState, type ReactNode } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import type { AppError } from '@/api/contracts'
import type { SignInResult } from '@/auth/auth-context'
import { useAuth } from '@/auth/use-auth'
import { ErrorState } from '@/components/app/error-state'
import { PasswordInput } from '@/components/app/password-input'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { placeFieldErrors } from '@/lib/form-errors'
import {
  LOGIN_FORM_DEFAULTS,
  loginFormSchema,
  recoveryCodeFormSchema,
  totpCodeFormSchema,
  type CodeFormValues,
  type LoginFormValues,
} from './login-schema'

export type SignInStep = 'password' | 'code'

// A refusal for too many attempts holds the submit button until the
// server's Retry-After has passed, so the screen never offers a retry it
// knows will be refused.
function useRateLimitHold(error: AppError | null): boolean {
  // The refusal whose wait has passed; the button holds until it's this one.
  const [released, setReleased] = useState<AppError | null>(null)
  useEffect(() => {
    if (error?.kind !== 'rate_limited') return
    const seconds = error.retryAfterSeconds ?? 60
    const timer = window.setTimeout(() => setReleased(error), seconds * 1000)
    return () => window.clearTimeout(timer)
  }, [error])
  return error?.kind === 'rate_limited' && released !== error
}

/**
 * The steps, one at a time, as `children` lays them out: `form` is the
 * step's own form, `step` which one it is (for the words above it).
 */
export function SignInSteps({
  account,
  registerPath = null,
  focusPassword = false,
  compact = false,
  onSignedIn,
  children,
}: {
  /** The one account that may sign in, by its email: shown, not asked for. */
  account?: string
  /** Where "Create account" links, under the password; `null` for no link. */
  registerPath?: string | null
  /** Puts the caret in the password box, when it turns true and each time that step comes back. */
  focusPassword?: boolean
  /** Refusals drawn small, for a box. */
  compact?: boolean
  onSignedIn: () => void
  children: (parts: { step: SignInStep; form: ReactNode }) => ReactNode
}) {
  const [step, setStep] = useState<SignInStep>('password')
  // Why the screen came back to the password from the code step.
  const [restartReason, setRestartReason] = useState<string | null>(null)

  const onResult = (result: SignInResult) => {
    if (result.status === 'signed-in') {
      onSignedIn()
    } else if (result.status === 'totp') {
      setRestartReason(null)
      setStep('code')
    } else {
      setRestartReason(result.message)
      setStep('password')
    }
  }

  return children({
    step,
    form:
      step === 'password' ? (
        <PasswordStep
          account={account}
          registerPath={registerPath}
          restartReason={restartReason}
          focusPassword={focusPassword}
          compact={compact}
          onResult={onResult}
        />
      ) : (
        <CodeStep
          compact={compact}
          onResult={onResult}
          onStartOver={() => {
            setRestartReason(null)
            setStep('password')
          }}
        />
      ),
  })
}

function PasswordStep({
  account,
  registerPath,
  restartReason,
  focusPassword,
  compact,
  onResult,
}: {
  account: string | undefined
  registerPath: string | null
  restartReason: string | null
  focusPassword: boolean
  compact: boolean
  onResult: (result: SignInResult) => void
}) {
  const { login } = useAuth()
  const location = useLocation()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const held = useRateLimitHold(submitError)

  const form = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { ...LOGIN_FORM_DEFAULTS, email: account ?? LOGIN_FORM_DEFAULTS.email },
  })
  useEffect(() => {
    if (focusPassword) form.setFocus('password')
  }, [form, focusPassword])

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      onResult(await login(values.email, values.password))
    } catch (err) {
      const error = err as AppError
      const allOnFields =
        error.kind === 'validation' &&
        error.fieldErrors &&
        !placeFieldErrors(error.fieldErrors, LOGIN_FORM_DEFAULTS, (field, message) =>
          form.setError(field as keyof LoginFormValues, { message }),
        )
      if (!allOnFields) {
        // 401 lands here as one form-level message — never bound to the
        // email or password field individually, so a failed attempt can't
        // be used to confirm which part was wrong. So does a 429, and a
        // 422 that names no field of this form (a sentence).
        setSubmitError(error)
      }
    } finally {
      setIsSubmitting(false)
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {restartReason && <FieldError>{restartReason}</FieldError>}
      <FieldGroup>
        {account === undefined ? (
          <Field data-invalid={!!form.formState.errors.email}>
            <FieldLabel htmlFor="login-email">Email</FieldLabel>
            <Input
              id="login-email"
              type="email"
              autoComplete="username"
              aria-invalid={!!form.formState.errors.email}
              {...form.register('email')}
            />
            <FieldError errors={[form.formState.errors.email]} />
          </Field>
        ) : (
          <div data-slot="sign-in-account" className="flex min-w-0 flex-col gap-1">
            <span className="text-sm font-medium">Email</span>
            <span className="text-sm break-words text-muted-foreground">{account}</span>
            {/* Whose password this is, for a password manager. */}
            <input type="email" name="username" autoComplete="username" value={account} readOnly hidden />
          </div>
        )}

        <Field data-invalid={!!form.formState.errors.password}>
          <FieldLabel htmlFor="login-password">Password</FieldLabel>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            aria-invalid={!!form.formState.errors.password}
            {...form.register('password')}
          />
          <FieldError errors={[form.formState.errors.password]} />
        </Field>
      </FieldGroup>

      {submitError && <ErrorState error={submitError} size={compact ? 'compact' : 'default'} />}

      <Button type="submit" disabled={isSubmitting || held}>
        {isSubmitting && <Spinner className="size-4" />}
        Sign In
      </Button>

      {registerPath !== null && (
        <Button variant="link" size="sm" nativeButton={false} render={<Link to={registerPath} state={location.state} />}>
          Create Account
        </Button>
      )}
    </form>
  )
}

function CodeStep({
  compact,
  onResult,
  onStartOver,
}: {
  compact: boolean
  onResult: (result: SignInResult) => void
  onStartOver: () => void
}) {
  const [recovery, setRecovery] = useState(false)
  // A fresh form per mode: its own schema, an empty field, and the
  // browser's one-time-code autofill and numeric keypad following the mode.
  return (
    <CodeForm
      key={recovery ? 'recovery' : 'totp'}
      recovery={recovery}
      compact={compact}
      onSwitchMode={() => setRecovery((value) => !value)}
      onResult={onResult}
      onStartOver={onStartOver}
    />
  )
}

function CodeForm({
  recovery,
  compact,
  onSwitchMode,
  onResult,
  onStartOver,
}: {
  recovery: boolean
  compact: boolean
  onSwitchMode: () => void
  onResult: (result: SignInResult) => void
  onStartOver: () => void
}) {
  const { submitTotp } = useAuth()
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<AppError | null>(null)
  const held = useRateLimitHold(submitError)

  const form = useForm<CodeFormValues>({
    resolver: zodResolver(recovery ? recoveryCodeFormSchema : totpCodeFormSchema),
    defaultValues: { code: '' },
  })
  // The field takes the caret when the step (or the mode) appears.
  useEffect(() => form.setFocus('code'), [form])

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitError(null)
    setIsSubmitting(true)
    try {
      onResult(await submitTotp(values.code))
    } catch (err) {
      const error = err as AppError
      if (error.kind === 'auth' || (error.kind === 'validation' && error.fieldErrors?.code)) {
        // A wrong code is the field's error: the code is the only thing typed.
        form.setError('code', { message: error.fieldErrors?.code?.[0] ?? error.message }, { shouldFocus: true })
      } else {
        setSubmitError(error)
      }
    } finally {
      setIsSubmitting(false)
    }
  })

  const invalid = !!form.formState.errors.code
  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <FieldGroup>
        <Field data-invalid={invalid}>
          <FieldLabel htmlFor="login-code">{recovery ? 'Recovery Code' : 'Authentication Code'}</FieldLabel>
          <Input
            id="login-code"
            autoComplete={recovery ? 'off' : 'one-time-code'}
            inputMode={recovery ? 'text' : 'numeric'}
            spellCheck={false}
            aria-invalid={invalid}
            aria-describedby="login-code-description"
            {...form.register('code')}
          />
          <FieldDescription id="login-code-description">
            {recovery
              ? 'One of the recovery codes you saved when two-step sign-in was turned on. Each works once.'
              : 'The 6-digit code your authenticator app shows for this account.'}
          </FieldDescription>
          <FieldError errors={[form.formState.errors.code]} />
        </Field>
      </FieldGroup>

      {submitError && <ErrorState error={submitError} size={compact ? 'compact' : 'default'} />}

      <Button type="submit" disabled={isSubmitting || held}>
        {isSubmitting && <Spinner className="size-4" />}
        Verify
      </Button>

      <div className="flex flex-wrap justify-between gap-2">
        <Button type="button" variant="link" size="sm" onClick={onSwitchMode}>
          {recovery ? 'Use Your Authenticator App' : 'Use a Recovery Code'}
        </Button>
        <Button type="button" variant="link" size="sm" onClick={onStartOver}>
          Start Over
        </Button>
      </div>
    </form>
  )
}
