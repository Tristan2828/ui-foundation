# Each harness shard builds the harness itself

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Each harness shard builds the harness itself** (2026-11-20): the config's `webServer` runs `build-harness` in all four shards and `harness-perf`

**Revisit when:** The build grows past about 2 minutes a shard. Then build it once in a job of its own, pass `harness-dist/` as an artifact, and have the shards only preview it
