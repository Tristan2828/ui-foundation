# A repeat's bare time still reads on a 24-hour clock

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**A repeat's bare time still reads on a 24-hour clock.** `parseQuickAdd` reads a time with no am or pm from 1 to 6 as PM (`at 2:30` is 14:30), but a time inside a repeat phrase is read by `parseRecurrencePhrase`, which keeps a bare `2:30` as 02:30: "call mum every sun at 2:30" repeats at 2:30 AM. The Repeats and Due chips show it, so it's caught before Enter, but the two readers disagree.

**Revisit when:** an app reports a repeat saved in the night, or the next change to `parseRecurrencePhrase`'s times. Then give it the same rule (a shared helper), with RecurrenceField's typed phrases checked for the same reading
