# The small table helpers every entity copies

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The small table helpers every entity copies.** The app measured for the entity scaffolding copied small table helpers 10 to 18 times across its 18 entities (a column's formatter, a filter's choices, a link cell). `docs/plans/entity-scaffolding.md` left them out on purpose: the `RelatedTable` and `DataTable` work was changing those components while the plan was written, so the helpers couldn't be named. That work has since shipped (6.37.0), but which helpers are still copied after it is not measured.

**Revisit when:** an app's first entities have moved onto the scaffolding (the plan's "The trial") and its measurements name which table helpers are still copied, and how often.
