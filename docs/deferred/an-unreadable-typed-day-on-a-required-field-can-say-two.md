# An unreadable typed day on a required field can say two things

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**An unreadable typed day on a required field can say two things** (4.88). DateField shows "Try a date like 3/14 or Mar 14" and gives `''`, so the form's own required message ("Give it a date") can show under it too

**Revisit when:** A form shows both and it reads wrong. Then DateField's `onProblem` given to react-hook-form's `setError` in a `DateController` of the package's, so one message shows
