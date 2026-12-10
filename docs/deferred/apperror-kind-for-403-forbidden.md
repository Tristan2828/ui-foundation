# `AppError` kind for 403 (`forbidden`)

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

`AppError` kind for 403 (`forbidden`); it renders as the generic `server` error today (409 is `conflict` since the version check, F4)

**Revisit when:** A screen calls an endpoint that returns one; another user's widget is a deliberate 404, and a duplicate email is a 422
