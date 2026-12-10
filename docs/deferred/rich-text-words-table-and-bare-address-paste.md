# Rich text: Word's table and bare-address paste

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: Word's table and bare-address paste.** A pasted Word table's header cells come in as `**Who**` (bold text, not a header row), and the delimiter row is written `:-----`; a bare address is saved as `<https://…>` rather than as typed

**Revisit when:** Someone pastes a table or an address from Word and minds the Markdown. Then `pasteHtml` reads Word's header cells as the header row without the bold, the delimiter written as the editor's own, and an autolink written as its address alone
