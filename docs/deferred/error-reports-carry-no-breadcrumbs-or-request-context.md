# Error reports carry no breadcrumbs or request context

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Error reports carry no breadcrumbs or request context** beyond the route pattern, method and status: no "what the user did before", no performance traces. That's deliberate for privacy, and it's what a stdlib sender can do

**Revisit when:** A real bug can't be found from what a report holds. Then decide what more is safe to send (screen names, say) before adding anything
