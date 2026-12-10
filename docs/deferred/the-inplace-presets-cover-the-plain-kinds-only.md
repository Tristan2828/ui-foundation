# The `inPlace` presets cover the plain kinds only

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The `inPlace` presets cover the plain kinds only** (4.72): text, number, money, date, a month and day (4.78), select, a choice as buttons (4.88), a rating, a recurrence, reference, a link and fields edited as one. There's no preset for long text, a yes/no, a multi reference or a small set (`MultiPick`), which keep `editInPlace` with the form's control, and no `inPlace.fields` part of those kinds

**Revisit when:** An app wraps one of those kinds the same way in two places, or a pair needs a yes/no or a multi part. Then a preset (or a part kind) for it, against that screen
