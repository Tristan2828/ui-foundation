# A start page per device

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A start page per device** ([AppShell review](../reviews/2026-12-09-app-shell-improvements.md) I3). The app always opens on `/` (or where sign-in returns to); homebase keeps a start page per browser itself (`start-page.ts`, 76 lines: the path kept per browser, a redirect only on a plain navigation to `/` or a sign-in with nowhere to return, read from Navigation Timing so a reload, Back or a restored tab still shows where it was)

**Revisit when:** A second app is opened on different devices for different jobs. Then a setting beside the look settings and the shell's redirect, with homebase's rule (what counts as opening the app) as the spec
