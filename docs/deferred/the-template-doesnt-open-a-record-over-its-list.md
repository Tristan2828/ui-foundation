# The template doesn't open a record over its list

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template doesn't open a record over its list** (4.58). Widgets open on their own page; `RecordDialogRoute` is shown in the package's `app/RecordDialog` fixtures and `e2e/record-dialog.spec.ts` only, and the dialog has no closing animation (its content leaves with the route)

**Revisit when:** A Fresh UI Build of a plan that opens records over the list goes wrong, or an app asks for the close to animate. Then a Widgets board or a second Widgets list in the template that opens its records in the dialog, with its spec
