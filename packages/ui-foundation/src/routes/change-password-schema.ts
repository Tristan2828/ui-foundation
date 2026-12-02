// Client-side validation for the Change Password form, the same pattern as
// register-schema.ts: ChangePasswordRequest (currentPassword, newPassword)
// plus a client-only confirmation, compared here so a mistyped new password
// never reaches the server.
import { z } from 'zod'

export const changePasswordFormSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z.string().min(8, 'Password must be at least 8 characters'),
    confirmNewPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((values) => values.newPassword === values.confirmNewPassword, {
    message: 'Passwords do not match',
    path: ['confirmNewPassword'],
  })

export type ChangePasswordFormValues = z.infer<typeof changePasswordFormSchema>

export const CHANGE_PASSWORD_FORM_DEFAULTS: ChangePasswordFormValues = {
  currentPassword: '',
  newPassword: '',
  confirmNewPassword: '',
}
