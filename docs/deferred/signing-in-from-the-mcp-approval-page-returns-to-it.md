# Signing in from the MCP approval page returns to it

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Signing in from the MCP approval page returns to it.** `/oauth/authorize` with no session shows "Sign in first" and a link to `/login`; after signing in the person has to connect again from the chat, because `LoginRoute` returns only to router state (`returnPath`), never a query parameter

**Revisit when:** Someone finds the second connect confusing. Then `LoginRoute` accepts a `next` path (the same in-app-path check `returnPath` has), and the approval page links to `/login?next=…`
