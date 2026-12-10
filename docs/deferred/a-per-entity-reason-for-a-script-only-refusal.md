# A per-entity reason for a `script_only` refusal

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A per-entity reason for a `script_only` refusal.** `McpEntity.script_only` (4.23.0, #197) refuses with one fixed message, "<field>: set by a script, not through MCP"

**Revisit when:** An app needs the chat told something more specific (which script sets it, or where to change it instead). Then `script_only` takes an optional reason per field, defaulting to today's message
