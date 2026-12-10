# `data-table.tsx`, `entity-view.tsx` and `milkdown-editor.tsx` are too big to change safely

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**`data-table.tsx`, `entity-view.tsx` and `milkdown-editor.tsx` are too big to change safely** (the December 2026 review, read at `57760ee`, the size note under "The package: tables, views and editing in place"). `data-table.tsx` is 2,408 lines with one function of about 1,000 lines and 45 props; `entity-view.tsx` is 1,338; `milkdown-editor.tsx` is 1,779 with one 620-line effect. Each area's reviewer named split points. `EditInPlaceStore` has three copies of "problem, conflict, schema, save", and the click-to-edit copy lacks what the others have, the likely root of the dialog and caret findings.

**Revisit when:** A change to one of these files grows it again, or a bug is traced to the three copies diverging. Split along the reviewers' points, one file per PR, behaviour unchanged and covered by the existing specs
