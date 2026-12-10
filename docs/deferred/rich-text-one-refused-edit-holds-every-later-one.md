# Rich text: one refused edit holds every later one

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: one refused edit holds every later one** (seen in `e2e/rich-text-editor.spec.ts` "a refused edit", 4.152). An edit the merge can't save without rewriting another block is refused as a whole document: while it stands, an edit elsewhere that could be saved on its own isn't saved either, and editing in place toasts once per run of failures, so the later edits go quietly unsaved until the refused one is undone (the field's line still says so)

**Revisit when:** Someone loses later typing to an earlier refused edit, or asks why the toast came only once. Then a merge that saves the blocks it can and keeps only the refused block's edit back, with the field saying which block
