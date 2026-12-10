# Writes by a script or a job in the audit log

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Writes by a script or a job in the audit log.** `audit_log.user_id` is not null: a scheduled job's or an importer's writes aren't a person's and aren't logged

**Revisit when:** An app needs to see what a job or a script changed. Then a nullable `user_id` or a named source, decided with that app
