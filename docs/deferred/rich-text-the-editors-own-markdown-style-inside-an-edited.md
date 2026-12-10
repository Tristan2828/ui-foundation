# Rich text: the editor's own Markdown style inside an edited block

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

Rich text: inside a block the person edits, the editor's own Markdown style applies (a table edited gets padded cells, `*`-style marks, a reference link in that paragraph becomes inline; its definition is kept). Every untouched block is kept as written (`markdown-merge.ts`)

**Revisit when:** An app's notes rely on reference links or hand-aligned tables, and an edit to one block rewriting its formatting is a real complaint. Then merge one level deeper (list items, table rows) the way top-level blocks are merged
