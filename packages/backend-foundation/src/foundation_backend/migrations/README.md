# Reference migrations

The Alembic revisions that create this package's tables, as the template
carries them: `0002_auth.py` (users, sessions, the seeded account),
`0010_login_limits_totp.py` (sign-in limits, TOTP, recovery codes,
pending sign-ins), `0011_oauth.py` (the template's `0011_mcp.py`
without `mcp_audit_log`, which that revision also creates: take it from
the template's, then `0018`), and `0013_job_runs.py`,
`0014_push_subscriptions.py` and `0015_reminders.py`, the tables of the
scheduled jobs, Web Push and reminders, and `0016_push_device_names.py`,
the name a push device shows on the settings page (the template carries it
as `0019`, after its own widget revisions), and `0017_user_disabled_at.py`,
`users.disabled_at`, a disabled account (`foundation_backend.accounts`; the
template's `0020`), and `0018_audit_log.py`, which renames `mcp_audit_log`
to `audit_log`, the log an app's own writes go in too, with `client_id`
nullable (`foundation_backend.audit`; the template's `0021`), and
`0019_job_run_log.py`, `job_runs.log`, the lines a job's run logged
(`foundation_backend.jobs.log`; the template's `0022`), and
`0020_job_run_starter.py`, `job_runs.user_id` and `job_runs.params`, who
started a run and the parameters it ran with (the template's `0023`), and
`0021_read_keys.py`, the `read_keys` table (`foundation_backend.read_keys`;
the template's `0024`), and `0022_read_key_paths.py`,
`read_keys.only_paths`, the paths a key is limited to (the template's
`0025`), and `0023_read_key_scopes.py`, `read_keys.scopes`, the scopes a
key that may write was made for, with `audit_log.read_key`, the key a
logged write was made with (the template's `0026`; an app without
`read_keys` takes out the lines that name it).

They are copies to take, never run from here: an app's migration chain is
its own (`backend/migrations/versions/`), so revision ids and
`down_revision` are the template's and need renumbering into another
chain. Tables and columns added to `0002`'s later (lower-case emails in
`0003`, the comments in `0005`) are in the template's own revisions.

`scripts/create-app.sh` copies them into a new app only once the template
stops carrying its own; until then, a new app gets the template's.
