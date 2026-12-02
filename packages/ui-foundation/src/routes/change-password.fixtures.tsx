import type { Meta, StoryObj } from '@/fixtures/types'
import { AuthContext, type AuthContextValue } from '@/auth/auth-context'
import { ChangePasswordForm } from './change-password'

// The Change Password card, signed in through AuthContext directly, so
// nothing is fetched; a submit resolves at once. Axe in both themes and
// every palette is e2e/fixtures-visual.spec.ts; typing, the server's field
// errors and the toast are the template's e2e/change-password.spec.ts.

const SIGNED_IN: AuthContextValue = {
  user: { id: 1, name: 'Sam Example', email: 'sam@example.com' },
  status: 'authenticated',
  error: null,
  retry: () => {},
  login: async () => ({ status: 'signed-in' }),
  submitTotp: async () => ({ status: 'signed-in' }),
  logout: async () => {},
  register: async () => {},
  changePassword: async () => {},
}

const meta: Meta<typeof ChangePasswordForm> = {
  title: 'app/ChangePasswordForm',
  component: ChangePasswordForm,
  decorators: [
    (Story) => (
      <AuthContext.Provider value={SIGNED_IN}>
        <Story />
      </AuthContext.Provider>
    ),
  ],
}
export default meta

export const Default: StoryObj<typeof ChangePasswordForm> = {}
