# Passkeys (WebAuthn) as the second step

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Passkeys (WebAuthn) as the second step.** 4.0's second step is TOTP: stdlib only, any authenticator app. Passkeys need a library and a browser ceremony per device

**Revisit when:** Someone wants to sign in without typing codes, or an app's users can't be trusted to keep recovery codes. Build it on the same second step (`/auth/login` 202, a pending sign-in), with the library's case in `BLOCKERS.md` first
