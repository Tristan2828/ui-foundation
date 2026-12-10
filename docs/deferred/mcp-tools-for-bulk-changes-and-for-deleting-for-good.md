# MCP tools for bulk changes, and for deleting for good

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**MCP tools for bulk changes, and for deleting for good.** Chats `delete` (soft only) and `restore` one record per call (#137); there is no bulk call and no hard delete

**Revisit when:** A real app needs a chat to remove or reshape many records, or to erase one for good, and a log plus the approval page is judged enough. Then add it per entity, off by default, with a confirm step the chat can't skip
