# Turning TOTP on from the app

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Turning TOTP on from the app.** Today `python -m foundation_backend.scripts.enable_totp` does it, run by whoever has the server; there's no settings screen with a QR code, and no way for a user to see or replace recovery codes

**Revisit when:** An account holder needs to turn it on (or replace a lost phone) without the server's operator, or self-service registration is on. Then a settings screen under a session, confirming one code before saving, as the script does
