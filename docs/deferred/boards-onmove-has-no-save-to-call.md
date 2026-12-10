# Board's `onMove` has no save to call

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Board's `onMove` has no save to call** (the Board review, [`reviews/2026-12-09-board-improvements.md`](../reviews/2026-12-09-board-improvements.md) I3). Board calls one `onMove` for every card, but a record's save is a per-id hook, so homebase's task board keeps a registry of each card's save (a `Map` in a context) to look it up by id

**Revisit when:** The Roadmap moves onto Board (its `onPlace` is a second per-record save). The December plan's `useRecordUpdate` step (#526) keyed each record's saves apart but kept the save a per-record hook, so it didn't settle this. Then a save that is optimistic for any record of a list (its column, group and neighbours), rolls that record back on a refusal, and is what `onMove` calls, shown in `design-language.md`'s Board section
