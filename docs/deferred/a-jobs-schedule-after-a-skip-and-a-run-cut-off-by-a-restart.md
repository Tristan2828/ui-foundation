# A job's schedule after a skip, and a run cut off by a restart

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A job's schedule after a skip, and a run cut off by a restart** (4.142.1). Only the first wait after start comes from `job_runs`. A tick skipped because another process was running the job still waits a whole `every` (so in a rolling deploy whose old process is stopped mid-run, that period's run is lost), and a run that never finished writes no row (a run `stop_jobs` cancels writes a failed one since 6.13; a killed process still writes none), so a job that kills its own process runs again within its jitter of every restart

**Revisit when:** A job's period is lost to a deploy's overlap, or a crash loop is traced to a job re-running at start. Then every wait from `job_runs` (not just the first), or a row written when a run starts (`outcome` running) that a start reads as a run
