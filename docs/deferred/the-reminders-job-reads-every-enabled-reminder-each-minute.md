# The reminders job reads every enabled reminder each minute

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The reminders job reads every enabled reminder each minute.** Fine for a small app's rows; it isn't indexed by time, since the due time is local to each row's zone (4.17)

**Revisit when:** A run of `send-reminders` takes more than a few seconds (`job_runs`). Then a stored next-due time in UTC, recomputed on send, and an index on it
