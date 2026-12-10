# The transport has no timeout

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The transport has no timeout** (the December 2026 review, read at `57760ee`, low, R). A request to a server that accepts the connection and never answers waits for the browser's own limit (minutes), with a spinner and no error.

**Revisit when:** An app's server is seen hanging, or the next change to `src/api/transport/`. An `AbortSignal.timeout` per request, reported as the `network` kind
