# Seeing and ending MCP connections in the app

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Seeing and ending MCP connections in the app.** A person ends one with SQL on `oauth_grants` (`docs/deploy.md` "AI chats (MCP)"); the audit log is read one record at a time (`ChangeHistory`, the `history` tool), and across records with SQL

**Revisit when:** An app has more than one person approving chats, or someone asks "what is connected?". Then a settings screen over a small authenticated API for grants and the log (contract, mocks, backend)
