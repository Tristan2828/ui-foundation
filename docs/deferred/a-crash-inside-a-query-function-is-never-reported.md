# A crash inside a query function is never reported

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A crash inside a query function is never reported** (the December 2026 review, read at `57760ee`, medium, R). The error reporter sends only `AppError`s of kind `server`, so a `TypeError` thrown inside an app's query function (a bad field read, a parse) shows the error state and never reaches the error log. `src/error-reporting/reporter.ts:203-206` at that commit.

**Revisit when:** Next work on error reporting, or an app finds a query bug that the log should have shown. Decide which non-`AppError` throws count as crashes (not aborts, not a 4xx), report them with their stack, and test with a query function that throws
