# Changing a password leaves AI chat connections alone

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Changing a password leaves AI chat connections alone.** `POST /auth/password` (6.2) ends the account's other sessions and any sign-in waiting for its code, as `set_password` ends sessions, but an MCP connection (`oauth_grants`) made with the old password keeps working

**Revisit when:** Someone changes a password because it leaked and wants every chat cut off too. Then the route also revokes the user's grants (or offers to), with a test beside the sessions one
