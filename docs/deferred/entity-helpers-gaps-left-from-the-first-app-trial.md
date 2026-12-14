# The entity helpers' gaps left from the first app trial

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The entity helpers' gaps left from the first app trial.** An app moved two small entities onto `foundation_backend.crud`, `entityGateway`, `entityQueries` and `defineStateSuite`. 6.46.0 shipped three of its asks (`page(then=...)` with the timestamp tiebreak's direction, `entityQueries`' `alsoInvalidates`, a state screen's `api.query`). The rest stayed hand-written in the app, the escape hatch working as planned:

- `crud.page` has no nulls-last for a nullable sort column (nulls last in both directions).
- `crud.soft_delete` and `restore` require an `Audit`, so an app that keeps no write log can't call them. Either the playbook says the audit is required, or such an app gets a way in.
- `crud.check_unique`'s message is fixed and its type is `value_error.unique`: no message naming the clashing record, no other type.
- `entityQueries` has no whole-record update hook (a form saving the whole record with its version, seeding the detail).
- `defineStateSuite`: `empty.action` fails Playwright's strict mode when the button shows twice (a list header's and the empty state's); it takes no `test`, so an app's own fixture isn't used; a screen opened by a click (a record dialog) or a card among several can't be declared (those stay hand-written, as planned).
- `versions.touch()` is monotonic, but a create stamped with `datetime.now()` and an update with `touch()` can share an instant, so the save leaves `updated_at` unchanged and a stale save passes `check_version`. A guard in the package, or a playbook line that creates use `touch()` too.

**Revisit when:** an app adopting the helpers keeps one of these hand-written in a second entity, or asks for it.
