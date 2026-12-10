# The template's edit form resets a time of day set through the API

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The template's edit form resets a time of day set through the API** (the December 2026 review, read at `57760ee`, low, R). A widget's Available From saved with a time through the API (or a chat) loses the time when the form saves, since the form holds a day only. Also seen while fixing step 14: the form's calendar opens on today's month, not the chosen day's.

**Revisit when:** Next change to the template's widget form or its date picker. Then keep the stored time when only the day is edited, open the calendar on the value's month, and add a spec for each.
