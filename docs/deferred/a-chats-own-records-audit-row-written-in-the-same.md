# A chat's own record's audit row written in the same transaction as the write

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A chat's own record's audit row written in the same transaction as the write.** An app's own routes log in the write's transaction (`foundation_backend.audit`), and so do the other records a chat's write changes; the row for the record the tool acted on still follows the router's commit in a second one, so a crash between them leaves that change unlogged

**Revisit when:** The log is relied on as proof, or a lost row is seen. Then the entity functions take a session they don't commit, and the tool commits both together
