# Rich text: blank lines typed for spacing aren't saved

A row of [`DEFERRED.md`](../DEFERRED.md). Remove this file and its row there when it ships.

**Rich text: blank lines typed for spacing aren't saved** (4.152 says so in cell pattern 18). Three Enters show three empty lines in the editor, but the Markdown holds one paragraph break, so the gap is gone the next time the note opens: a blank paragraph has no plain Markdown form (the preset plugin that writes `<br />` is left out on purpose)

**Revisit when:** Someone misses the spacing. Then a decided form (a lone `&nbsp;` paragraph, or a `\` line) read and written by the editor and `<Markdown>` alike, with the merge's guard taught it
