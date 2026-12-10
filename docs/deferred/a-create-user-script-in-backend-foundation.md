# A `create_user` script in backend-foundation

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A `create_user` script in backend-foundation.** The package ships `set_password`, `enable_totp` and `disable_totp`; the template has no script that makes an account (accounts come from `POST /auth/register` or migration 0002's seed), so none was extracted

**Revisit when:** An app that leaves out `register_router` needs to add a second account. Then `python -m foundation_backend.scripts.create_user <email> <name>`, reading the password as `set_password` does
