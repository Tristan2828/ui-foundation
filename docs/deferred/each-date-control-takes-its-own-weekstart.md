# Each date control takes its own `weekStart`

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Each date control takes its own `weekStart`** (the DateField review, [`reviews/2026-12-09-date-field-improvements.md`](../reviews/2026-12-09-date-field-improvements.md) I5). DateField, DateChoices, FilterDate, MonthCalendar, RecurrenceField and `inPlace.date` each take `weekStart`, with no app-wide setting, so an app on Sunday weeks passes it six ways and a missed one mixes week starts on a screen; no app passes it today

**Revisit when:** An app's person wants weeks from Sunday. Then a week start in `FoundationProviders` that the six read, the prop still winning
