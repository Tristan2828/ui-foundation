# Rich text: Notion's HTML paste

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: Notion's HTML paste.** Notion puts each list item in a `<ul>` of its own, so a pasted list becomes separate lists, saved with alternating `-` and `*` and blank lines between them (adjacent lists of the same kind should merge); a `figure.callout` becomes a paragraph starting with its emoji; `details`/`summary` becomes a bold paragraph rather than a toggle heading

**Revisit when:** A Notion page pasted into a note looks wrong to someone. Then `pasteHtml` (rich-text-paste.ts) joins adjacent same-kind lists, reads `figure.callout` as a callout and `details` as a toggle heading, each against a captured Notion payload
