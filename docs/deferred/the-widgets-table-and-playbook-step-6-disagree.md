# The Widgets demo and the playbook disagree in places a fresh build trips on

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**The Widgets demo and the playbook disagree in places a fresh build trips on.** A Fresh UI Build of a small hard-deleted entity (Supplier: a name, an email, an active yes/no) built with `entityGateway`, `entityQueries` and `defineStateSuite` from the playbook alone, and passed its gates. Its scaffolding findings went into `add-an-entity.md`. These need code or a decision, so they wait:

- `widgets-table.tsx` wires its filters by hand (`Select` with `FilterLabel`, `SecondaryFilters` with a hand-built `ActiveFilter[]`, no `FilterBar`), while step 6 says to spread `useTableUrlState`'s returns, and "A `yes/no`" points at that hand-built Select. `FilterSelect` is never named, and it reads "Active: Inactive" for a yes/no filter's labels.
- No reference edits a yes/no in place (In Stock is a quick action and a toggle), and "A `yes/no`" calls its column cell pattern 12 while In Stock's is a switch (pattern 15).
- `forceMswOverride`'s hold is for a page's first load. A held save after load (a "Saving…" state) has no helper, and the reference specs fall back to delays the playbook forbids.
- Step 4 names `src/mocks/<entities>.ts`, but the demo keeps its data in `data.ts`/`handlers.ts`. Nothing says to call the new file's reset from `resetMockData`.
- The entity plan has no line for a version, so whether `withVersion`/`baseUpdatedAt` applies is never decided ("Saves that don't overwrite" says any record edited in more than one place needs one).
- The view section asks for `useRecentRecord` and a `trail`, and the form for `useDocumentTitle`. `widget-view.tsx` and `widget-form.tsx` do neither.
- The template's `vite.config.ts` passes `buildInfo({ alembic: 'backend/migrations/versions' })`, which throws in an app with no `backend/`.

**Revisit when:** the next change to the Widgets table or view, or the next Fresh UI Build that trips on one of these.
