# AI chats print a sub-record item's reference as its id

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**AI chats print a sub-record item's reference as its id** (4.27). `McpEntity.relations` names top-level fields only, so `fetch` shows `{"categoryId": 3, ...}` for a pairing, not the category's name

**Revisit when:** A chat needs the names (a write from a chat picks the wrong record). Then relations for a list field's item key (`"pairings.categoryId"`), resolved in `mcp_tools._render` like the top-level ones
