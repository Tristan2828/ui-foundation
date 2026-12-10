# `use-push-devices` retries a 401 and a 422

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`use-push-devices` retries a 401 and a 422** (the December 2026 review, read at `57760ee`, low, R). Its query retries twice with backoff on answers that won't change.

**Revisit when:** Next work on push devices: retry only network errors and 5xx, as the package's other queries do
