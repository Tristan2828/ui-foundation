# A render error after an MCP write reports it failed, so the chat writes it twice

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A render error after an MCP write reports it failed, so the chat writes it twice** (the December 2026 review, read at `57760ee`, "Backend: auth and security", low, R). If turning the saved record into the tool's answer raises, the write is already committed but isn't in the audit log, and the chat is told the call failed, so it retries and makes a duplicate.

**Revisit when:** An app's MCP entity has a render that can fail, or a duplicate from a chat is seen. Then log the write before rendering, and answer a render failure as success with a note
