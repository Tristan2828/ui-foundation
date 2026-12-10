# Plain days and month-days are hand-built on `Date` and `Intl`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Plain days and month-days are hand-built on `Date` and `Intl`** (`lib/plain-date.ts`, `lib/month-day.ts`, `lib/date-filter.ts`). `Temporal.PlainDate` and `Temporal.PlainMonthDay` are what they implement. Checked 2026-11-15: Chrome (144) and Firefox (139) ship it; Safari doesn't in a stable release (caniuse lists iOS Safari 26.5 as unsupported; one unconfirmed report puts it in Technology Preview), so it would need a polyfill, which is a dependency

**Revisit when:** Temporal is in the current Chrome, Firefox and Safari (check caniuse and MDN first), with no polyfill needed. Then replace the day arithmetic and validation underneath, keeping the `'YYYY-MM-DD'` and `'MM-DD'` wire strings and every export's behaviour; the existing unit tests are the check
