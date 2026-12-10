# BYSETPOS, BYHOUR and the rest of RFC 5545

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**BYSETPOS, BYHOUR and the rest of RFC 5545.** The rule takes FREQ, INTERVAL, BYDAY, BYMONTHDAY, BYMONTH, UNTIL and COUNT; times are a list beside it, not BYHOUR/BYMINUTE, and "every last weekday of the month" (BYSETPOS=-1) can't be said (#326)

**Revisit when:** A real schedule needs one. Both libraries support them; add the part to both rule readers, the shared fixture and the phrase reader together
