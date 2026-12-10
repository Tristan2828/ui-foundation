# The harness's shards split by count, not by time

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The harness's shards split by count, not by time** (2026-11-20). `--shard` cuts the chromium project into four runs of tests in order, and `fixtures-visual.spec.ts`'s slow stretch and the rich-text specs land in two of them: 4.1 to 9.4 minutes of tests per shard on the first runs, so `verify` takes about 11 minutes where an even split would be about 9. Playwright 1.63 weighs shards only through `PWTEST_SHARD_WEIGHTS`, an undocumented variable for its own tests

**Revisit when:** Playwright documents shard weights or a split by duration, or `verify` passes 15 minutes. Then weigh the shards, or try 5 or 6 shards (each is another runner of the free plan's 20 at once)
