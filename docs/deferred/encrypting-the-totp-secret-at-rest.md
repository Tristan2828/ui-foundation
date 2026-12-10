# Encrypting the TOTP secret at rest

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Encrypting the TOTP secret at rest.** `users.totp_secret` is stored as is (checking a code needs it), so a database dump holds every secret; `deploy.md` says to encrypt backups instead

**Revisit when:** The database or its backups are held where encryption of the dump can't be relied on (a third party with dump access). It needs a crypto dependency and a key from the environment, so it's a decision for the developer
