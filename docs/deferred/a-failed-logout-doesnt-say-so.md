# A failed logout doesn't say so

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A failed logout doesn't say so.** Since 3.27.2 a logout the server doesn't confirm (network down) still ends the session on screen and lands on `/login`, silently. The server's session may still be open, so a reload can sign the person back in. Saying so needs a notice carried to `/login`: `AppShell`'s `Toaster` unmounts with the shell

**Revisit when:** Someone is surprised to find themselves still signed in, or an app is used on shared computers. Then a notice on `/login` (router state, or a `Toaster` outside the shell)
