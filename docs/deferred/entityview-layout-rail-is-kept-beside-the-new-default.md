# `EntityView layout="rail"` is kept beside the new default

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`EntityView layout="rail"` is kept beside the new default** (4.98's record standard, 1A: no right rail). Apps moved one view at a time (consuming.md "Moving a record off the rail (4.98)"), so the rail's code, its skeleton, `mobileOrder`, `railLabel` and their stories stay. As of 6.22.1 no app passes `layout` at all (homebase's 48 views; quick-jot and palm-datebook have no record page), and 42 of homebase's 48 pass a bare `factsRail` (the EntityView review, [`reviews/2026-12-09-entity-view-improvements.md`](../reviews/2026-12-09-entity-view-improvements.md) Q1)

**Revisit when:** The next major, for any reason (the condition, no app on the rail, has come). Then remove `layout="rail"`, `mobileOrder`, `railLabel` and `railFields` with the stories and specs that pin the rail, and turn `factsRail` on by default, with upgrade steps
