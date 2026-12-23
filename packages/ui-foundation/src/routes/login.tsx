// Screen: /login. The one route AppShell's auth redirect never catches (an
// app mounts it outside the AppShell route, see template/src/App.tsx). Not built
// on the EntityForm composite — that's specifically create/edit-an-entity
// chrome (title + Cancel + Submit), and a login screen has no "cancel"
// destination — so its steps (./sign-in-steps.tsx) use the same mandated
// FieldGroup/Field primitives directly (AGENTS.md "Correct Patterns").
import { useLocation, useNavigate } from 'react-router'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { returnPath } from './return-path'
import { SignInSteps } from './sign-in-steps'

export type LoginRouteProps = {
  /**
   * Where "Create account" links. `null` hides the link, for an app with no
   * self-service sign-up (accounts made by hand, no /register route).
   */
  registerPath?: string | null
}

export function LoginRoute({ registerPath = '/register' }: LoginRouteProps = {}) {
  const navigate = useNavigate()
  const location = useLocation()

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <Card className="w-full max-w-sm">
        <SignInSteps registerPath={registerPath} onSignedIn={() => navigate(returnPath(location.state), { replace: true })}>
          {({ step, form }) => (
            <>
              <CardHeader>
                <CardTitle className="text-lg">
                  <h1>Sign In</h1>
                </CardTitle>
                {step === 'code' && <CardDescription>Your account has two-step sign-in.</CardDescription>}
              </CardHeader>
              <CardContent>{form}</CardContent>
            </>
          )}
        </SignInSteps>
      </Card>
    </main>
  )
}
