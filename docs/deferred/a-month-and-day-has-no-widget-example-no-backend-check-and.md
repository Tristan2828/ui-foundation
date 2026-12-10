# A month and day has no Widget example, no backend check and no `FillInField` kind

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A month and day has no Widget example, no backend check and no `FillInField` kind** (4.78's `MonthDayField`). Its reference is the package's `app/MonthDayField` stories and `add-an-entity.md`'s paragraph; the backend's refusal of `02-30` is each app's own router code (the OpenAPI `pattern` lets it through), and `FillInField`'s kinds stop at `date`

**Revisit when:** A Fresh UI Build of a plan with a `month-day` field goes wrong, a second app writes the same day-of-the-month check in its router, or a fill-in queue needs a yearly day. Then a Widget field with its spec, a `foundation_backend` validator for `'MM-DD'`, or a `monthDay` kind on `FillInField`
